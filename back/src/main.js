require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const { pool } = require("./db");
const { authRequired, adminOnly } = require("./auth");

const app = express();
app.use(cors());
app.use(express.json());

/** HEALTH */
app.get("/health", (_, res) => res.json({ ok: true }));

/** AUTH */
const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
});

app.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { name, email, password } = parsed.data;
  const password_hash = await bcrypt.hash(password, 10);

  try {
    const result = await pool.query(
      "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'USER') RETURNING id,name,email,role",
      [name, email, password_hash]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) {
    if (String(e).includes("users_email_key")) return res.status(409).json({ message: "Email already exists" });
    res.status(500).json({ message: "Server error" });
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

app.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { email, password } = parsed.data;
  const u = await pool.query("SELECT id,name,email,password_hash,role FROM users WHERE email=$1", [email]);
  const user = u.rows[0];
  if (!user) return res.status(401).json({ message: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ message: "Invalid credentials" });

  const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, process.env.JWT_SECRET, {
    expiresIn: "8h",
  });

  res.json({ token });
});

app.get("/me", authRequired, async (req, res) => {
  const u = await pool.query("SELECT id,name,email,role,created_at FROM users WHERE id=$1", [req.user.id]);
  res.json(u.rows[0]);
});

/** PRODUCTS (public) */
app.get("/products", async (_, res) => {
  const p = await pool.query("SELECT id,name,description,price,stock,image_url,active FROM products WHERE active=true ORDER BY id DESC");
  res.json(p.rows);
});

app.get("/products/:id", async (req, res) => {
  const p = await pool.query("SELECT id,name,description,price,stock,image_url,active FROM products WHERE id=$1", [req.params.id]);
  if (!p.rows[0]) return res.status(404).json({ message: "Not found" });
  res.json(p.rows[0]);
});

/** ADMIN PRODUCTS */
const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional().nullable(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  image_url: z.string().url().optional().nullable(),
  active: z.boolean().optional(),
});

app.post("/admin/products", authRequired, adminOnly, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { name, description, price, stock, image_url, active = true } = parsed.data;
  const r = await pool.query(
    "INSERT INTO products(name,description,price,stock,image_url,active) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
    [name, description ?? null, price, stock, image_url ?? null, active]
  );
  res.status(201).json(r.rows[0]);
});

app.put("/admin/products/:id", authRequired, adminOnly, async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { name, description, price, stock, image_url, active = true } = parsed.data;
  const r = await pool.query(
    "UPDATE products SET name=$1,description=$2,price=$3,stock=$4,image_url=$5,active=$6 WHERE id=$7 RETURNING *",
    [name, description ?? null, price, stock, image_url ?? null, active, req.params.id]
  );
  if (!r.rows[0]) return res.status(404).json({ message: "Not found" });
  res.json(r.rows[0]);
});

app.delete("/admin/products/:id", authRequired, adminOnly, async (req, res) => {
  const r = await pool.query("UPDATE products SET active=false WHERE id=$1 RETURNING id,active", [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ message: "Not found" });
  res.json({ ok: true });
});

/** CHECKOUT */
const checkoutSchema = z.object({
  address: z.string().min(8),
  items: z.array(z.object({ product_id: z.number().int().positive(), qty: z.number().int().positive() })).min(1),
});

app.post("/checkout", authRequired, async (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json(parsed.error);

  const { address, items } = parsed.data;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // validar stock + obtener precios (con FOR UPDATE para evitar stock negativo)
    const ids = items.map(i => i.product_id);
    const prod = await client.query(
      "SELECT id, price, stock FROM products WHERE id = ANY($1) AND active=true FOR UPDATE",
      [ids]
    );

    if (prod.rows.length !== ids.length) {
      throw Object.assign(new Error("Some products not found"), { status: 400 });
    }

    const map = new Map(prod.rows.map(p => [p.id, p]));
    for (const it of items) {
      const p = map.get(it.product_id);
      if (!p || it.qty > p.stock) {
        throw Object.assign(new Error(`Insufficient stock for product ${it.product_id}`), { status: 400 });
      }
    }

    const total = items.reduce((acc, it) => acc + Number(map.get(it.product_id).price) * it.qty, 0);

    const order = await client.query(
      "INSERT INTO orders(user_id,total,status,address) VALUES($1,$2,'PAID',$3) RETURNING id,total,status,created_at",
      [req.user.id, total, address]
    );

    const orderId = order.rows[0].id;

    for (const it of items) {
      const p = map.get(it.product_id);
      await client.query(
        "INSERT INTO order_items(order_id,product_id,qty,unit_price) VALUES($1,$2,$3,$4)",
        [orderId, it.product_id, it.qty, p.price]
      );

      await client.query("UPDATE products SET stock = stock - $1 WHERE id=$2", [it.qty, it.product_id]);
    }

    await client.query("COMMIT");
    res.status(201).json({ order: order.rows[0] });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(e.status || 500).json({ message: e.message || "Server error" });
  } finally {
    client.release();
  }
});

app.get("/orders/me", authRequired, async (req, res) => {
  const o = await pool.query("SELECT * FROM orders WHERE user_id=$1 ORDER BY id DESC", [req.user.id]);
  res.json(o.rows);
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API running on :${port}`));
