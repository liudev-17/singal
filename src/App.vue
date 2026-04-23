<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { getToken, removeCurrentUser, removeToken } from '@/utils/auth'

const router = useRouter()
const isLoggedIn = computed(() => Boolean(getToken()))

function handleLogout() {
  removeToken()
  removeCurrentUser()
  router.push('/login')
}
</script>

<template>
  <div class="app-shell">
    <header class="header">
      <h1 class="title">Signal 毕设演示前端</h1>
      <nav class="nav">
        <RouterLink to="/register">注册</RouterLink>
        <RouterLink to="/login">登录</RouterLink>
        <RouterLink to="/chat">聊天</RouterLink>
      </nav>
    </header>
    <main class="main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  max-width: 1240px;
  margin: 0 auto;
  padding: 20px;
}

.header {
  margin-bottom: 20px;
  border-bottom: 1px solid #d9d9d9;
  padding-bottom: 12px;
}

.title {
  margin: 0 0 10px;
  font-size: 22px;
}

.nav {
  display: flex;
  gap: 12px;
  align-items: center;
}

.nav a {
  color: #1d4ed8;
  text-decoration: none;
}

.nav a.router-link-active {
  font-weight: 700;
}

.logout-btn {
  border: 1px solid #d9d9d9;
  background: #fff;
  padding: 6px 10px;
  cursor: pointer;
}

.main {
  background: #fff;
}
</style>
