import { ipcMain } from 'electron'
import Database from 'better-sqlite3'
import { createHash } from 'crypto'

let currentUser: string | null = null

function hashPassword(password: string): string {
  return createHash('sha256').update(password).digest('hex')
}

export function registerAuthHandlers(db: Database.Database) {
  ipcMain.handle('auth:register', (_event, data) => {
    const { username, password } = data
    if (!username || !password) {
      throw new Error('用户名和密码不能为空')
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
    if (existing) {
      throw new Error('用户名已存在')
    }

    const hashed = hashPassword(password)
    db.prepare('INSERT INTO users (username, password) VALUES (?, ?)').run(username, hashed)
    currentUser = username
    return { success: true, username }
  })

  ipcMain.handle('auth:login', (_event, data) => {
    const { username, password } = data
    if (!username || !password) {
      throw new Error('用户名和密码不能为空')
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any
    if (!user) {
      throw new Error('用户名或密码错误')
    }

    const hashed = hashPassword(password)
    if (user.password !== hashed) {
      throw new Error('用户名或密码错误')
    }

    currentUser = username
    return { success: true, username }
  })

  ipcMain.handle('auth:currentUser', () => {
    return { username: currentUser }
  })

  ipcMain.handle('auth:logout', () => {
    currentUser = null
    return { success: true }
  })
}
