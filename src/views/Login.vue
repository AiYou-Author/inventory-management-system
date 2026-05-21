<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const mode = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const loading = ref(false)

async function handleLogin() {
  if (!username.value.trim() || !password.value) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  loading.value = true
  try {
    await window.electronAPI.login(username.value.trim(), password.value)
    router.push('/')
  } catch (e: any) {
    ElMessage.error(e?.message || '登录失败')
  } finally {
    loading.value = false
  }
}

async function handleRegister() {
  if (!username.value.trim() || !password.value) {
    ElMessage.warning('请输入用户名和密码')
    return
  }
  if (password.value !== confirmPassword.value) {
    ElMessage.warning('两次密码输入不一致')
    return
  }
  loading.value = true
  try {
    await window.electronAPI.register(username.value.trim(), password.value)
    ElMessage.success('注册成功')
    router.push('/')
  } catch (e: any) {
    ElMessage.error(e?.message || '注册失败')
  } finally {
    loading.value = false
  }
}

function switchMode() {
  mode.value = mode.value === 'login' ? 'register' : 'login'
  password.value = ''
  confirmPassword.value = ''
}
</script>

<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-logo">
        <div class="logo-icon">辰</div>
        <h1>恒升辰龙库存管理</h1>
      </div>

      <div class="login-form">
        <h2>{{ mode === 'login' ? '登录' : '注册' }}</h2>

        <el-form @submit.prevent="mode === 'login' ? handleLogin() : handleRegister()">
          <el-form-item>
            <el-input
              v-model="username"
              placeholder="用户名"
              size="large"
              prefix-icon="User"
            />
          </el-form-item>
          <el-form-item>
            <el-input
              v-model="password"
              type="password"
              placeholder="密码"
              size="large"
              prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-form-item v-if="mode === 'register'">
            <el-input
              v-model="confirmPassword"
              type="password"
              placeholder="确认密码"
              size="large"
              prefix-icon="Lock"
              show-password
            />
          </el-form-item>
          <el-form-item>
            <el-button
              type="primary"
              size="large"
              :loading="loading"
              style="width: 100%"
              native-type="submit"
            >
              {{ mode === 'login' ? '登录' : '注册' }}
            </el-button>
          </el-form-item>
        </el-form>

        <div class="switch-mode">
          <span v-if="mode === 'login'">
            还没有账号？
            <el-link type="primary" @click="switchMode">立即注册</el-link>
          </span>
          <span v-else>
            已有账号？
            <el-link type="primary" @click="switchMode">返回登录</el-link>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login-page {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-color);
  -webkit-app-region: drag;
}

.login-card {
  width: 400px;
  background: var(--card-bg);
  border-radius: var(--radius);
  padding: 48px 40px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
  -webkit-app-region: no-drag;
}

.login-logo {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
  margin-bottom: 36px;

  .logo-icon {
    width: 44px;
    height: 44px;
    background: var(--primary-color);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 20px;
    color: var(--text-primary);
  }

  h1 {
    font-size: 20px;
    font-weight: 600;
    color: var(--text-primary);
  }
}

.login-form {
  h2 {
    font-size: 18px;
    font-weight: 600;
    margin-bottom: 24px;
    text-align: center;
    color: var(--text-primary);
  }
}

.switch-mode {
  text-align: center;
  margin-top: 16px;
  font-size: 14px;
  color: var(--text-secondary);
}
</style>
