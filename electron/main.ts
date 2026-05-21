import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { initDatabase } from './database/index'
import { registerProductHandlers } from './database/products'
import { registerInboundHandlers } from './database/inbound'
import { registerOutboundHandlers } from './database/outbound'
import { registerSpecsHandlers } from './database/specs'
import { registerMigrationHandlers } from './database/migration'
import { registerAuthHandlers } from './database/auth'

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    },
    titleBarStyle: 'hiddenInset',
    show: false
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  // Patch ipcMain.handle to sanitize all return values (strip BigInt etc.)
  const originalHandle = ipcMain.handle.bind(ipcMain)
  ipcMain.handle = (channel: string, listener: any) => {
    return originalHandle(channel, async (event: any, ...args: any[]) => {
      try {
        console.log(`[IPC] ${channel} called with:`, JSON.stringify(args).slice(0, 200))
        const result = await listener(event, ...args)
        const sanitized = JSON.parse(JSON.stringify(result, (_key, value) =>
          typeof value === 'bigint' ? Number(value) : value
        ))
        console.log(`[IPC] ${channel} success`)
        return sanitized
      } catch (e: any) {
        console.error(`[IPC] ${channel} ERROR:`, e?.message || e)
        throw new Error(e?.message || 'Unknown error')
      }
    })
  }

  const db = initDatabase()

  registerAuthHandlers(db)
  registerProductHandlers(db)
  registerInboundHandlers(db)
  registerOutboundHandlers(db)
  registerSpecsHandlers(db)
  registerMigrationHandlers(db)

  ipcMain.handle('dialog:openFile', async (_event, options) => {
    const result = await dialog.showOpenDialog(mainWindow!, options)
    return result
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
