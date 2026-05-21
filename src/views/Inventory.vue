<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { pushUndo } from '@/composables/useUndo'

const products = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const currentUsername = ref('')
const currentPage = ref(1)
const pageSize = ref(200)
const searchText = ref('')
const filterType = ref('')
const stockFilter = ref('')

const productTypes = ['膜', '基材', '成品', '工字线']

// Product dialog
const dialogVisible = ref(false)
const editingProduct = ref<any>(null)
const form = ref({
  name: '',
  type: '膜',
  unit: '米',
  spec: '',
  history_stock: 0,
  safe_stock: 0
})

// Batch finished product dialog
const batchFinishedVisible = ref(false)
const allMembranes = ref<any[]>([])
const allSubstrates = ref<any[]>([])
const selectedMembranes = ref<number[]>([])
const selectedSubstrates = ref<number[]>([])

// Batch substrate dialog
const batchSubstrateVisible = ref(false)
const batchMaterial = ref('')
const allSpecs = ref<any[]>([])
const selectedSpecs = ref<number[]>([])
const thicknessOptions = ['1', '0.8', '0.6']
const selectedThickness = ref<string[]>(['1'])

async function loadData() {
  loading.value = true
  try {
    const result = await window.electronAPI.getProducts({
      type: filterType.value || undefined,
      search: searchText.value || undefined,
      stockFilter: stockFilter.value || undefined,
      limit: pageSize.value,
      offset: (currentPage.value - 1) * pageSize.value
    })
    products.value = result.products
    total.value = result.total
  } catch {
    ElMessage.error('加载数据失败')
  } finally {
    loading.value = false
  }
}

async function loadMaterials() {
  try {
    const memResult = await window.electronAPI.getProducts({ type: '膜', limit: 5000 })
    allMembranes.value = memResult.products
    const subResult = await window.electronAPI.getProducts({ type: '基材', limit: 5000 })
    allSubstrates.value = subResult.products
  } catch {}
}

async function loadSpecs() {
  try {
    allSpecs.value = await window.electronAPI.getSpecs()
  } catch {}
}

onMounted(async () => {
  loadData()
  loadSpecs()
  try {
    const { username } = await window.electronAPI.getCurrentUser()
    currentUsername.value = username || ''
  } catch {}
})

watch([filterType, searchText, stockFilter], () => {
  currentPage.value = 1
  loadData()
})

// Product CRUD
function handleAdd() {
  editingProduct.value = null
  form.value = { name: '', type: '膜', unit: '米', spec: '', history_stock: 0, safe_stock: 0 }
  dialogVisible.value = true
}

