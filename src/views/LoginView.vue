<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { loginApi } from '@/api/auth'
import { setCurrentUser, setToken, upsertKnownUser } from '@/utils/auth'

const router = useRouter()
const loading = ref(false)
const message = ref('')
const form = reactive({
  username: '',
  password: '',
})

function resolveToken(data: any): string {
  if (!data) return ''
  if (typeof data === 'string') return data
  return data.token || data.accessToken || data.jwt || ''
}

async function handleLogin() {
  message.value = ''
  if (!form.username || !form.password) {
    message.value = '用户名和密码不能为空'
    return
  }

  loading.value = true
  try {
    const data = await loginApi({
      username: form.username,
      password: form.password,
    })
    const token = resolveToken(data)
    if (!token) {
      message.value = `登录成功，但未识别到 token。返回：${JSON.stringify(data)}`
      return
    }
    setToken(token)
    const currentUser = {
      userId: data.userId,
      username: data.username || form.username,
      nickname: data.nickname,
      avatarUrl: data.avatarUrl,
    }
    setCurrentUser(currentUser)
    upsertKnownUser(currentUser)
    message.value = '登录成功，已保存 token'
    router.replace('/chat')
  } catch (error: any) {
    message.value = `登录失败：${error?.response?.data?.message || error.message}`
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="card">
    <h2 class="page-title">用户登录</h2>

    <div class="form-row">
      <label class="form-label">用户名</label>
      <input v-model.trim="form.username" class="form-input" placeholder="请输入用户名" />
    </div>

    <div class="form-row">
      <label class="form-label">密码</label>
      <input
        v-model.trim="form.password"
        class="form-input"
        type="password"
        placeholder="请输入密码"
      />
    </div>

    <button class="btn" :disabled="loading" @click="handleLogin">
      {{ loading ? '登录中...' : '登录' }}
    </button>

    <div v-if="message" class="status">{{ message }}</div>
  </section>
</template>
