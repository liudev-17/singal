<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { registerApi } from '@/api/auth'

const router = useRouter()
const loading = ref(false)
const message = ref('')
const form = reactive({
  username: '',
  password: '',
})

async function handleRegister() {
  message.value = ''
  if (!form.username || !form.password) {
    message.value = '用户名和密码不能为空'
    return
  }

  loading.value = true
  try {
    const data = await registerApi({
      username: form.username,
      password: form.password,
    })
    message.value = `注册成功：${JSON.stringify(data)}`
    setTimeout(() => {
      router.push('/login')
    }, 600)
  } catch (error: any) {
    message.value = `注册失败：${error?.response?.data?.message || error.message}`
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="card">
    <h2 class="page-title">用户注册</h2>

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

    <button class="btn" :disabled="loading" @click="handleRegister">
      {{ loading ? '提交中...' : '注册' }}
    </button>

    <p class="tip">注册后会自动跳转到登录页。</p>
    <div v-if="message" class="status">{{ message }}</div>
  </section>
</template>
