<script setup lang="ts">
import { computed } from 'vue'

interface PeerInfo {
  userId: number
  displayName: string
  subtitle?: string
}

const props = defineProps<{
  peer: PeerInfo | null
  sessionRef: string
}>()

const sessionStatus = computed(() => (props.sessionRef ? '会话已建立' : '尚未建立会话'))
</script>

<template>
  <header class="chat-header">
    <div v-if="peer" class="meta">
      <h2 class="name">{{ peer.displayName }}</h2>
      <p class="sub">{{ peer.subtitle || `用户ID：${peer.userId}` }}</p>
    </div>
    <div v-else class="meta">
      <h2 class="name">请选择聊天对象</h2>
      <p class="sub">可从联系人或会话列表中选择</p>
    </div>
    <span class="status" :class="{ ready: Boolean(sessionRef) }">{{ sessionStatus }}</span>
  </header>
</template>

<style scoped>
.chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid #e2e8f0;
  background: #fff;
}

.meta {
  min-width: 0;
}

.name {
  margin: 0;
  font-size: 16px;
}

.sub {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 12px;
}

.status {
  flex-shrink: 0;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
  font-size: 12px;
  padding: 5px 10px;
}

.status.ready {
  background: #dff3da;
  color: #2f5d30;
}
</style>
