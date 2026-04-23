<script setup lang="ts">
interface ContactItem {
  userId: number
  displayName: string
  subtitle?: string
}

defineProps<{
  contacts: ContactItem[]
  selectedPeerId: number | null
}>()

defineEmits<{
  select: [userId: number]
}>()
</script>

<template>
  <section class="panel">
    <header class="panel-header">
      <h3>联系人</h3>
      <span class="count">{{ contacts.length }}</span>
    </header>
    <p v-if="contacts.length === 0" class="tip">暂无联系人</p>
    <ul v-else class="list">
      <li v-for="item in contacts" :key="item.userId">
        <button
          class="item-btn"
          :class="{ active: selectedPeerId === item.userId }"
          type="button"
          @click="$emit('select', item.userId)"
        >
          <p class="title">{{ item.displayName }}</p>
          <p class="subtitle">{{ item.subtitle || `用户ID：${item.userId}` }}</p>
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

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}

.item-btn {
  width: 100%;
  border: 1px solid #e0e7f0;
  background: #fff;
  border-radius: 8px;
  text-align: left;
  padding: 8px;
  cursor: pointer;
}

.item-btn.active {
  border-color: #68a45d;
  background: #f1f8ef;
}

.title {
  margin: 0;
  font-size: 13px;
}

.subtitle {
  margin: 3px 0 0;
  color: #64748b;
  font-size: 12px;
}

.tip {
  margin: 0;
  color: #64748b;
  font-size: 12px;
}
</style>
