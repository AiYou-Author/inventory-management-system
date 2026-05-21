<script setup lang="ts">
defineProps<{
  title: string
  value: string | number
  icon: string
  trend?: 'up' | 'down' | ''
  trendValue?: string
  color?: string
}>()
</script>

<template>
  <div class="stat-card">
    <div class="stat-header">
      <span class="stat-title">{{ title }}</span>
      <el-icon :size="20" :class="['stat-icon', color || '']">
        <component :is="icon" />
      </el-icon>
    </div>
    <div class="stat-value">{{ value }}</div>
    <div v-if="trendValue" :class="['stat-trend', trend]">
      <el-icon :size="12">
        <Top v-if="trend === 'up'" />
        <Bottom v-if="trend === 'down'" />
      </el-icon>
      <span>{{ trendValue }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.stat-card {
  background: var(--card-bg);
  border-radius: var(--radius);
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.06);
}

.stat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.stat-title {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
}

.stat-icon {
  color: var(--text-muted);

  &.warning { color: var(--warning-color); }
  &.success { color: var(--success-color); }
  &.danger { color: var(--danger-color); }
  &.primary { color: var(--primary-dark); }
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 8px;
}

.stat-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;

  &.up { color: var(--success-color); }
  &.down { color: var(--danger-color); }
}
</style>
