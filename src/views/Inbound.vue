<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { pushUndo } from '@/composables/useUndo'

const records = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const currentUsername = ref('')
const currentPage = ref(1)
const pageSize = ref(200)
const searchText = ref('')
const filterType = ref('')
const dateRange = ref<string[]>([])
const dialogVisible = ref(false)
const editingRecord = ref<any>(null)
const products = ref<any[]>([])
const productLoading = ref(false)
const specs = ref<any[]>([])

const productTypes = ['膜', '基材', '成品', '工字线']

const form = ref({
  date: new Date().toISOString().split('T')[0],
  product_id: null as number | null,
  product_name: '',
  product_type: '',
  unit: '米',
  spec: '',
  spec_id: null as number | null,
  quantity: 0,
  unit_price: 0,
  area: 0,
  amount: 0,
  membrane_usage: 0,
  remark: '',
  operator: ''
})

async function loadData() {
  loading.value = true
  try {
    const result = await window.electronAPI.getInboundRecords({
      product_type: filterType.value || undefined,
      search: searchText.value || undefined,
      startDate: dateRange.value?.[0] || undefined,
      endDate: dateRange.value?.[1] || undefined,
      limit: pageSize.value,
      offset: (currentPage.value - 1) * pageSize.value
    })
    records.value = result.records
    total.value = result.total
  } catch (e) {
    ElMessage.error('加载数据失败')
  } finally {
    loading.value = false
  }
}

async function searchProducts(query: string) {
  if (!query) {
    products.value = []
    return
  }
  productLoading.value = true
  try {
    const result = await window.electronAPI.getProducts({ search: query, limit: 50 })
    products.value = result.products
  } finally {
    productLoading.value = false
  }
}

