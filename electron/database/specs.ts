import { ipcMain } from 'electron'
import Database from 'better-sqlite3'

export function registerSpecsHandlers(db: Database.Database) {
  ipcMain.handle('specs:getAll', (_event, params) => {
    let sql = 'SELECT * FROM specs WHERE 1=1'
    const bindings: any[] = []

    if (params?.type) {
      sql += ' AND type = ?'
      bindings.push(params.type)
    }
    if (params?.search) {
      sql += ' AND name LIKE ?'
      bindings.push(`%${params.search}%`)
    }

    sql += ' ORDER BY type ASC, name ASC'
    return db.prepare(sql).all(...bindings)
  })

  ipcMain.handle('specs:create', (_event, data) => {
    const area = (data.length || 0) * (data.width || 0)

    const stmt = db.prepare(`
      INSERT INTO specs (name, type, length, width, area)
      VALUES (?, ?, ?, ?, ?)
    `)

    const result = stmt.run(data.name, data.type || '基材', data.length || 0, data.width || 0, area)
    return { id: Number(result.lastInsertRowid) }
  })

  ipcMain.handle('specs:update', (_event, id, data) => {
    const area = (data.length || 0) * (data.width || 0)

    db.prepare(`
      UPDATE specs SET name = ?, type = ?, length = ?, width = ?, area = ?
      WHERE id = ?
    `).run(data.name, data.type || '基材', data.length || 0, data.width || 0, area, id)

    return { success: true }
  })

  ipcMain.handle('specs:delete', (_event, id) => {
    db.prepare('DELETE FROM specs WHERE id = ?').run(id)
    return { success: true }
  })
}
