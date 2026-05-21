# 恒升辰龙库存管理系统

跨平台桌面库存管理应用，使用 Electron + Vue 3 + SQLite 开发。

## 功能特性

- 原材料（膜、基材）管理
- 成品（膜+基材）自动批量创建
- 采购入库、生产记录、销售出库
- 库存自动计算
- 规格管理
- 数据导入导出
- 撤销操作
- 库存预警

## 技术栈

- **Electron 28+** - 桌面框架
- **Vue 3** - 前端框架（Composition API）
- **TypeScript** - 类型安全
- **Element Plus** - UI 组件库
- **Vite** - 构建工具
- **better-sqlite3** - 本地数据库

## 安装依赖

```bash
npm install
```

## 开发模式

```bash
npm run dev
```

## 各平台编译打包

### Windows

```bash
# 编译生产版本
npm run build

# 打包为 Windows NSIS 安装包（.exe）
npm run package
```

### macOS

```bash
# 编译生产版本
npm run build

# 打包为 macOS DMG 镜像（.dmg）
npm run package
```

### Linux

```bash
# 编译生产版本
npm run build

# 打包为 Linux AppImage（.AppImage）
npm run package
```

## 项目结构

```
├── src/                    # 前端源码
│   ├── views/             # 页面组件
│   ├── components/        # 通用组件
│   ├── composables/       # 组合式函数
│   ├── router/            # 路由配置
│   ├── layouts/           # 布局组件
│   └── App.vue            # 根组件
├── electron/              # Electron 后端
│   ├── main.ts            # 主进程
│   ├── preload.ts         # 预加载脚本
│   └── database/          # 数据库相关
├── origin_data/           # 初始数据
├── release/               # 打包输出目录
├── package.json
└── electron-builder.json  # 打包配置
```

## 其他命令

```bash
npm run lint         # 代码检查
npm run test         # 运行测试
```

## License

MIT
