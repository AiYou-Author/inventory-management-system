import { ipcMain } from 'electron'
import Database from 'better-sqlite3'
import { readFileSync, copyFileSync } from 'fs'
import { join } from 'path'
import { recalculateStock } from './index'

function parseCSV(content: string): Record<string, string>[] {
  const bom = content.charCodeAt(0) === 0xFEFF ? content.slice(1) : content
  const lines = bom.split('\n').map(l => l.trim()).filter(l => l.length > 0)
  if (lines.length < 2) return []

  const headers = parseCSVLine(lines[0])
  const rows: Record<string, string>[] = []

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i])
    const row: Record<string, string> = {}
    headers.forEach((h, idx) => {
      row[h] = values[idx] || ''
    })
    rows.push(row)
  }

  return rows
}

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += char
    }
  }
  result.push(current.trim())
  return result
}

function parseNumber(val: string): number {
  if (!val) return 0
  const cleaned = val.replace(/[¥,，]/g, '').trim()
  const num = parseFloat(cleaned)
  return isNaN(num) ? 0 : num
}

function normalizeDate(val: string): string {
  if (!val) return new Date().toISOString().split('T')[0]
  return val.replace(/\//g, '-').split(',')[0].trim()
}

export function registerMigrationHandlers(db: Database.Database) {
  ipcMain.handle('migration:importAll', (_event, dirPath: string) => {
    const results = {
      specs: { success: 0, failed: 0 },
      products: { success: 0, failed: 0 },
      inbound: { success: 0, failed: 0 },
      outbound: { success: 0, failed: 0 }
    }

    try {
      // 1. Import specs first
      const specsFile = join(dirPath, '恒升辰龙库存表格 副本_规格表.csv')
      const specsContent = readFileSync(specsFile, 'utf-8')
      const specsRows = parseCSV(specsContent)
      results.specs = importSpecs(db, specsRows)

      // 2. Import products
      const productsFile = join(dirPath, '恒升辰龙库存表格 副本_产品库存表.csv')
      const productsContent = readFileSync(productsFile, 'utf-8')
      const productsRows = parseCSV(productsContent)
      results.products = importProducts(db, productsRows)

      // 3. Import inbound
      const inboundFile = join(dirPath, '恒升辰龙库存表格 副本_入库表.csv')
      const inboundContent = readFileSync(inboundFile, 'utf-8')
      const inboundRows = parseCSV(inboundContent)
      results.inbound = importInbound(db, inboundRows)

      // 4. Import outbound
      const outboundFile = join(dirPath, '恒升辰龙库存表格 副本_出库表.csv')
      const outboundContent = readFileSync(outboundFile, 'utf-8')
      const outboundRows = parseCSV(outboundContent)
      results.outbound = importOutbound(db, outboundRows)

      // 5. Recalculate all stock
      recalculateAllStock(db)

    } catch (error: any) {
      return { error: error.message, results }
    }

    return { success: true, results }
  })

  ipcMain.handle('migration:importCSV', (_event, type: string, filePath: string) => {
    const content = readFileSync(filePath, 'utf-8')
    const rows = parseCSV(content)

    let result = { success: 0, failed: 0 }

    switch (type) {
      case 'specs':
        result = importSpecs(db, rows)
        break
      case 'products':
        result = importProducts(db, rows)
        break
      case 'inbound':
        result = importInbound(db, rows)
        recalculateAllStock(db)
        break
      case 'outbound':
        result = importOutbound(db, rows)
        recalculateAllStock(db)
        break
    }

    return result
  })

  ipcMain.handle('migration:export', (_event, filePath: string) => {
    const products = db.prepare('SELECT * FROM products').all()
    const inbound = db.prepare('SELECT * FROM inbound').all()
    const outbound = db.prepare('SELECT * FROM outbound').all()
    const specs = db.prepare('SELECT * FROM specs').all()

    const data = JSON.stringify({ products, inbound, outbound, specs }, null, 2)
    require('fs').writeFileSync(filePath, data, 'utf-8')
    return { success: true }
  })

  ipcMain.handle('migration:backup', (_event, filePath: string) => {
    const dbPath = db.name
    copyFileSync(dbPath, filePath)
    return { success: true }
  })
}

function importSpecs(db: Database.Database, rows: Record<string, string>[]) {
  let success = 0, failed = 0
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO specs (name, type, length, width, area) VALUES (?, ?, ?, ?, ?)
  `)

  const transaction = db.transaction(() => {
    for (const row of rows) {
      const name = row['规格']
      if (!name) { failed++; continue }

      const length = parseNumber(row['长'])
      const width = parseNumber(row['宽'])
      const area = parseNumber(row['平米']) || (length * width)

      const specType = '基材'

      try {
        stmt.run(name, specType, length, width, area)
        success++
      } catch { failed++ }
    }
  })

  transaction()
  return { success, failed }
}

function importProducts(db: Database.Database, rows: Record<string, string>[]) {
  let success = 0, failed = 0
  const stmt = db.prepare(`
    INSERT INTO products (name, type, stock, unit, safe_stock, history_stock, spec)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)

  const transaction = db.transaction(() => {
    for (const row of rows) {
      const name = row['货品名称']
      const type = row['类型']
      if (!name || !type) { failed++; continue }

      const validTypes = ['膜', '基材', '成品', '工字线', '长城板膜', '长城板剩余膜']
      if (!validTypes.includes(type)) { failed++; continue }
      const mappedType = (type === '长城板膜' || type === '长城板剩余膜') ? '膜' : type

      const stock = parseNumber(row['库存数量'])
      const unit = row['库存单位'] || '米'
      const safeStock = parseNumber(row['安全库存'])
      const historyStock = parseNumber(row['历史库存'])
      const spec = row['规格'] || null

      try {
        stmt.run(name, mappedType, stock, unit, safeStock, historyStock, spec)
        success++
      } catch { failed++ }
    }
  })

  transaction()
  return { success, failed }
}

