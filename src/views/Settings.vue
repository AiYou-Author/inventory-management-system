<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'

const importLoading = ref(false)
const importResult = ref<any>(null)

async function handleImportAll() {
  try {
    const result = await window.electronAPI.openFileDialog({
      properties: ['openDirectory'],
      title: '选择数据目录（包含4个CSV文件）'
    })

    if (result.canceled || !result.filePaths.length) return

    importLoading.value = true
    importResult.value = null

    const dirPath = result.filePaths[0]
    const response = await window.electronAPI.importAllData(dirPath)

    if (response.error) {
      ElMessage.error(`导入失败: ${response.error}`)
    } else {
      ElMessage.success('数据导入完成')
    }
    importResult.value = response.results
  } catch (e: any) {
    ElMessage.error(`导入失败: ${e.message}`)
  } finally {
    importLoading.value = false
  }
}

async function handleExport() {
  try {
    const result = await window.electronAPI.openFileDialog({
      properties: ['openDirectory'],
      title: '选择导出位置'
    })

    if (result.canceled || !result.filePaths.length) return

    const filePath = result.filePaths[0] + '/inventory_export_' + Date.now() + '.json'
    await window.electronAPI.exportData(filePath)
    ElMessage.success(`数据已导出到: ${filePath}`)
  } catch (e: any) {
    ElMessage.error(`导出失败: ${e.message}`)
  }
}

async function handleBackup() {
  try {
    const result = await window.electronAPI.openFileDialog({
      properties: ['openDirectory'],
      title: '选择备份位置'
    })

    if (result.canceled || !result.filePaths.length) return

    const filePath = result.filePaths[0] + '/inventory_backup_' + Date.now() + '.db'
    await window.electronAPI.backupDatabase(filePath)
    ElMessage.success(`数据库已备份到: ${filePath}`)
  } catch (e: any) {
    ElMessage.error(`备份失败: ${e.message}`)
  }
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>系统设置</h2>
    </div>

    <div class="settings-grid">
      <div class="setting-card">
        <div class="setting-icon import">
          <el-icon :size="28"><Upload /></el-icon>
        </div>
        <h3>导入飞书数据</h3>
        <p>从飞书多维表格导出的 CSV 文件批量导入数据。选择包含4个CSV文件的目录即可。</p>
        <el-button type="primary" :loading="importLoading" @click="handleImportAll">
          选择目录并导入
        </el-button>

        <div v-if="importResult" class="import-result">
          <h4>导入结果</h4>
          <div class="result-item" v-for="(val, key) in importResult" :key="key">
            <span class="result-label">{{ key }}</span>
            <span class="result-success">成功: {{ val.success }}</span>
            <span class="result-failed" v-if="val.failed">失败: {{ val.failed }}</span>
          </div>
        </div>
      </div>

      <div class="setting-card">
        <div class="setting-icon export">
          <el-icon :size="28"><Download /></el-icon>
        </div>
        <h3>导出数据</h3>
        <p>将所有数据导出为 JSON 文件，便于数据迁移和备份查看。</p>
        <el-button @click="handleExport">导出 JSON</el-button>
      </div>

      <div class="setting-card">
        <div class="setting-icon backup">
          <el-icon :size="28"><Files /></el-icon>
        </div>
        <h3>数据库备份</h3>
        <p>直接复制数据库文件进行完整备份，可用于灾难恢复。</p>
        <el-button @click="handleBackup">备份数据库</el-button>
      </div>

      <div class="setting-card">
        <div class="setting-icon info">
          <el-icon :size="28"><InfoFilled /></el-icon>
        </div>
        <h3>关于</h3>
        <p>恒升辰龙库存管理系统 v1.0.0</p>
        <p class="about-detail">基于 Electron + Vue 3 开发的桌面库存管理应用</p>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.setting-card {
  background: var(--card-bg);
  border-radius: var(--radius);
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.06);

  h3 {
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 8px;
    color: var(--text-primary);
  }

  p {
    font-size: 13px;
    color: var(--text-secondary);
    margin-bottom: 16px;
    line-height: 1.5;
  }
}

.setting-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;

  &.import {
    background: #FEF3C7;
    color: #D97706;
  }

  &.export {
    background: #D1FAE5;
    color: #059669;
  }

  &.backup {
    background: #DBEAFE;
    color: #2563EB;
  }

  &.info {
    background: #E5E7EB;
    color: #6B7280;
  }
}

.import-result {
  margin-top: 16px;
  padding: 12px;
  background: var(--bg-color);
  border-radius: var(--radius-sm);

  h4 {
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 8px;
  }
}

.result-item {
  display: flex;
  gap: 12px;
  font-size: 12px;
  padding: 4px 0;

  .result-label {
    font-weight: 500;
    min-width: 60px;
  }

  .result-success {
    color: var(--success-color);
  }

  .result-failed {
    color: var(--danger-color);
  }
}

.about-detail {
  color: var(--text-muted) !important;
  font-size: 12px !important;
}
</style>
