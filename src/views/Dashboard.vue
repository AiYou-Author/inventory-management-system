<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import StatCard from '@/components/StatCard.vue'

use([CanvasRenderer, LineChart, PieChart, GridComponent, TooltipComponent, LegendComponent])

const stats = ref({
  totalProducts: 0,
  lowStockCount: 0,
  todayInbound: 0,
  todayOutbound: 0,
  todayInboundAmount: 0,
  todayOutboundAmount: 0,
  recentInbound: [] as any[],
  recentOutbound: [] as any[],
  lowStockProducts: [] as any[],
  trendData: [] as { date: string; inbound: number; outbound: number }[],
  typeDistribution: [] as { type: string; count: number }[]
})

const loading = ref(true)

const drawerVisible = ref(false)
const drawerTitle = ref('')
const drawerType = ref<'inbound' | 'outbound' | 'lowStock'>('inbound')
const drawerData = ref<any[]>([])

onMounted(async () => {
  try {
    const data = await window.electronAPI.getDashboardStats()
    stats.value = data
  } catch (e) {
    console.error('Failed to load dashboard stats:', e)
  } finally {
    loading.value = false
  }
})

function showTodayInbound() {
  drawerTitle.value = '今日入库记录'
  drawerType.value = 'inbound'
  drawerData.value = stats.value.recentInbound.filter((r: any) => {
    const today = new Date().toISOString().split('T')[0]
    return r.date === today
  })
  if (drawerData.value.length === 0 && stats.value.todayInbound > 0) {
    drawerData.value = stats.value.recentInbound
  }
  drawerVisible.value = true
}

function showTodayOutbound() {
  drawerTitle.value = '今日出库记录'
  drawerType.value = 'outbound'
  drawerData.value = stats.value.recentOutbound.filter((r: any) => {
    const today = new Date().toISOString().split('T')[0]
    return r.date === today
  })
  if (drawerData.value.length === 0 && stats.value.todayOutbound > 0) {
    drawerData.value = stats.value.recentOutbound
  }
  drawerVisible.value = true
}

function showLowStock() {
  drawerTitle.value = '库存预警产品'
  drawerType.value = 'lowStock'
  drawerData.value = stats.value.lowStockProducts
  drawerVisible.value = true
}

async function onTrendChartClick(params: any) {
  const dataIndex = params.dataIndex
  const seriesName = params.seriesName
  const dateItem = stats.value.trendData[dataIndex]
  if (!dateItem) return

  const date = dateItem.date
  try {
    if (seriesName === '入库') {
      drawerTitle.value = `${date} 入库记录`
      drawerType.value = 'inbound'
      const result = await window.electronAPI.getInboundRecords({
        startDate: date,
        endDate: date,
        limit: 100,
        offset: 0
      })
      drawerData.value = result.records
    } else {
      drawerTitle.value = `${date} 出库记录`
      drawerType.value = 'outbound'
      const result = await window.electronAPI.getOutboundRecords({
        startDate: date,
        endDate: date,
        limit: 100,
        offset: 0
      })
      drawerData.value = result.records
    }
    drawerVisible.value = true
  } catch (e) {
    console.error('Failed to load records:', e)
  }
}

const recentRecords = computed(() => {
  const all = [
    ...stats.value.recentInbound.map(r => ({ ...r, _type: '入库' })),
    ...stats.value.recentOutbound.map(r => ({ ...r, _type: '出库' }))
  ]
  all.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date)
    return (b.id || 0) - (a.id || 0)
  })
  return all.slice(0, 10)
})

const trendOption = computed(() => ({
  tooltip: {
    trigger: 'axis'
  },
  legend: {
    data: ['入库', '出库'],
    bottom: 0
  },
  grid: {
    top: 20,
    left: 50,
    right: 20,
    bottom: 40
  },
  xAxis: {
    type: 'category',
    data: stats.value.trendData.map(d => d.date.slice(5)),
    axisLabel: { fontSize: 12 }
  },
  yAxis: {
    type: 'value',
    axisLabel: { fontSize: 12 }
  },
  series: [
    {
      name: '入库',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: '#67C23A' },
      areaStyle: { color: 'rgba(103, 194, 58, 0.1)' },
      data: stats.value.trendData.map(d => d.inbound)
    },
    {
      name: '出库',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      itemStyle: { color: '#E6A23C' },
      areaStyle: { color: 'rgba(230, 162, 60, 0.1)' },
      data: stats.value.trendData.map(d => d.outbound)
    }
  ]
}))

