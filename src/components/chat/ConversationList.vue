<script setup lang="ts">
interface ConversationItem {
  peerUserId: number
  displayName: string
  lastMessage: string
  updatedAt: string
}

defineProps<{
  conversations: ConversationItem[]
  selectedPeerId: number | null
}>()

defineEmits<{
  select: [userId: number]
}>()
</script>

<template>
  <section class="panel">
    <header class="panel-header">
      <h3>会话列表</h3>
      <span class="count">{{ conversations.length }}</span>
    </header>
    <p v-if="conversations.length === 0" class="tip">暂无会话</p>
    <ul v-else class="list">
      <li v-for="item in conversations" :key="item.peerUserId">
        <button
          class="item-btn"
          :class="{ active: selectedPeerId === item.peerUserId }"
          type="button"
          @click="$emit('select', item.peerUserId)"
        >
          <div class="top">
            <p class="title">{{ item.displayName }}</p>
            <span class="time">{{ item.updatedAt }}</span>
          </div>
          <p class="preview">{{ item.lastMessage || '暂无消息' }}</p>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.panel {
  border: 1px solid #d9e0ec;
  border-radius: 10px;
  background: #fff;
  padding: 10px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.panel-header h3 {
  margin: 0;
  font-size: 14px;
}

.count {
  color: #5d6778;
  font-size: 12px;
}

.tip {
  margin: 0;
  color: #64748b;
  font-size: 12px;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  min-width: 0;
}

.list li {
  min-width: 0;
}

.item-btn {
  display: block;
  width: 100%;
  border: 1px solid #e0e7f0;
  background: #fff;
  border-radius: 8px;
  text-align: left;
  padding: 8px;
  cursor: pointer;
  min-width: 0;
}

.item-btn.active {
  border-color: #68a45d;
  background: #f1f8ef;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.title {
  margin: 0;
  font-size: 13px;
}

.time {
  color: #64748b;
  font-size: 11px;
  flex-shrink: 0;
}

.preview {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin: 4px 0 0;
  color: #475569;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
