<script setup lang="ts">
defineProps<{
  open: boolean
  loading: boolean
  statusText: string
  keyRef: string
  sessionRef: string
  bundleText: string
  encryptText: string
  decryptText: string
  selectedPeerLabel: string
}>()

defineEmits<{
  toggle: []
  initKeys: []
  buildSession: []
  fetchOffline: []
}>()
</script>

<template>
  <aside class="drawer" :class="{ open }">
    <button class="toggle-btn" type="button" @click="$emit('toggle')">
      {{ open ? '收起调试面板' : '展开调试面板' }}
    </button>
    <div v-if="open" class="panel">
      <h3>调试面板</h3>
      <p class="target">当前聊天对象：{{ selectedPeerLabel || '未选择' }}</p>
      <div class="actions">
        <button class="btn" :disabled="loading" type="button" @click="$emit('initKeys')">初始化密钥</button>
        <button class="btn" :disabled="loading" type="button" @click="$emit('buildSession')">
          获取 Bundle 并建会话
        </button>
        <button class="btn" :disabled="loading" type="button" @click="$emit('fetchOffline')">
          拉取离线消息
        </button>
      </div>

      <section class="section">
        <h4>状态</h4>
        <pre>{{ statusText || '暂无状态' }}</pre>
      </section>

      <section class="section">
        <h4>keyRef / sessionRef</h4>
        <pre>keyRef: {{ keyRef || '-' }}&#10;sessionRef: {{ sessionRef || '-' }}</pre>
      </section>

      <section class="section">
        <h4>PreKeyBundle</h4>
        <pre>{{ bundleText || '暂无' }}</pre>
      </section>

      <section class="section">
        <h4>最近加密结果</h4>
        <pre>{{ encryptText || '暂无' }}</pre>
      </section>

      <section class="section">
        <h4>最近解密结果</h4>
        <pre>{{ decryptText || '暂无' }}</pre>
      </section>
    </div>
  </aside>
</template>

<style scoped>
.drawer {
  position: fixed;
  top: 14px;
  right: 14px;
  width: min(340px, calc(100vw - 28px));
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.toggle-btn {
  width: auto;
  min-width: 84px;
  border: 1px solid #c8d3e1;
  background: #fff;
  border-radius: 999px;
  padding: 6px 10px;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 4px 12px rgb(15 23 42 / 8%);
}

.panel {
  margin-top: 8px;
  border: 1px solid #d8e1ee;
  border-radius: 10px;
  background: #fff;
  padding: 10px;
  width: min(340px, calc(100vw - 28px));
  max-height: calc(100vh - 70px);
  overflow: auto;
  box-shadow: 0 12px 28px rgb(15 23 42 / 12%);
}

.panel h3 {
  margin: 0;
  font-size: 15px;
}

.target {
  margin: 8px 0 10px;
  color: #475569;
  font-size: 12px;
}

.actions {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.btn {
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #fff;
  border-radius: 7px;
  padding: 7px 10px;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.section {
  margin-top: 10px;
}

.section h4 {
  margin: 0 0 6px;
  font-size: 13px;
}

pre {
  margin: 0;
  background: #f4f7fb;
  border: 1px solid #dae4f0;
  border-radius: 7px;
  padding: 8px;
  white-space: pre-wrap;
  word-break: break-all;
  font-size: 12px;
  color: #334155;
}
</style>
