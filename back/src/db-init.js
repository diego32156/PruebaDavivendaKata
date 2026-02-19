const { Client } = require("pg");

function parseDbName(databaseUrl) {
  try {
    const u = new URL(databaseUrl);
    return u.pathname.replace("/", "") || "postgres";
  } catch {
    return null;
  }
}

function buildAdminUrl(databaseUrl) {
  const u = new URL(databaseUrl);
  // conectarse a la DB "postgres" para poder crear otra DB
  u.pathname = "/postgres";
  return u.toString();
}

async function ensureDatabaseExists(databaseUrl) {
  const dbName = parseDbName(databaseUrl);
  if (!dbName) return;

  const adminUrl = buildAdminUrl(databaseUrl);
  const adminClient = new Client({ connectionString: adminUrl });

  try {
    await adminClient.connect();
    await adminClient.query(`CREATE DATABASE ${dbName}`);
    console.log(`✅ Database creada: ${dbName}`);
  } catch (e) {
    // 42P04 = duplicate_database
    if (e.code === "42P04") {
      console.log(`ℹ️ Database ya existe: ${dbName}`);
    } else {
      console.log("⚠️ No se pudo crear la base de datos (puede ser permisos). Continuo...", e.message);
    }
  } finally {
    await adminClient.end().catch(() => {});
  }
}

async function ensureSchema(pool) {
  // Tablas
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(160) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'USER',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name VARCHAR(160) NOT NULL,
      description TEXT,
      price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
      stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id),
      total NUMERIC(12,2) NOT NULL CHECK (total >= 0),
      status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
      address TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INT NOT NULL REFERENCES products(id),
      qty INT NOT NULL CHECK (qty > 0),
      unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0)
    );
  `);

  // Seeds (solo si no hay productos)
  const r = await pool.query(`SELECT COUNT(*)::int AS count FROM products;`);
  if (r.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO products(name, description, price, stock, image_url)
       VALUES
       ($1,$2,$3,$4,$5),
       ($6,$7,$8,$9,$10),
       ($11,$12,$13,$14,$15)`,
      [
        "Jabón Artesanal Lavanda", "Aroma relajante", 15000, 10, "https://picsum.photos/seed/lav/400/300",
        "Jabón Artesanal Café", "Exfoliante suave", 12000, 8, "https://picsum.photos/seed/cafe/400/300",
        "Jabón Artesanal Avena", "Piel sensible", 14000, 5, "https://picsum.photos/seed/ave/400/300"
      ]
    );
    console.log("✅ Seed de productos insertado");
  } else {
    console.log("ℹ️ Seed omitido (ya hay productos)");
  }

  console.log("✅ Esquema verificado (tablas listas)");
}

module.exports = { ensureDatabaseExists, ensureSchema };