function handleEdit(row: any) {
  editingProduct.value = row
  form.value = {
    name: row.name,
    type: row.type,
    unit: row.unit,
    spec: row.spec || '',
    history_stock: row.history_stock,
    safe_stock: row.safe_stock
  }
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确定删除「${row.name}」？关联的出入库记录也会被删除。`, '确认删除', { type: 'warning' })
    const deletedData = JSON.parse(JSON.stringify(row))
    await window.electronAPI.deleteProduct(row.id)
    pushUndo({
      description: `删除货品「${row.name}」`,
      undo: async () => {
        await window.electronAPI.createProduct(deletedData)
        loadData()
      }
    })
    ElMessage.success('删除成功')
    loadData()
  } catch {}
}

async function handleSubmit() {
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入名称')
    return
  }
  try {
    const data = JSON.parse(JSON.stringify(form.value))
    if (editingProduct.value) {
      const prev = JSON.parse(JSON.stringify(editingProduct.value))
      await window.electronAPI.updateProduct(editingProduct.value.id, data)
      pushUndo({
        description: `编辑货品「${data.name}」`,
        undo: async () => {
          await window.electronAPI.updateProduct(prev.id, prev)
          loadData()
        }
      })
      ElMessage.success('更新成功')
    } else {
      const result = await window.electronAPI.createProduct(data)
      pushUndo({
        description: `新增货品「${data.name}」`,
        undo: async () => {
          await window.electronAPI.deleteProduct(result.id)
          loadData()
        }
      })
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    loadData()
  } catch {
    ElMessage.error('操作失败')
  }
}

// Batch finished product
function handleBatchFinished() {
  selectedMembranes.value = []
  selectedSubstrates.value = []
  loadMaterials()
  batchFinishedVisible.value = true
}

function selectAllMembranes() {
  selectedMembranes.value = allMembranes.value.map(m => m.id)
}

function selectAllSubstrates() {
  selectedSubstrates.value = allSubstrates.value.map(s => s.id)
}

async function submitBatchFinished() {
  if (selectedMembranes.value.length === 0 || selectedSubstrates.value.length === 0) {
    ElMessage.warning('请至少选择一个膜和一个基材')
    return
  }
  try {
    const result = await window.electronAPI.batchCreateFinished({
      membrane_ids: selectedMembranes.value,
      substrate_ids: selectedSubstrates.value
    })
    ElMessage.success(`成功创建 ${result.created} 个成品`)
    batchFinishedVisible.value = false
    loadData()
  } catch {
    ElMessage.error('批量创建失败')
  }
}

// Batch substrate
function handleBatchSubstrate() {
  batchMaterial.value = ''
  selectedSpecs.value = []
  selectedThickness.value = ['1']
  loadSpecs()
  batchSubstrateVisible.value = true
}

function selectAllSpecs() {
  selectedSpecs.value = allSpecs.value.map(s => s.id)
}

function selectAllThickness() {
  selectedThickness.value = [...thicknessOptions]
}

async function submitBatchSubstrate() {
  if (!batchMaterial.value.trim()) {
    ElMessage.warning('请输入材料名称')
    return
  }
  if (selectedSpecs.value.length === 0) {
    ElMessage.warning('请选择至少一个规格')
    return
  }
  if (selectedThickness.value.length === 0) {
    ElMessage.warning('请选择至少一个厚度')
    return
  }

  let created = 0
  const createdIds: number[] = []
  for (const specId of selectedSpecs.value) {
    const spec = allSpecs.value.find(s => s.id === specId)
    if (!spec) continue
    for (const thickness of selectedThickness.value) {
      const suffix = thickness === '1' ? '' : ` ${thickness}厚度`
      const name = `${batchMaterial.value} ${spec.name}${suffix}`
      try {
        const result = await window.electronAPI.createProduct({
          name,
          type: '基材',
          unit: '米',
          spec: spec.name,
          history_stock: 0,
          safe_stock: 0
        })
        createdIds.push(result.id)
        created++
      } catch {}
    }
  }

  if (created > 0) {
    pushUndo({
      description: `批量新增${created}个基材`,
      undo: async () => {
        for (const id of createdIds) {
          await window.electronAPI.deleteProduct(id)
        }
        loadData()
      }
    })
    ElMessage.success(`成功创建 ${created} 个基材`)
    batchSubstrateVisible.value = false
    loadData()
  } else {
    ElMessage.warning('未创建任何基材')
  }
}

function handlePageChange(page: number) {
  currentPage.value = page
  loadData()
}

function handleSizeChange(size: number) {
  pageSize.value = size
  currentPage.value = 1
  loadData()
}

function getTypeTag(type: string) {
  const map: Record<string, string> = {
    '膜': 'warning',
    '基材': 'success',
    '成品': '',
    '工字线': 'info'
  }
  return map[type] || 'info'
}

// Records drawer
const recordsDrawerVisible = ref(false)
const recordsProduct = ref<any>(null)
const recordsTab = ref('inbound')
const recordsLoading = ref(false)
const inboundRecords = ref<any[]>([])
const outboundRecords = ref<any[]>([])

async function handleViewRecords(row: any) {
  recordsProduct.value = row
  recordsTab.value = 'inbound'
  recordsDrawerVisible.value = true
  await loadRecords(row.id)
}

async function loadRecords(productId: number) {
  recordsLoading.value = true
  try {
    const [inRes, outRes] = await Promise.all([
      window.electronAPI.getInboundRecords({ product_id: productId, limit: 500 }),
      window.electronAPI.getOutboundRecords({ product_id: productId, limit: 500 })
    ])
    inboundRecords.value = inRes.records
    outboundRecords.value = outRes.records
  } catch {
    ElMessage.error('加载出入库记录失败')
  } finally {
    recordsLoading.value = false
  }
}

// Edit record in drawer
const recordDialogVisible = ref(false)
const editingRecordType = ref<'inbound' | 'outbound'>('inbound')
const editingRecordData = ref<any>(null)
const recordForm = ref({
  date: '',
  quantity: 0,
  unit_price: 0,
  area: 0,
  amount: 0,
  remark: '',
  operator: ''
})

function handleEditRecord(row: any, type: 'inbound' | 'outbound') {
  editingRecordType.value = type
  editingRecordData.value = row
  recordForm.value = {
    date: row.date,
    quantity: row.quantity,
    unit_price: row.unit_price,
    area: row.area,
    amount: row.amount,
    remark: row.remark || '',
    operator: row.operator || ''
  }
  recordDialogVisible.value = true
}

function recalcRecordAmount() {
  recordForm.value.amount = recordForm.value.unit_price * recordForm.value.area
}

async function submitRecordEdit() {
  if (recordForm.value.quantity <= 0) {
    ElMessage.warning('数量必须大于0')
    return
  }
  try {
    const data = {
      ...editingRecordData.value,
      ...recordForm.value
    }
    if (editingRecordType.value === 'inbound') {
      await window.electronAPI.updateInbound(editingRecordData.value.id, data)
    } else {
      await window.electronAPI.updateOutbound(editingRecordData.value.id, data)
    }
    ElMessage.success('更新成功')
    recordDialogVisible.value = false
    if (recordsProduct.value) {
      await loadRecords(recordsProduct.value.id)
      loadData()
    }
  } catch {
    ElMessage.error('更新失败')
  }
}
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>库存管理</h2>
      <div style="display: flex; gap: 8px;">
        <el-button type="primary" @click="handleAdd">
          <el-icon><Plus /></el-icon> 新增货品
        </el-button>
        <el-button @click="handleBatchSubstrate">新增基材</el-button>
        <el-button @click="handleBatchFinished">新增成品</el-button>
      </div>
    </div>

    <div class="filter-bar">
      <el-input v-model="searchText" placeholder="搜索货品名称..." clearable style="width: 220px" />
      <el-select v-model="filterType" placeholder="所有类型" clearable style="width: 130px">
        <el-option v-for="t in productTypes" :key="t" :label="t" :value="t" />
      </el-select>
      <el-select v-model="stockFilter" placeholder="库存筛选" clearable style="width: 130px">
        <el-option label="低库存" value="low" />
        <el-option label="零库存" value="zero" />
        <el-option label="有库存" value="hasStock" />
      </el-select>
    </div>

    <el-table :data="products" v-loading="loading" stripe border style="width: 100%" @row-dblclick="handleEdit">
      <el-table-column prop="name" label="名称" min-width="200" sortable />
      <el-table-column prop="type" label="类型" min-width="80" sortable>
        <template #default="{ row }">
          <el-tag :type="getTypeTag(row.type)" size="small">{{ row.type }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="spec" label="规格" min-width="120" sortable />
      <el-table-column prop="stock" label="库存" min-width="80" sortable>
        <template #default="{ row }">
          <span :class="{ 'low-stock': row.safe_stock > 0 && row.stock <= row.safe_stock }">{{ row.stock }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="unit" label="单位" min-width="60" />
      <el-table-column prop="history_stock" label="历史库存" min-width="90" />
      <el-table-column prop="safe_stock" label="安全库存" min-width="90" />
      <el-table-column label="操作" width="190" fixed="right">
        <template #default="{ row }">
          <el-button size="small" text type="primary" @click="handleViewRecords(row)">记录</el-button>
          <el-button size="small" text type="primary" @click="handleEdit(row)">编辑</el-button>
          <el-button size="small" text type="danger" @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-wrapper">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[50, 100, 200, 500]"
        layout="total, sizes, prev, pager, next"
        @current-change="handlePageChange"
        @size-change="handleSizeChange"
      />
    </div>

    <!-- Add/Edit Product Dialog -->
    <el-dialog v-model="dialogVisible" :title="editingProduct ? '编辑货品' : '新增货品'" width="450px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="名称" required>
          <el-input v-model="form.name" placeholder="货品名称" />
        </el-form-item>
        <el-form-item label="类型" required>
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="t in productTypes" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>
        <el-form-item label="单位">
          <el-input v-model="form.unit" placeholder="米" />
        </el-form-item>
        <el-form-item label="规格">
          <el-input v-model="form.spec" placeholder="规格说明" />
        </el-form-item>
        <div style="display: flex; gap: 12px;">
          <el-form-item label="历史库存" style="flex: 1">
            <el-input-number v-model="form.history_stock" :min="0" :precision="2" style="width: 100%" />
          </el-form-item>
          <el-form-item label="安全库存" style="flex: 1">
            <el-input-number v-model="form.safe_stock" :min="0" :precision="2" style="width: 100%" />
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- Batch Finished Product Dialog -->
    <el-dialog v-model="batchFinishedVisible" title="批量新增成品 (膜 × 基材)" width="700px">
      <div class="batch-substrate-columns">
        <div class="batch-substrate-col">
          <div class="batch-substrate-header">
            <span>选择膜</span>
            <el-button size="small" @click="selectAllMembranes">全选</el-button>
          </div>
          <el-checkbox-group v-model="selectedMembranes" class="spec-checkbox-group">
            <el-checkbox v-for="m in allMembranes" :key="m.id" :label="m.id" :value="m.id">{{ m.name }}</el-checkbox>
          </el-checkbox-group>
        </div>
        <div class="batch-substrate-col">
          <div class="batch-substrate-header">
            <span>选择基材</span>
            <el-button size="small" @click="selectAllSubstrates">全选</el-button>
          </div>
          <el-checkbox-group v-model="selectedSubstrates" class="spec-checkbox-group">
            <el-checkbox v-for="s in allSubstrates" :key="s.id" :label="s.id" :value="s.id">{{ s.name }}</el-checkbox>
          </el-checkbox-group>
        </div>
      </div>
      <template #footer>
        <el-button @click="batchFinishedVisible = false">取消</el-button>
        <el-button type="primary" @click="submitBatchFinished">
          创建 ({{ selectedMembranes.length }} × {{ selectedSubstrates.length }} = {{ selectedMembranes.length * selectedSubstrates.length }})
        </el-button>
      </template>
    </el-dialog>

    <!-- Batch Substrate Dialog -->
    <el-dialog v-model="batchSubstrateVisible" title="批量新增基材" width="650px">
      <el-form label-width="80px">
        <el-form-item label="材料名称" required>
          <el-input v-model="batchMaterial" placeholder="输入材料名称" />
        </el-form-item>
      </el-form>
      <div class="batch-substrate-columns">
        <div class="batch-substrate-col">
          <div class="batch-substrate-header">
            <span>选择规格</span>
            <el-button size="small" @click="selectAllSpecs">全选</el-button>
          </div>
          <el-checkbox-group v-model="selectedSpecs" class="spec-checkbox-group">
            <el-checkbox v-for="s in allSpecs" :key="s.id" :label="s.id" :value="s.id">
              {{ s.name }} ({{ s.length }}×{{ s.width }})
            </el-checkbox>
          </el-checkbox-group>
        </div>
        <div class="batch-substrate-col">
          <div class="batch-substrate-header">
            <span>选择厚度</span>
            <el-button size="small" @click="selectAllThickness">全选</el-button>
          </div>
          <el-checkbox-group v-model="selectedThickness" class="spec-checkbox-group">
            <el-checkbox v-for="t in thicknessOptions" :key="t" :label="t" :value="t">
              {{ t === '1' ? '1 (默认，无后缀)' : `${t} (加"${t}厚度"后缀)` }}
            </el-checkbox>
          </el-checkbox-group>
        </div>
      </div>
      <template #footer>
        <el-button @click="batchSubstrateVisible = false">取消</el-button>
        <el-button type="primary" @click="submitBatchSubstrate">创建</el-button>
      </template>
    </el-dialog>

    <!-- Records Drawer -->
    <el-drawer v-model="recordsDrawerVisible" :title="`出入库记录 — ${recordsProduct?.name || ''}`" size="750px">
      <el-tabs v-model="recordsTab">
        <el-tab-pane label="入库记录" name="inbound">
          <el-table :data="inboundRecords" size="small" v-loading="recordsLoading" @row-dblclick="(row: any) => handleEditRecord(row, 'inbound')" style="cursor: pointer">
            <el-table-column prop="date" label="日期" width="100" />
            <el-table-column prop="spec" label="规格" width="120" />
            <el-table-column prop="quantity" label="数量" width="70" />
            <el-table-column prop="unit" label="单位" width="50" />
            <el-table-column prop="unit_price" label="单价" width="70" />
            <el-table-column prop="area" label="平米" width="70" />
            <el-table-column prop="amount" label="金额" width="90">
              <template #default="{ row }">
                {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
              </template>
            </el-table-column>
            <el-table-column prop="operator" label="负责人" width="80" />
            <el-table-column prop="remark" label="备注" min-width="100" />
          </el-table>
          <el-empty v-if="!recordsLoading && inboundRecords.length === 0" description="暂无入库记录" />
        </el-tab-pane>
        <el-tab-pane label="出库记录" name="outbound">
          <el-table :data="outboundRecords" size="small" v-loading="recordsLoading" @row-dblclick="(row: any) => handleEditRecord(row, 'outbound')" style="cursor: pointer">
            <el-table-column prop="date" label="日期" width="100" />
            <el-table-column prop="spec" label="规格" width="120" />
            <el-table-column prop="quantity" label="数量" width="70" />
            <el-table-column prop="unit" label="单位" width="50" />
            <el-table-column prop="unit_price" label="单价" width="70" />
            <el-table-column prop="area" label="平米" width="70" />
            <el-table-column prop="amount" label="金额" width="90">
              <template #default="{ row }">
                {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
              </template>
            </el-table-column>
            <el-table-column prop="operator" label="负责人" width="80" />
            <el-table-column prop="remark" label="备注" min-width="100" />
          </el-table>
          <el-empty v-if="!recordsLoading && outboundRecords.length === 0" description="暂无出库记录" />
        </el-tab-pane>
      </el-tabs>
    </el-drawer>

    <!-- Edit Record Dialog -->
    <el-dialog v-model="recordDialogVisible" :title="editingRecordType === 'inbound' ? '编辑入库记录' : '编辑出库记录'" width="480px">
      <el-form :model="recordForm" label-width="70px">
        <el-form-item label="日期" required>
          <el-input v-model="recordForm.date" type="date" style="width: 100%" />
        </el-form-item>
        <div style="display: flex; gap: 12px;">
          <el-form-item label="数量" required style="flex: 1">
            <el-input-number v-model="recordForm.quantity" :min="0" :precision="2" style="width: 100%" @change="recalcRecordAmount" />
          </el-form-item>
          <el-form-item label="单价" style="flex: 1">
            <el-input-number v-model="recordForm.unit_price" :min="0" :precision="2" style="width: 100%" @change="recalcRecordAmount" />
          </el-form-item>
        </div>
        <div style="display: flex; gap: 12px;">
          <el-form-item label="平米" style="flex: 1">
            <el-input-number v-model="recordForm.area" :min="0" :precision="4" style="width: 100%" @change="recalcRecordAmount" />
          </el-form-item>
          <el-form-item label="金额" style="flex: 1">
            <el-input-number v-model="recordForm.amount" :min="0" :precision="2" style="width: 100%" />
          </el-form-item>
        </div>
        <el-form-item label="负责人">
          <el-input v-model="recordForm.operator" placeholder="负责人" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="recordForm.remark" type="textarea" :rows="2" placeholder="备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="recordDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRecordEdit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}
.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.low-stock {
  color: #f56c6c;
  font-weight: bold;
}
.vertical-checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 300px;
  overflow-y: auto;
}
.batch-substrate-columns {
  display: flex;
  gap: 24px;
}
.batch-substrate-col {
  flex: 1;
  min-width: 0;
}
.batch-substrate-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  font-weight: 600;
  font-size: 14px;
}
.spec-checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 300px;
  overflow-y: auto;
}
</style>
