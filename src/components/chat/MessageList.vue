<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

interface MessageTechnical {
  messageType: string
  messageVersion: number
  cipherText: string
  status: string
  createdAt?: string
  sessionRef?: string
  decryptError?: string
}

interface MessageItem {
  localId: string
  direction: 'incoming' | 'outgoing' | 'system'
  plaintext?: string
  fallbackText: string
  createdAt: string
  technical: MessageTechnical
}

const props = defineProps<{
  messages: MessageItem[]
  hasPeer: boolean
}>()

const listRef = ref<HTMLElement | null>(null)

watch(
  () => props.messages.length,
  async () => {
    await nextTick()
    if (listRef.value) {
      listRef.value.scrollTo({
        top: listRef.value.scrollHeight,
        behavior: 'smooth',
      })
    }
  },
)

function resolveBubbleText(item: MessageItem): string {
  if (item.plaintext && item.plaintext.trim()) return item.plaintext
  return item.fallbackText || '[空消息]'
}

function formatCipher(cipherText: string): string {
  if (!cipherText) return '-'
  return cipherText.length > 120 ? `${cipherText.slice(0, 120)}...` : cipherText
}
</script>

<template>
  <section ref="listRef" class="message-list-wrap">
    <div v-if="!hasPeer" class="empty">请选择联系人后开始聊天</div>
    <div v-else-if="messages.length === 0" class="empty">暂无消息</div>
    <ul v-else class="message-list">
      <li
        v-for="item in messages"
        :key="item.localId"
        class="row"
        :class="{
          incoming: item.direction === 'incoming',
          outgoing: item.direction === 'outgoing',
          system: item.direction === 'system',
        }"
      >
        <div class="bubble">
          <p>{{ resolveBubbleText(item) }}</p>

          <details class="tech">
            <summary>查看技术详情</summary>
            <div class="tech-body">
              <p><strong>messageType：</strong>{{ item.technical.messageType || '-' }}</p>
              <p><strong>messageVersion：</strong>{{ item.technical.messageVersion ?? '-' }}</p>
              <p><strong>status：</strong>{{ item.technical.status || '-' }}</p>
              <p><strong>sessionRef：</strong>{{ item.technical.sessionRef || '-' }}</p>
              <p><strong>createdAt：</strong>{{ item.technical.createdAt || '-' }}</p>
              <p><strong>cipherText：</strong>{{ formatCipher(item.technical.cipherText) }}</p>
              <p v-if="item.technical.decryptError">
                <strong>decryptError：</strong>{{ item.technical.decryptError }}
              </p>
            </div>
          </details>

          <time>{{ item.createdAt }}</time>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.message-list-wrap {
  flex: 1;
  overflow: auto;
  padding: 16px 16px 24px;
  background: linear-gradient(180deg, #f6f8fb 0%, #edf2f7 100%);
}

.message-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}

.row {
  display: flex;
}

.row.incoming {
  justify-content: flex-start;
}

.row.outgoing {
  justify-content: flex-end;
}

.row.system {
  justify-content: center;
}

.bubble {
  max-width: min(78%, 620px);
  border-radius: 10px;
  padding: 9px 12px;
  background: #fff;
  border: 1px solid #dce3ef;
}

.row.outgoing .bubble {
  background: #dff3da;
  border-color: #bcd8b5;
}

.row.system .bubble {
  background: #eef2f7;
  border-color: #d8e0ec;
}

.bubble p {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 14px;
  line-height: 1.4;
}

.tech {
  margin-top: 8px;
  border-top: 1px dashed #d7dee9;
  padding-top: 6px;
}

.tech summary {
  cursor: pointer;
  color: #475569;
  font-size: 12px;
}

.tech-body {
  margin-top: 6px;
  display: grid;
  gap: 3px;
}

.tech-body p {
  font-size: 12px;
  color: #334155;
}

.bubble time {
  margin-top: 7px;
  color: #64748b;
  font-size: 11px;
  display: block;
  text-align: right;
}

.empty {
  color: #64748b;
  font-size: 14px;
  text-align: center;
  margin-top: 40px;
}
</style>
