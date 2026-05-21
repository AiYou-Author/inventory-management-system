import { ipcMain } from 'electron'
import Database from 'better-sqlite3'
import { recalculateStock } from './index'

export function registerInboundHandlers(db: Database.Database) {
  ipcMain.handle('inbound:getAll', (_event, params) => {
    let sql = 'SELECT * FROM inbound WHERE 1=1'
    const bindings: any[] = []

    if (params?.product_id) {
      sql += ' AND product_id = ?'
      bindings.push(params.product_id)
    }
    if (params?.product_type) {
      sql += ' AND product_type = ?'
      bindings.push(params.product_type)
    }
    if (params?.search) {
      sql += ' AND product_name LIKE ?'
      bindings.push(`%${params.search}%`)
    }
    if (params?.startDate) {
      sql += ' AND date >= ?'
      bindings.push(params.startDate)
    }
    if (params?.endDate) {
      sql += ' AND date <= ?'
      bindings.push(params.endDate)
    }

    sql += ' ORDER BY date DESC, id DESC'

    if (params?.limit) {
      sql += ' LIMIT ?'
      bindings.push(params.limit)
      if (params?.offset) {
        sql += ' OFFSET ?'
        bindings.push(params.offset)
      }
    }

    const records = db.prepare(sql).all(...bindings)

    let countSql = 'SELECT COUNT(*) as total FROM inbound WHERE 1=1'
    const countBindings: any[] = []
    if (params?.product_id) {
      countSql += ' AND product_id = ?'
      countBindings.push(params.product_id)
    }
    if (params?.product_type) {
      countSql += ' AND product_type = ?'
      countBindings.push(params.product_type)
    }
    if (params?.search) {
      countSql += ' AND product_name LIKE ?'
      countBindings.push(`%${params.search}%`)
    }
    if (params?.startDate) {
      countSql += ' AND date >= ?'
      countBindings.push(params.startDate)
    }
    if (params?.endDate) {
      countSql += ' AND date <= ?'
      countBindings.push(params.endDate)
    }
    const { total } = db.prepare(countSql).get(...countBindings) as any

    return { records, total }
  })

  ipcMain.handle('inbound:getOne', (_event, id) => {
    return db.prepare('SELECT * FROM inbound WHERE id = ?').get(id)
  })

  ipcMain.handle('inbound:create', (_event, data) => {
    const stmt = db.prepare(`
      INSERT INTO inbound (date, product_id, product_name, product_type, unit, spec, quantity, unit_price, area, amount, membrane_usage, remark, operator)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const result = stmt.run(
      data.date,
      data.product_id,
      data.product_name,
      data.product_type,
      data.unit || '米',
      data.spec || null,
      data.quantity || 0,
      data.unit_price || 0,
      data.area || 0,
      data.amount || 0,
      data.membrane_usage || 0,
      data.remark || null,
      data.operator || null
    )

    if (data.product_id) {
      recalculateStock(db, data.product_id)
    }

    return { id: Number(result.lastInsertRowid) }
  })

  ipcMain.handle('inbound:update', (_event, id, data) => {
    const old = db.prepare('SELECT product_id FROM inbound WHERE id = ?').get(id) as any

    const fields: string[] = []
    const values: any[] = []
    for (const [key, value] of Object.entries(data)) {
      if (key !== 'id' && key !== 'created_at') {
        fields.push(`${key} = ?`)
        values.push(value)
      }
    }
    values.push(id)
    db.prepare(`UPDATE inbound SET ${fields.join(', ')} WHERE id = ?`).run(...values)

    if (old?.product_id) recalculateStock(db, old.product_id)
    if (data.product_id && data.product_id !== old?.product_id) {
      recalculateStock(db, data.product_id)
    }

    return { success: true }
  })

  ipcMain.handle('inbound:delete', (_event, id) => {
    const record = db.prepare('SELECT product_id FROM inbound WHERE id = ?').get(id) as any
    db.prepare('DELETE FROM inbound WHERE id = ?').run(id)

    if (record?.product_id) {
      recalculateStock(db, record.product_id)
    }

    return { success: true }
  })
}
