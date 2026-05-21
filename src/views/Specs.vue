<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const specs = ref<any[]>([])
const loading = ref(false)
const dialogVisible = ref(false)
const editingSpec = ref<any>(null)
const filterType = ref('')
const searchText = ref('')

const form = ref({
  name: '',
  type: '基材' as const,
  length: 0,
  width: 0
})

async function loadData() {
  loading.value = true
  try {
    const params: any = {}
    if (filterType.value) params.type = filterType.value
    if (searchText.value) params.search = searchText.value
    specs.value = await window.electronAPI.getSpecs(Object.keys(params).length ? params : undefined)
  } catch (e) {
    ElMessage.error('加载数据失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
watch([filterType, searchText], loadData)

function handleAdd() {
  editingSpec.value = null
  form.value = { name: '', type: '基材' as const, length: 0, width: 0 }
  dialogVisible.value = true
}

function handleEdit(row: any) {
  editingSpec.value = row
  form.value = { name: row.name, type: row.type, length: row.length || 0, width: row.width || 0 }
  dialogVisible.value = true
}

async function handleDelete(row: any) {
  try {
    await ElMessageBox.confirm(`确定删除规格「${row.name}」？`, '确认删除', { type: 'warning' })
    await window.electronAPI.deleteSpec(row.id)
    ElMessage.success('删除成功')
    loadData()
  } catch {}
}

async function handleSubmit() {
  if (!form.value.name.trim()) {
    ElMessage.warning('请输入规格名称')
    return
  }

  try {
    const rawData = JSON.parse(JSON.stringify(form.value))
    if (editingSpec.value) {
      await window.electronAPI.updateSpec(editingSpec.value.id, rawData)
      ElMessage.success('更新成功')
    } else {
      await window.electronAPI.createSpec(rawData)
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    loadData()
  } catch (e) {
    ElMessage.error('操作失败')
  }
}

</script>

<template>
  <div class="page-container">
    <div class="page-header">
      <h2>规格管理</h2>
      <el-button type="primary" @click="handleAdd">
        <el-icon><Plus /></el-icon>
        新增规格
      </el-button>
    </div>

    <div class="filter-bar">
      <el-input
        v-model="searchText"
        placeholder="搜索规格名称..."
        clearable
        style="width: 220px"
      />
    </div>

    <el-table :data="specs" v-loading="loading" stripe border style="width: 100%" @row-dblclick="handleEdit">
      <el-table-column prop="name" label="规格名称" min-width="200" sortable />
      <el-table-column prop="type" label="类型" width="100" sortable>
        <template #default="{ row }">
          <el-tag type="success" size="small">{{ row.type }}规格</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="length" label="长 (m)" width="100" sortable>
        <template #default="{ row }">{{ row.length || '-' }}</template>
      </el-table-column>
      <el-table-column prop="width" label="宽 (m)" width="100" sortable>
        <template #default="{ row }">{{ row.width || '-' }}</template>
      </el-table-column>
      <el-table-column prop="area" label="面积 (㎡)" width="110" sortable>
        <template #default="{ row }">{{ row.area ? row.area.toFixed(4) : '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button size="small" text type="primary" @click="handleEdit(row)">编辑</el-button>
          <el-button size="small" text type="danger" @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editingSpec ? '编辑规格' : '新增规格'" width="420px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="规格名称" required>
          <el-input v-model="form.name" placeholder="如 1.22*2.44碳晶" />
        </el-form-item>
        <el-form-item label="长 (m)">
          <el-input-number v-model="form.length" :min="0" :precision="3" style="width: 100%" />
        </el-form-item>
        <el-form-item label="宽 (m)">
          <el-input-number v-model="form.width" :min="0" :precision="3" style="width: 100%" />
        </el-form-item>
        <el-form-item label="面积">
          <span class="computed-area">{{ (form.length * form.width).toFixed(4) }} ㎡</span>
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
  align-items: center;
  margin-bottom: 16px;
}

.computed-area {
  font-size: 16px;
  font-weight: 600;
  color: var(--primary-dark);
}
</style>
