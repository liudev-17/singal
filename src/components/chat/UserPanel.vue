<script setup lang="ts">
import { computed } from 'vue'

interface UserProfile {
  userId: number
  username?: string
  nickname?: string
  avatarUrl?: string
}

const props = defineProps<{
  user: UserProfile
}>()

defineEmits<{
  logout: []
}>()

const displayName = computed(() => props.user.nickname || props.user.username || `用户#${props.user.userId}`)
const initials = computed(() => displayName.value.slice(0, 1).toUpperCase())
</script>

<template>
  <section class="user-panel">
    <div class="avatar">
      <img v-if="user.avatarUrl" :src="user.avatarUrl" alt="avatar" />
      <span v-else>{{ initials }}</span>
    </div>
    <div class="meta">
      <h2 class="name">{{ displayName }}</h2>
      <p class="uid">ID: {{ user.userId }}</p>
      <p class="username">用户名：{{ user.username || '-' }}</p>
    </div>
    <button class="logout-btn" type="button" @click="$emit('logout')">退出登录</button>
  </section>
</template>

<style scoped>
.user-panel {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid #d9e0ec;
  border-radius: 10px;
  background: #fff;
}

.avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  background: #dce9d8;
  color: #2f5d30;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.meta {
  min-width: 0;
  flex: 1;
}

.name {
  margin: 0;
  font-size: 15px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.uid,
.username {
  margin: 2px 0 0;
  color: #5d6778;
  font-size: 12px;
}

.logout-btn {
  border: 1px solid #cfd7e5;
  background: #fff;
  border-radius: 8px;
  padding: 6px 10px;
  cursor: pointer;
}
</style>
