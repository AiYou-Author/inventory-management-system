import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import { CREATE_TABLES_SQL } from './schema'

let db: Database.Database

export function initDatabase(): Database.Database {
  const userDataPath = app.getPath('userData')
  const dbDir = join(userDataPath, 'data')

  if (!existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true })
  }

  const dbPath = join(dbDir, 'inventory.db')
  db = new Database(dbPath, { verbose: undefined })

  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.defaultSafeIntegers(false)

  db.exec(CREATE_TABLES_SQL)

  runMigrations(db)

  return db
}

function runMigrations(db: Database.Database) {
  // Add type column to specs if missing (v1 upgrade)
  try {
    db.prepare("SELECT type FROM specs LIMIT 1").get()
  } catch {
    db.exec("ALTER TABLE specs ADD COLUMN type TEXT NOT NULL DEFAULT '基材'")
  }

  // Merge legacy types
  try {
    db.prepare("UPDATE products SET type = '膜' WHERE type IN ('长城板膜', '长城板剩余膜')").run()
    db.prepare("UPDATE inbound SET product_type = '膜' WHERE product_type IN ('长城板膜', '长城板剩余膜')").run()
    db.prepare("UPDATE outbound SET product_type = '膜' WHERE product_type IN ('长城板膜', '长城板剩余膜')").run()
  } catch {}

  // Delete membrane specs (only substrate specs kept)
  try {
    db.prepare("DELETE FROM specs WHERE type = '膜'").run()
  } catch {}
}

export function getDatabase(): Database.Database {
  return db
}

export function recalculateStock(db: Database.Database, productId: number) {
  const product = db.prepare('SELECT history_stock FROM products WHERE id = ?').get(productId) as any
  if (!product) return

  const inboundSum = db.prepare(
    'SELECT COALESCE(SUM(quantity), 0) as total FROM inbound WHERE product_id = ?'
  ).get(productId) as any

  const outboundSum = db.prepare(
    'SELECT COALESCE(SUM(quantity), 0) as total FROM outbound WHERE product_id = ?'
  ).get(productId) as any

  const stock = (product.history_stock || 0) + inboundSum.total - outboundSum.total

  db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .run(stock, productId)
}