async function loadSpecs() {
  try {
    specs.value = await window.electronAPI.getSpecs()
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

watch([filterType, searchText, dateRange], () => {
  currentPage.value = 1
  loadData()
})

function handleAdd() {
  editingRecord.value = null
  form.value = {
    date: new Date().toISOString().split('T')[0],
    product_id: null,
    product_name: '',
    product_type: '',
    unit: '米',
    spec: '',
    spec_id: null,
    quantity: 0,
    unit_price: 0,
    area: 0,
    amount: 0,
    membrane_usage: 0,
    remark: '',
    operator: currentUsername.value
  }
  products.value = []
  dialogVisible.value = true
}

function handleEdit(row: any) {
  editingRecord.value = row
  const matchedSpec = specs.value.find(s => s.name === row.spec)
  form.value = {
    date: row.date,
    product_id: row.product_id,
    product_name: row.product_name,
    product_type: row.product_type,
    unit: row.unit,
    spec: row.spec || '',
    spec_id: matchedSpec?.id || null,
    quantity: row.quantity,
    unit_price: row.unit_price,
    area: row.area,
    amount: row.amount,
    membrane_usage: row.membrane_usage || 0,
    remark: row.remark || '',
    operator: row.operator || ''
  }
  products.value = row.product_id ? [{ id: row.product_id, name: row.product_name, type: row.product_type, unit: row.unit, spec: row.spec }] : []
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  try {
    await ElMessageBox.confirm('确定删除此入库记录？', '确认删除', { type: 'warning' })
    const deletedData = JSON.parse(JSON.stringify(row))
    await window.electronAPI.deleteInbound(row.id)
    pushUndo({
      description: `删除入库「${row.product_name}」`,
      undo: async () => {
        await window.electronAPI.createInbound(deletedData)
        loadData()
      }
    })
    ElMessage.success('删除成功')
    loadData()
  } catch {}
}

function onProductSelect(productId: number) {
  const product = products.value.find(p => p.id === productId)
  if (product) {
    form.value.product_name = product.name
    form.value.product_type = product.type
    form.value.unit = product.unit
    form.value.spec = product.spec || ''
  }
}

function onSpecSelect(specId: number) {
  const spec = specs.value.find(s => s.id === specId)
  if (spec) {
    form.value.spec = spec.name
    recalcAreaAndAmount()
  }
}

function recalcAreaAndAmount() {
  const spec = specs.value.find(s => s.id === form.value.spec_id)
  if (spec && spec.area > 0) {
    form.value.area = spec.area * form.value.quantity
  }
  form.value.amount = form.value.unit_price * form.value.area
}

function calcAmount() {
  recalcAreaAndAmount()
}

async function handleSubmit() {
  if (!form.value.product_name.trim()) {
    ElMessage.warning('请选择货品')
    return
  }
  if (form.value.quantity <= 0) {
    ElMessage.warning('入库数量必须大于0')
    return
  }

  try {
    const rawData = JSON.parse(JSON.stringify(form.value))
    if (editingRecord.value) {
      const previousData = JSON.parse(JSON.stringify(editingRecord.value))
      await window.electronAPI.updateInbound(editingRecord.value.id, rawData)
      pushUndo({
        description: `编辑入库「${rawData.product_name}」`,
        undo: async () => {
          await window.electronAPI.updateInbound(previousData.id, previousData)
          loadData()
        }
      })
      ElMessage.success('更新成功')
    } else {
      const result = await window.electronAPI.createInbound(rawData)
      pushUndo({
        description: `新增入库「${rawData.product_name}」`,
        undo: async () => {
          await window.electronAPI.deleteInbound(result.id)
          loadData()
        }
      })
      ElMessage.success('入库成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    ElMessage.error('操作失败')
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
</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>入库管理</h2>
      <el-button type="primary" @click="handleAdd">
        <el-icon><Plus /></el-icon>
        新增入库
      </el-button>
    </div>

    <div class="filter-bar">
      <el-input
        v-model="searchText"
        placeholder="搜索货品名称..."
        clearable
        style="width: 220px"
      />
      <el-select v-model="filterType" placeholder="所有类型" clearable style="width: 130px">
        <el-option v-for="t in productTypes" :key="t" :label="t" :value="t" />
      </el-select>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        value-format="YYYY-MM-DD"
        style="width: 260px"
        clearable
      />
    </div>

    <el-table :data="records" v-loading="loading" stripe border style="width: 100%" @row-dblclick="handleEdit">
      <el-table-column prop="date" label="入库日期" min-width="110" sortable />
      <el-table-column prop="product_name" label="货品名称" min-width="180" sortable />
      <el-table-column prop="product_type" label="类型" min-width="80" sortable>
        <template #default="{ row }">
          <el-tag :type="getTypeTag(row.product_type)" size="small">{{ row.product_type }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="spec" label="规格" min-width="140" sortable />
      <el-table-column prop="quantity" label="数量" min-width="70" sortable />
      <el-table-column prop="unit" label="单位" min-width="60" sortable />
      <el-table-column prop="unit_price" label="单价" min-width="70" sortable />
      <el-table-column prop="area" label="平米" min-width="70" sortable />
      <el-table-column prop="amount" label="金额" min-width="90" sortable>
        <template #default="{ row }">
          {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="operator" label="负责人" min-width="80" sortable />
      <el-table-column prop="remark" label="备注" min-width="100" />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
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

    <el-dialog v-model="dialogVisible" :title="editingRecord ? '编辑入库' : '新增入库'" width="520px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="入库日期" required>
          <el-input v-model="form.date" type="date" style="width: 100%" />
        </el-form-item>
        <el-form-item label="选择货品" required>
          <el-select
            v-model="form.product_id"
            filterable
            remote
            :remote-method="searchProducts"
            :loading="productLoading"
            placeholder="输入关键字搜索货品"
            style="width: 100%"
            @change="onProductSelect"
          >
            <el-option
              v-for="p in products"
              :key="p.id"
              :label="`${p.name} (${p.type})`"
              :value="p.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="规格">
          <el-select
            v-model="form.spec_id"
            filterable
            clearable
            placeholder="选择规格"
            style="width: 100%"
            @change="onSpecSelect"
          >
            <el-option
              v-for="s in specs"
              :key="s.id"
              :label="`${s.name} (${s.length}×${s.width})`"
              :value="s.id"
            />
          </el-select>
        </el-form-item>
        <div style="display: flex; gap: 12px;">
          <el-form-item label="数量" required style="flex: 1">
            <el-input-number v-model="form.quantity" :min="0" :precision="2" style="width: 100%" @change="calcAmount" />
          </el-form-item>
          <el-form-item label="单价" style="flex: 1">
            <el-input-number v-model="form.unit_price" :min="0" :precision="2" style="width: 100%" @change="calcAmount" />
          </el-form-item>
        </div>
        <div style="display: flex; gap: 12px;">
          <el-form-item label="平米" style="flex: 1">
            <el-input-number v-model="form.area" :min="0" :precision="4" style="width: 100%" />
          </el-form-item>
          <el-form-item label="金额" style="flex: 1">
            <el-input-number v-model="form.amount" :min="0" :precision="2" style="width: 100%" />
          </el-form-item>
        </div>
        <el-form-item label="负责人">
          <el-input v-model="form.operator" placeholder="负责人" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="备注" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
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
</style>
