export const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('膜', '基材', '成品', '工字线')),
  stock REAL DEFAULT 0,
  unit TEXT DEFAULT '米',
  safe_stock REAL DEFAULT 0,
  history_stock REAL DEFAULT 0,
  spec TEXT,
  parent_membrane_id INTEGER REFERENCES products(id),
  parent_substrate_id INTEGER REFERENCES products(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS specs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '基材' CHECK(type IN ('膜', '基材')),
  length REAL,
  width REAL,
  area REAL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inbound (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_type TEXT NOT NULL,
  unit TEXT DEFAULT '米',
  spec TEXT,
  quantity REAL DEFAULT 0,
  unit_price REAL DEFAULT 0,
  area REAL DEFAULT 0,
  amount REAL DEFAULT 0,
  membrane_usage REAL DEFAULT 0,
  remark TEXT,
  operator TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS outbound (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_type TEXT NOT NULL,
  unit TEXT DEFAULT '米',
  spec TEXT,
  quantity REAL DEFAULT 0,
  unit_price REAL DEFAULT 0,
  area REAL DEFAULT 0,
  amount REAL DEFAULT 0,
  remark TEXT,
  operator TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_products_type ON products(type);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
CREATE INDEX IF NOT EXISTS idx_inbound_product_id ON inbound(product_id);
CREATE INDEX IF NOT EXISTS idx_inbound_date ON inbound(date);
CREATE INDEX IF NOT EXISTS idx_outbound_product_id ON outbound(product_id);
CREATE INDEX IF NOT EXISTS idx_outbound_date ON outbound(date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_specs_name_type ON specs(name, type);
`
