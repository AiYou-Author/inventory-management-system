import { createRouter, createMemoryHistory } from 'vue-router'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/login', name: 'Login', component: () => import('@/views/Login.vue'), meta: { guest: true } },
    { path: '/', name: 'Dashboard', component: () => import('@/views/Dashboard.vue') },
    { path: '/inventory', name: 'Inventory', component: () => import('@/views/Inventory.vue') },
    { path: '/inbound', name: 'Inbound', component: () => import('@/views/Inbound.vue') },
    { path: '/outbound', name: 'Outbound', component: () => import('@/views/Outbound.vue') },
    { path: '/specs', name: 'Specs', component: () => import('@/views/Specs.vue') },
    { path: '/settings', name: 'Settings', component: () => import('@/views/Settings.vue') }
  ]
})

router.beforeEach(async (to, _from, next) => {
  if (to.meta.guest) {
    next()
    return
  }
  try {
    const { username } = await window.electronAPI.getCurrentUser()
    if (username) {
      next()
    } else {
      next('/login')
    }
  } catch {
    next('/login')
  }
})

export default router