function importInbound(db: Database.Database, rows: Record<string, string>[]) {
  let success = 0, failed = 0

  const stmt = db.prepare(`
    INSERT INTO inbound (date, product_id, product_name, product_type, unit, spec, quantity, unit_price, area, amount, membrane_usage, remark, operator)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const findProduct = db.prepare('SELECT id FROM products WHERE name = ? LIMIT 1')

  const transaction = db.transaction(() => {
    for (const row of rows) {
      const productName = row['货品名称']
      if (!productName) { failed++; continue }

      const date = normalizeDate(row['入库日期'])
      const product = findProduct.get(productName) as any
      const productId = product?.id || null
      const rawType = row['货品类型'] || ''
      const productType = (rawType === '长城板膜' || rawType === '长城板剩余膜') ? '膜' : rawType
      const unit = row['单位'] || '米'
      const spec = row['规格'] || null
      const quantity = parseNumber(row['入库数量'])
      const unitPrice = parseNumber(row['单价'])
      const area = parseNumber(row['平米'])
      const amount = parseNumber(row['金额'])
      const membraneUsage = parseNumber(row['膜用料'])
      const remark = row['备注'] || null
      const operator = row['入库负责人'] || null

      try {
        stmt.run(date, productId, productName, productType, unit, spec, quantity, unitPrice, area, amount, membraneUsage, remark, operator)
        success++
      } catch { failed++ }
    }
  })

  transaction()
  return { success, failed }
}

function importOutbound(db: Database.Database, rows: Record<string, string>[]) {
  let success = 0, failed = 0

  const stmt = db.prepare(`
    INSERT INTO outbound (date, product_id, product_name, product_type, unit, spec, quantity, unit_price, area, amount, remark, operator)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const findProduct = db.prepare('SELECT id FROM products WHERE name = ? LIMIT 1')

  const transaction = db.transaction(() => {
    for (const row of rows) {
      const productName = row['货品名称']
      if (!productName) { failed++; continue }

      const date = normalizeDate(row['出库日期'])
      const product = findProduct.get(productName) as any
      const productId = product?.id || null
      const rawType = row['货品类型'] || ''
      const productType = (rawType === '长城板膜' || rawType === '长城板剩余膜') ? '膜' : rawType
      const unit = row['单位'] || '米'
      const spec = row['规格'] || null
      const quantity = parseNumber(row['出库数量'])
      const unitPrice = parseNumber(row['单价'])
      const area = parseNumber(row['平米数'])
      const amount = parseNumber(row['金额'])
      const remark = row['备注'] || null
      const operator = row['出库负责人'] || null

      try {
        stmt.run(date, productId, productName, productType, unit, spec, quantity, unitPrice, area, amount, remark, operator)
        success++
      } catch { failed++ }
    }
  })

  transaction()
  return { success, failed }
}

function recalculateAllStock(db: Database.Database) {
  const products = db.prepare('SELECT id FROM products').all() as any[]
  for (const product of products) {
    recalculateStock(db, product.id)
  }
}
