<script setup lang="ts">
import { reactive } from 'vue'

const props = defineProps<{
  loading: boolean
}>()

const emit = defineEmits<{
  submit: [payload: { username: string; remark: string }]
}>()

const form = reactive({
  username: '',
  remark: '',
})

function handleSubmit() {
  const username = form.username.trim()
  if (!username || props.loading) return
  emit('submit', {
    username,
    remark: form.remark.trim(),
  })
  form.username = ''
  form.remark = ''
}
</script>

<template>
  <section class="panel">
    <h3 class="title">添加联系人</h3>
    <input
      v-model.trim="form.username"
      class="input"
      :disabled="loading"
      placeholder="联系人用户名"
      @keydown.enter.prevent="handleSubmit"
    />
    <input
      v-model.trim="form.remark"
      class="input"
      :disabled="loading"
      placeholder="备注（可选）"
      @keydown.enter.prevent="handleSubmit"
    />
    <button class="btn" :disabled="loading || !form.username.trim()" type="button" @click="handleSubmit">
      添加
    </button>
  </section>
</template>

<style scoped>
.panel {
  border: 1px solid #d9e0ec;
  border-radius: 10px;
  background: #fff;
  padding: 10px;
  display: grid;
  gap: 8px;
}

.title {
  margin: 0;
  font-size: 14px;
}

.input {
  width: 100%;
  border: 1px solid #cfd8e6;
  border-radius: 8px;
  padding: 8px 9px;
}

.btn {
  border: 1px solid #2c7a30;
  background: #2c7a30;
  color: #fff;
  border-radius: 8px;
  padding: 7px 10px;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
</style>
