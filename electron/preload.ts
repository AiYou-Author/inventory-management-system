import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  // Auth
  register: (username: string, password: string) => ipcRenderer.invoke('auth:register', { username, password }),
  login: (username: string, password: string) => ipcRenderer.invoke('auth:login', { username, password }),
  getCurrentUser: () => ipcRenderer.invoke('auth:currentUser'),
  logout: () => ipcRenderer.invoke('auth:logout'),

  // Products
  getProducts: (params?: any) => ipcRenderer.invoke('products:getAll', params),
  getProduct: (id: number) => ipcRenderer.invoke('products:getOne', id),
  createProduct: (data: any) => ipcRenderer.invoke('products:create', data),
  batchCreateFinished: (data: any) => ipcRenderer.invoke('products:batchCreateFinished', data),
  updateProduct: (id: number, data: any) => ipcRenderer.invoke('products:update', id, data),
  deleteProduct: (id: number) => ipcRenderer.invoke('products:delete', id),
  getDashboardStats: () => ipcRenderer.invoke('products:dashboardStats'),
  getProductRecords: (productId: number) => ipcRenderer.invoke('products:getRecords', productId),

  // Inbound
  getInboundRecords: (params?: any) => ipcRenderer.invoke('inbound:getAll', params),
  getInboundRecord: (id: number) => ipcRenderer.invoke('inbound:getOne', id),
  createInbound: (data: any) => ipcRenderer.invoke('inbound:create', data),
  updateInbound: (id: number, data: any) => ipcRenderer.invoke('inbound:update', id, data),
  deleteInbound: (id: number) => ipcRenderer.invoke('inbound:delete', id),

  // Outbound
  getOutboundRecords: (params?: any) => ipcRenderer.invoke('outbound:getAll', params),
  getOutboundRecord: (id: number) => ipcRenderer.invoke('outbound:getOne', id),
  createOutbound: (data: any) => ipcRenderer.invoke('outbound:create', data),
  updateOutbound: (id: number, data: any) => ipcRenderer.invoke('outbound:update', id, data),
  deleteOutbound: (id: number) => ipcRenderer.invoke('outbound:delete', id),

  // Specs
  getSpecs: (params?: any) => ipcRenderer.invoke('specs:getAll', params),
  createSpec: (data: any) => ipcRenderer.invoke('specs:create', data),
  updateSpec: (id: number, data: any) => ipcRenderer.invoke('specs:update', id, data),
  deleteSpec: (id: number) => ipcRenderer.invoke('specs:delete', id),

  // Migration
  importCSV: (type: string, filePath: string) => ipcRenderer.invoke('migration:importCSV', type, filePath),
  importAllData: (dirPath: string) => ipcRenderer.invoke('migration:importAll', dirPath),
  exportData: (filePath: string) => ipcRenderer.invoke('migration:export', filePath),
  backupDatabase: (filePath: string) => ipcRenderer.invoke('migration:backup', filePath),

  // Dialog
  openFileDialog: (options: any) => ipcRenderer.invoke('dialog:openFile', options)
})
