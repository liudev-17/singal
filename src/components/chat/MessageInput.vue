<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  disabled: boolean
}>()

const emit = defineEmits<{
  send: [text: string]
}>()

const text = ref('')

function handleSend() {
  const value = text.value.trim()
  if (!value || props.disabled) return
  emit('send', value)
  text.value = ''
}

function handleEnter(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    handleSend()
  }
}
</script>

<template>
  <footer class="message-input">
    <textarea
      v-model="text"
      class="textarea"
      :disabled="disabled"
      rows="3"
      placeholder="输入消息，按 Enter 发送，Shift+Enter 换行"
      @keydown="handleEnter"
    />
    <button class="send-btn" :disabled="disabled || !text.trim()" type="button" @click="handleSend">
      发送
    </button>
  </footer>
</template>

<style scoped>
.message-input {
  position: sticky;
  bottom: 0;
  z-index: 3;
  border-top: 1px solid #e2e8f0;
  background: #fff;
  padding: 10px 12px;
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: end;
}

.textarea {
  width: 100%;
  border: 1px solid #cfd8e6;
  border-radius: 8px;
  padding: 10px;
  resize: none;
}

.send-btn {
  border: 1px solid #4c8f45;
  background: #4c8f45;
  color: #fff;
  border-radius: 8px;
  height: 38px;
  min-width: 76px;
  cursor: pointer;
}

.send-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
</style>