const typeColors: Record<string, string> = {
  '膜': '#E6A23C',
  '基材': '#67C23A',
  '成品': '#409EFF',
  '工字线': '#909399'
}

const pieOption = computed(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{b}: {c} ({d}%)'
  },
  legend: {
    orient: 'vertical',
    right: 10,
    top: 'center'
  },
  series: [
    {
      type: 'pie',
      radius: ['40%', '70%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderRadius: 6,
        borderColor: '#fff',
        borderWidth: 2
      },
      label: { show: false },
      emphasis: {
        label: { show: true, fontSize: 14, fontWeight: 'bold' }
      },
      data: stats.value.typeDistribution.map(d => ({
        name: d.type,
        value: d.count,
        itemStyle: { color: typeColors[d.type] || '#909399' }
      }))
    }
  ]
}))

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
  <div class="page-container" v-loading="loading">
    <div class="page-header">
      <h2>首页概览</h2>
    </div>

    <!-- Top: 5 stat cards -->
    <div class="stats-grid">
      <div class="stat-card-clickable" @click="showTodayInbound">
        <StatCard
          title="今日入库金额"
          :value="`¥${(stats.todayInboundAmount || 0).toFixed(0)}`"
          icon="Download"
          color="success"
        />
      </div>
      <div class="stat-card-clickable" @click="showTodayInbound">
        <StatCard
          title="今日入库数量"
          :value="stats.todayInbound"
          icon="Download"
          color="success"
        />
      </div>
      <div class="stat-card-clickable" @click="showTodayOutbound">
        <StatCard
          title="今日出库金额"
          :value="`¥${(stats.todayOutboundAmount || 0).toFixed(0)}`"
          icon="Upload"
          color="warning"
        />
      </div>
      <div class="stat-card-clickable" @click="showTodayOutbound">
        <StatCard
          title="今日出库数量"
          :value="stats.todayOutbound"
          icon="Upload"
          color="warning"
        />
      </div>
      <div class="stat-card-clickable" @click="showLowStock">
        <StatCard
          title="库存预警"
          :value="stats.lowStockCount"
          icon="WarningFilled"
          color="danger"
        />
      </div>
    </div>

    <!-- Middle: trend chart | pie chart | low stock list -->
    <div class="middle-grid">
      <div class="chart-card">
        <h3>近7天出入库趋势</h3>
        <v-chart :option="trendOption" autoresize style="height: 240px; cursor: pointer" @click="onTrendChartClick" />
      </div>
      <div class="chart-card">
        <h3>物料类型占比</h3>
        <v-chart :option="pieOption" autoresize style="height: 240px" />
      </div>
      <div class="chart-card alert-card">
        <h3>库存预警</h3>
        <div class="alert-list">
          <div v-for="item in stats.lowStockProducts.slice(0, 6)" :key="item.id" class="alert-item">
            <div class="alert-item-name">{{ item.name }}</div>
            <div class="alert-item-stock">
              <span class="stock-low">{{ item.stock }}</span>
              <span class="stock-divider">/</span>
              <span>{{ item.safe_stock }}</span>
            </div>
          </div>
          <div v-if="!stats.lowStockProducts.length" class="alert-empty">暂无预警</div>
        </div>
        <div v-if="stats.lowStockProducts.length > 6" class="alert-more" @click="showLowStock">
          查看全部 ({{ stats.lowStockCount }})
        </div>
      </div>
    </div>

    <!-- Bottom: recent records table -->
    <div class="bottom-grid">
      <div class="chart-card">
        <h3>最新出入库记录</h3>
        <el-table :data="recentRecords" size="small" max-height="260">
          <el-table-column prop="date" label="日期" width="100" />
          <el-table-column prop="_type" label="类型" width="60">
            <template #default="{ row }">
              <el-tag :type="row._type === '入库' ? 'success' : 'warning'" size="small">{{ row._type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="product_name" label="货品名称" min-width="150" />
          <el-table-column prop="product_type" label="品类" width="70">
            <template #default="{ row }">
              <el-tag :type="getTypeTag(row.product_type)" size="small">{{ row.product_type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="quantity" label="数量" width="70" />
          <el-table-column prop="unit" label="单位" width="50" />
          <el-table-column prop="amount" label="金额" width="90">
            <template #default="{ row }">
              {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
            </template>
          </el-table-column>
          <el-table-column prop="operator" label="负责人" width="80" />
        </el-table>
      </div>
    </div>

    <!-- Detail Drawer -->
    <el-drawer v-model="drawerVisible" :title="drawerTitle" size="650px">
      <template v-if="drawerType === 'inbound'">
        <el-table :data="drawerData" size="small">
          <el-table-column prop="date" label="日期" width="100" />
          <el-table-column prop="product_name" label="货品名称" min-width="150" />
          <el-table-column prop="product_type" label="类型" width="70" />
          <el-table-column prop="spec" label="规格" width="110" />
          <el-table-column prop="quantity" label="数量" width="70" />
          <el-table-column prop="unit" label="单位" width="50" />
          <el-table-column prop="amount" label="金额" width="80">
            <template #default="{ row }">
              {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
            </template>
          </el-table-column>
          <el-table-column prop="operator" label="负责人" width="80" />
        </el-table>
        <el-empty v-if="!drawerData.length" description="暂无入库记录" />
      </template>

      <template v-if="drawerType === 'outbound'">
        <el-table :data="drawerData" size="small">
          <el-table-column prop="date" label="日期" width="100" />
          <el-table-column prop="product_name" label="货品名称" min-width="150" />
          <el-table-column prop="product_type" label="类型" width="70" />
          <el-table-column prop="spec" label="规格" width="110" />
          <el-table-column prop="quantity" label="数量" width="70" />
          <el-table-column prop="unit" label="单位" width="50" />
          <el-table-column prop="amount" label="金额" width="80">
            <template #default="{ row }">
              {{ row.amount ? `¥${row.amount.toFixed(2)}` : '-' }}
            </template>
          </el-table-column>
          <el-table-column prop="operator" label="负责人" width="80" />
        </el-table>
        <el-empty v-if="!drawerData.length" description="暂无出库记录" />
      </template>

      <template v-if="drawerType === 'lowStock'">
        <el-table :data="drawerData" size="small">
          <el-table-column prop="name" label="货品名称" min-width="180" />
          <el-table-column prop="type" label="类型" width="80" />
          <el-table-column prop="stock" label="当前库存" width="90">
            <template #default="{ row }">
              <span class="stock-low">{{ row.stock }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="safe_stock" label="安全库存" width="90" />
          <el-table-column prop="unit" label="单位" width="60" />
          <el-table-column label="缺口" width="80">
            <template #default="{ row }">
              <span class="stock-low">{{ (row.safe_stock - row.stock).toFixed(1) }}</span>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-if="!drawerData.length" description="暂无库存预警" />
      </template>
    </el-drawer>
  </div>
</template>

<style scoped lang="scss">
.stats-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.stat-card-clickable {
  cursor: pointer;
  border-radius: var(--radius);
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  }

  &:active {
    transform: translateY(0);
  }
}

.middle-grid {
  display: grid;
  grid-template-columns: 2fr 1.5fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

.bottom-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

.chart-card {
  background: var(--card-bg);
  border-radius: var(--radius);
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.06);

  h3 {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 12px;
  }
}

.alert-card {
  display: flex;
  flex-direction: column;
}

.alert-list {
  flex: 1;
  overflow-y: auto;
}

.alert-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--border-color);

  &:last-child {
    border-bottom: none;
  }
}

.alert-item-name {
  font-size: 13px;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100px;
}

.alert-item-stock {
  font-size: 13px;
  white-space: nowrap;
}

.stock-low {
  color: var(--danger-color);
  font-weight: 600;
}

.stock-divider {
  color: var(--text-muted);
  margin: 0 2px;
}

.alert-empty {
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
  padding: 20px 0;
}

.alert-more {
  text-align: center;
  font-size: 13px;
  color: var(--primary-dark);
  cursor: pointer;
  padding-top: 8px;
  border-top: 1px solid var(--border-color);
  margin-top: 8px;

  &:hover {
    text-decoration: underline;
  }
}
</style>
