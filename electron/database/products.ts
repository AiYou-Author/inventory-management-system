import { ipcMain } from 'electron'
import Database from 'better-sqlite3'
import { recalculateStock } from './index'

export function registerProductHandlers(db: Database.Database) {
  ipcMain.handle('products:getAll', (_event, params) => {
    let sql = 'SELECT * FROM products WHERE 1=1'
    const bindings: any[] = []

    if (params?.type) {
      sql += ' AND type = ?'
      bindings.push(params.type)
    }
    if (params?.search) {
      sql += ' AND name LIKE ?'
      bindings.push(`%${params.search}%`)
    }
    if (params?.stockFilter === 'low') {
      sql += ' AND safe_stock > 0 AND stock <= safe_stock'
    } else if (params?.stockFilter === 'zero') {
      sql += ' AND stock = 0'
    } else if (params?.stockFilter === 'hasStock') {
      sql += ' AND stock > 0'
    }

    sql += ' ORDER BY id DESC'

    if (params?.limit) {
      sql += ' LIMIT ?'
      bindings.push(params.limit)
      if (params?.offset) {
        sql += ' OFFSET ?'
        bindings.push(params.offset)
      }
    }

    const products = db.prepare(sql).all(...bindings)

    let countSql = 'SELECT COUNT(*) as total FROM products WHERE 1=1'
    const countBindings: any[] = []
    if (params?.type) {
      countSql += ' AND type = ?'
      countBindings.push(params.type)
    }
    if (params?.search) {
      countSql += ' AND name LIKE ?'
      countBindings.push(`%${params.search}%`)
    }
    if (params?.stockFilter === 'low') {
      countSql += ' AND safe_stock > 0 AND stock <= safe_stock'
    } else if (params?.stockFilter === 'zero') {
      countSql += ' AND stock = 0'
    } else if (params?.stockFilter === 'hasStock') {
      countSql += ' AND stock > 0'
    }
    const { total } = db.prepare(countSql).get(...countBindings) as any

    return { products, total }
  })

  ipcMain.handle('products:getOne', (_event, id) => {
    return db.prepare('SELECT * FROM products WHERE id = ?').get(id)
  })

  ipcMain.handle('products:create', (_event, data) => {
    try {
      const stmt = db.prepare(`
        INSERT INTO products (name, type, unit, safe_stock, history_stock, spec, stock, parent_membrane_id, parent_substrate_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)

      const result = stmt.run(
        data.name,
        data.type,
        data.unit || '米',
        data.safe_stock || 0,
        data.history_stock || 0,
        data.spec || null,
        data.history_stock || 0,
        data.parent_membrane_id || null,
        data.parent_substrate_id || null
      )

      const newProductId = Number(result.lastInsertRowid)

      if (data.type === '基材') {
        try {
          autoCreateSpec(db, data.name, data.type, data.spec)
        } catch (e) {
          console.error('Auto-create spec failed:', e)
        }
      }

      return JSON.parse(JSON.stringify({ id: newProductId }))
    } catch (e: any) {
      console.error('products:create error:', e)
      throw new Error(e.message || 'Failed to create product')
    }
  })

  ipcMain.handle('products:batchCreateFinished', (_event, data) => {
    const { membrane_ids, substrate_ids } = data as { membrane_ids: number[]; substrate_ids: number[] }
    const membranes = membrane_ids.map(id =>
      db.prepare('SELECT * FROM products WHERE id = ?').get(id)
    ).filter(Boolean) as any[]
    const substrates = substrate_ids.map(id =>
      db.prepare('SELECT * FROM products WHERE id = ?').get(id)
    ).filter(Boolean) as any[]

    const insertStmt = db.prepare(`
      INSERT INTO products (name, type, unit, stock, history_stock, safe_stock, spec, parent_membrane_id, parent_substrate_id)
      VALUES (?, '成品', '张', 0, 0, 0, ?, ?, ?)
    `)
    const checkStmt = db.prepare("SELECT id FROM products WHERE name = ? AND type = '成品'")

    let created = 0
    for (const membrane of membranes) {
      for (const substrate of substrates) {
        const specPart = substrate.spec || substrate.name
        const finishedName = `${membrane.name}${specPart}`
        const existing = checkStmt.get(finishedName)
        if (!existing) {
          insertStmt.run(finishedName, specPart, membrane.id, substrate.id)
          created++
        }
      }
    }
    return { created }
  })

  ipcMain.handle('products:update', (_event, id, data) => {
    const fields: string[] = []
    const values: any[] = []

    for (const [key, value] of Object.entries(data)) {
      if (key !== 'id' && key !== 'created_at') {
        fields.push(`${key} = ?`)
        values.push(value)
      }
    }

    fields.push('updated_at = CURRENT_TIMESTAMP')
    values.push(id)

    db.prepare(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`).run(...values)

    if ('history_stock' in data) {
      recalculateStock(db, id)
    }

    return { success: true }
  })

  ipcMain.handle('products:delete', (_event, id) => {
    const product = db.prepare('SELECT name, type, spec FROM products WHERE id = ?').get(id) as any

    db.prepare('DELETE FROM inbound WHERE product_id = ?').run(id)
    db.prepare('DELETE FROM outbound WHERE product_id = ?').run(id)
    db.prepare('DELETE FROM products WHERE id = ?').run(id)

    if (product && product.type === '基材') {
      const specName = product.spec || product.name
      db.prepare('DELETE FROM specs WHERE name = ? AND type = ?').run(specName, product.type)
    }

    return { success: true }
  })

  ipcMain.handle('products:dashboardStats', () => {
    const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products').get() as any
    const lowStock = db.prepare(
      'SELECT COUNT(*) as count FROM products WHERE safe_stock > 0 AND stock <= safe_stock'
    ).get() as any

    const today = new Date().toISOString().split('T')[0]
    const todayInbound = db.prepare(
      'SELECT COALESCE(SUM(quantity), 0) as total, COALESCE(SUM(amount), 0) as totalAmount FROM inbound WHERE date = ?'
    ).get(today) as any
    const todayOutbound = db.prepare(
      'SELECT COALESCE(SUM(quantity), 0) as total, COALESCE(SUM(amount), 0) as totalAmount FROM outbound WHERE date = ?'
    ).get(today) as any

    const recentInbound = db.prepare(
      'SELECT * FROM inbound ORDER BY date DESC, id DESC LIMIT 10'
    ).all()
    const recentOutbound = db.prepare(
      'SELECT * FROM outbound ORDER BY date DESC, id DESC LIMIT 10'
    ).all()

    const lowStockProducts = db.prepare(
      'SELECT * FROM products WHERE safe_stock > 0 AND stock <= safe_stock ORDER BY stock ASC LIMIT 10'
    ).all()

    const trendDays = 7
    const trendData: { date: string; inbound: number; outbound: number }[] = []
    for (let i = trendDays - 1; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = d.toISOString().split('T')[0]
      const dayIn = db.prepare(
        'SELECT COALESCE(SUM(quantity), 0) as total FROM inbound WHERE date = ?'
      ).get(dateStr) as any
      const dayOut = db.prepare(
        'SELECT COALESCE(SUM(quantity), 0) as total FROM outbound WHERE date = ?'
      ).get(dateStr) as any
      trendData.push({ date: dateStr, inbound: dayIn.total, outbound: dayOut.total })
    }

    const typeDistribution = db.prepare(
      "SELECT type, COUNT(*) as count FROM products GROUP BY type ORDER BY count DESC"
    ).all() as { type: string; count: number }[]

    return {
      totalProducts: totalProducts.count,
      lowStockCount: lowStock.count,
      todayInbound: todayInbound.total,
      todayOutbound: todayOutbound.total,
      todayInboundAmount: todayInbound.totalAmount,
      todayOutboundAmount: todayOutbound.totalAmount,
      recentInbound,
      recentOutbound,
      lowStockProducts,
      trendData,
      typeDistribution
    }
  })

  ipcMain.handle('products:getRecords', (_event, productId) => {
    const inbound = db.prepare(
      'SELECT * FROM inbound WHERE product_id = ? ORDER BY date DESC'
    ).all(productId)
    const outbound = db.prepare(
      'SELECT * FROM outbound WHERE product_id = ? ORDER BY date DESC'
    ).all(productId)
    return { inbound, outbound }
  })
}

function autoCreateSpec(db: Database.Database, productName: string, productType: string, spec?: string) {
  if (productType !== '基材') return
  const specName = spec || productName
  const existing = db.prepare('SELECT id FROM specs WHERE name = ? AND type = ?').get(specName, productType)
  if (!existing) {
    db.prepare('INSERT OR IGNORE INTO specs (name, type, length, width, area) VALUES (?, ?, 0, 0, 0)')
      .run(specName, productType)
  }
}
