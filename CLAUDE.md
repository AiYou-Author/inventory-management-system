# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

恒升辰龙库存管理桌面应用 — a cross-platform desktop inventory management system replacing a Feishu (Lark) multidimensional table. Core differentiator: when a new "膜" (membrane) product is added, the system automatically combines it with all existing "基材" (substrates) to generate "成品" (finished product) records.

## Tech Stack

- **Desktop framework:** Electron 28+
- **Frontend:** Vue 3 + TypeScript (Composition API)
- **UI library:** Element Plus
- **Database:** SQLite 3 (local, encrypted)
- **Build tool:** Vite

## Build & Run Commands

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server + Electron in dev mode
npm run build        # Build production bundle
npm run package      # Package for current platform (.exe/.dmg/.AppImage)
npm run lint         # Run ESLint
npm run test         # Run tests
```

## Architecture

### Data Flow

```
Vue 3 UI → IPC (contextBridge) → Electron Main Process → better-sqlite3 → SQLite file
```

All database operations live in the main process; the renderer communicates via Electron IPC channels exposed through a preload script.

### Database Schema (SQLite)

Four core tables:
- **products** — inventory items with type enum ('膜', '基材', '成品', '工字线', '长城板膜'), tracks `history_stock` + computed `stock`
- **specs** — product dimensions (length × width → area auto-calculated)
- **inbound** — purchase/receiving records, auto-calculates area and amount
- **outbound** — sales/shipping records, same structure as inbound

Stock formula: `stock = history_stock + SUM(inbound.quantity) - SUM(outbound.quantity)`

### Key Business Logic

1. **Auto-combine (膜 + 基材 → 成品):** On creating a membrane product, iterate all substrates and generate finished products named `{膜名称} + {基材规格}` with `parent_membrane_id` and `parent_substrate_id` foreign keys.
2. **Stock recalculation:** Any inbound/outbound CRUD must trigger stock recomputation for the affected product.
3. **Data migration:** Import from Feishu-exported JSON/CSV, validate integrity, report success/failure counts.

### UI Pages

Dashboard (overview + alerts) → Inventory → Inbound → Outbound → Specs → Settings (import/export/backup)

## Conventions

- All user-facing text is in Chinese (zh-CN)
- Use Vue 3 Composition API (`<script setup lang="ts">`) exclusively
- Product units: 米 (meters), 张 (sheets), 根 (pieces)
- Monetary values are in CNY, prices are per square meter (元/平米)
- The detailed project spec lives in `.CLAUDE.md` (hidden file) at the repo root
