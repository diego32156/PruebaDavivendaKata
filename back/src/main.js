require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const { Pool } = require("pg");
const { authRequired, adminOnly } = require("./auth");
const { ensureDatabaseExists, ensureSchema } = require("./db-init");

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ✅ Inicializa DB + Tablas antes de levantar el servidor
async function bootstrap() {
  // 1) Intentar crear la base de datos (si tiene permisos)
  await ensureDatabaseExists(process.env.DATABASE_URL);

  // 2) Crear tablas + seeds
  await ensureSchema(pool);

  // --- aquí van tus rutas ---
  app.get("/health", (_, res) => res.json({ ok: true }));

  // AUTH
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

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "8h" }
    );

    res.json({ token });
  });

  app.get("/me", authRequired, async (req, res) => {
    const u = await pool.query("SELECT id,name,email,role,created_at FROM users WHERE id=$1", [req.user.id]);
    res.json(u.rows[0]);
  });

  // PRODUCTS
  app.get("/products", async (_, res) => {
    const p = await pool.query("SELECT id,name,description,price,stock,image_url,active FROM products WHERE active=true ORDER BY id DESC");
    res.json(p.rows);
  });

  app.get("/products/:id", async (req, res) => {
    const p = await pool.query("SELECT id,name,description,price,stock,image_url,active FROM products WHERE id=$1", [req.params.id]);
    if (!p.rows[0]) return res.status(404).json({ message: "Not found" });
    res.json(p.rows[0]);
  });

  // CHECKOUT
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
      const ids = items.map(i => i.product_id);

      const prod = await client.query(
        "SELECT id, price, stock FROM products WHERE id = ANY($1) AND active=true FOR UPDATE",
        [ids]
      );

      if (prod.rows.length !== ids.length) {
        return res.status(400).json({ message: "Some products not found" });
      }

      const map = new Map(prod.rows.map(p => [p.id, p]));
      for (const it of items) {
        const p = map.get(it.product_id);
        if (!p || it.qty > p.stock) {
          return res.status(400).json({ message: `Insufficient stock for product ${it.product_id}` });
        }
      }

      const total = items.reduce((acc, it) => acc + Number(map.get(it.product_id).price) * it.qty, 0);

      const order = await client.query(
        "INSERT INTO orders(user_id,total,status,address) VALUES($1,$2,'PAID',$3) RETURNING id,total,status,created_at,address",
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
      res.status(500).json({ message: "Server error" });
    } finally {
      client.release();
    }
  });

  app.get("/orders/me", authRequired, async (req, res) => {
    const o = await pool.query("SELECT * FROM orders WHERE user_id=$1 ORDER BY id DESC", [req.user.id]);
    res.json(o.rows);
  });

  // levantar server
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`✅ API running on http://localhost:${port}`));
}

bootstrap().catch(err => {
  console.error("❌ Error al iniciar:", err);
  process.exit(1);
});
