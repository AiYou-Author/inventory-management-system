/// <reference types="vite/client" />

interface Window {
  electronAPI: {
    register: (username: string, password: string) => Promise<{ success: boolean; username: string }>
    login: (username: string, password: string) => Promise<{ success: boolean; username: string }>
    getCurrentUser: () => Promise<{ username: string | null }>
    logout: () => Promise<{ success: boolean }>

    getProducts: (params?: any) => Promise<{ products: any[]; total: number }>
    getProduct: (id: number) => Promise<any>
    createProduct: (data: any) => Promise<{ id: number }>
    batchCreateFinished: (data: { membrane_ids: number[]; substrate_ids: number[] }) => Promise<{ created: number }>
    updateProduct: (id: number, data: any) => Promise<{ success: boolean }>
    deleteProduct: (id: number) => Promise<{ success: boolean }>
    getDashboardStats: () => Promise<any>
    getProductRecords: (productId: number) => Promise<{ inbound: any[]; outbound: any[] }>

    getInboundRecords: (params?: any) => Promise<{ records: any[]; total: number }>
    getInboundRecord: (id: number) => Promise<any>
    createInbound: (data: any) => Promise<{ id: number }>
    updateInbound: (id: number, data: any) => Promise<{ success: boolean }>
    deleteInbound: (id: number) => Promise<{ success: boolean }>

    getOutboundRecords: (params?: any) => Promise<{ records: any[]; total: number }>
    getOutboundRecord: (id: number) => Promise<any>
    createOutbound: (data: any) => Promise<{ id: number }>
    updateOutbound: (id: number, data: any) => Promise<{ success: boolean }>
    deleteOutbound: (id: number) => Promise<{ success: boolean }>

    getSpecs: (params?: any) => Promise<any[]>
    createSpec: (data: any) => Promise<{ id: number }>
    updateSpec: (id: number, data: any) => Promise<{ success: boolean }>
    deleteSpec: (id: number) => Promise<{ success: boolean }>

    importCSV: (type: string, filePath: string) => Promise<any>
    importAllData: (dirPath: string) => Promise<any>
    exportData: (filePath: string) => Promise<any>
    backupDatabase: (filePath: string) => Promise<any>

    openFileDialog: (options: any) => Promise<any>
  }
}
