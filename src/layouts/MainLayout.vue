<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()
const currentUsername = ref('')

onMounted(async () => {
  try {
    const { username } = await window.electronAPI.getCurrentUser()
    currentUsername.value = username || ''
  } catch {}
})

async function handleLogout() {
  await window.electronAPI.logout()
  router.push('/login')
}

const menuItems = [
  { path: '/', label: '首页概览', icon: 'DataBoard' },
  { path: '/inventory', label: '库存管理', icon: 'Box' },
  { path: '/inbound', label: '入库管理', icon: 'Download' },
  { path: '/outbound', label: '出库管理', icon: 'Upload' },
  { path: '/specs', label: '规格管理', icon: 'Grid' },
  { path: '/settings', label: '系统设置', icon: 'Setting' }
]

const currentPath = computed(() => route.path)

function navigateTo(path: string) {
  router.push(path)
}
</script>

<template>
  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-logo">
        <div class="logo-icon">辰</div>
        <span class="logo-text">恒升辰龙</span>
      </div>

      <nav class="sidebar-nav">
        <div
          v-for="item in menuItems"
          :key="item.path"
          :class="['nav-item', { active: currentPath === item.path }]"
          @click="navigateTo(item.path)"
        >
          <el-icon :size="18">
            <component :is="item.icon" />
          </el-icon>
          <span>{{ item.label }}</span>
        </div>
      </nav>

      <div class="sidebar-footer">
        <div class="user-info" v-if="currentUsername">
          <el-icon><User /></el-icon>
          <span>{{ currentUsername }}</span>
        </div>
        <el-button text size="small" @click="handleLogout">退出登录</el-button>
      </div>
    </aside>

    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<style scoped lang="scss">
.layout {
  display: flex;
  height: 100vh;
  width: 100vw;
}

.sidebar {
  width: var(--sidebar-width);
  min-width: var(--sidebar-width);
  height: 100vh;
  background: var(--card-bg);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  padding: 20px 0;
  padding-top: 40px;
  -webkit-app-region: drag;
}

.sidebar-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px 24px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 16px;
}

.logo-icon {
  width: 36px;
  height: 36px;
  background: var(--primary-color);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 16px;
  color: var(--text-primary);
}

.logo-text {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.sidebar-nav {
  flex: 1;
  padding: 0 12px;
  -webkit-app-region: no-drag;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 4px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  color: var(--text-secondary);
  font-size: 14px;
  transition: all 0.2s ease;
  position: relative;

  &:hover {
    background: var(--bg-color);
    color: var(--text-primary);
  }

  &.active {
    background: var(--primary-light);
    color: var(--text-primary);
    font-weight: 500;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 3px;
      height: 20px;
      background: var(--primary-color);
      border-radius: 0 3px 3px 0;
    }
  }
}

.sidebar-footer {
  padding: 16px 20px 0;
  border-top: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  -webkit-app-region: no-drag;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
}

.main-content {
  flex: 1;
  overflow: hidden;
  background: var(--bg-color);
}
</style>
