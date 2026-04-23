<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { addContactApi, fetchContactsApi, type ContactResult } from '@/api/contact'
import { fetchConversationsApi, type ConversationResult } from '@/api/conversation'
import {
  fetchHistoryMessagesApi,
  fetchOfflineMessagesApi,
  sendMessageApi,
  type MessageResult,
} from '@/api/message'
import { getPreKeyBundleApi, initSignalKeysApi } from '@/api/signal'
import AddContactForm from '@/components/chat/AddContactForm.vue'
import ChatHeader from '@/components/chat/ChatHeader.vue'
import ContactList from '@/components/chat/ContactList.vue'
import ConversationList from '@/components/chat/ConversationList.vue'
import DebugDrawer from '@/components/chat/DebugDrawer.vue'
import MessageInput from '@/components/chat/MessageInput.vue'
import MessageList from '@/components/chat/MessageList.vue'
import UserPanel from '@/components/chat/UserPanel.vue'
import signalCryptoApi from '@/signal/crypto'
import { generateInitKeys } from '@/signal/keygen'
import { createSession, hasSession, recoverIdentity } from '@/signal/session'
import { getCurrentUser, removeCurrentUser, removeToken, type DemoUserProfile } from '@/utils/auth'

interface MessageTechnical {
  messageType: string
  messageVersion: number
  cipherText: string
  status: string
  createdAt?: string
  sessionRef?: string
  decryptError?: string
}

interface ChatMessageItem {
  localId: string
  direction: 'incoming' | 'outgoing' | 'system'
  plaintext?: string
  fallbackText: string
  createdAt: string
  sortAt: number
  technical: MessageTechnical
  raw: unknown
}

const router = useRouter()
const currentUser = ref<DemoUserProfile | null>(getCurrentUser())
const loading = ref(false)
const debugOpen = ref(false)
const statusText = ref('')
const selectedPeerId = ref<number | null>(null)
const contacts = ref<ContactResult[]>([])
const conversations = ref<ConversationResult[]>([])

const currentKeyRef = ref('')
const preKeyBundleText = ref('')
const lastEncryptText = ref('')
const lastDecryptText = ref('')
const peerDeviceMap = reactive<Record<number, number>>({})
const peerSessionRefMap = reactive<Record<number, string>>({})
const sentPlaintextMap = reactive<Record<string, string>>({})
const messageMap = reactive<Record<number, ChatMessageItem[]>>({})
const manualRebuildInFlight = ref(false)
const sequence = ref(1)
const LOG_PREFIX = '[renderer][chat]'

const currentUserId = computed(() => currentUser.value?.userId ?? 0)

const contactItems = computed(() =>
  contacts.value.map((item) => ({
    userId: item.contactUserId,
    displayName: item.contactNickname || item.contactUsername || `用户#${item.contactUserId}`,
    subtitle: item.contactUsername ? `用户名：${item.contactUsername}` : `用户ID：${item.contactUserId}`,
  })),
)

const conversationItems = computed(() =>
  conversations.value.map((item) => ({
    peerUserId: item.peerUserId,
    displayName: item.peerNickname || item.peerUsername || `用户#${item.peerUserId}`,
    lastMessage: formatMessagePreview(item.lastMessage, item.lastMessageType),
    updatedAt: formatMessageTime(item.lastMessageTime),
  })),
)

const selectedMessages = computed(() => {
  if (!selectedPeerId.value) return []
  return messageMap[selectedPeerId.value] || []
})

const selectedSessionRef = computed(() => {
  if (!selectedPeerId.value) return ''
  return peerSessionRefMap[selectedPeerId.value] || ''
})

const selectedPeerInfo = computed(() => {
  if (!selectedPeerId.value) return null
  const contact = contacts.value.find((item) => item.contactUserId === selectedPeerId.value)
  if (contact) {
    return {
      userId: contact.contactUserId,
      displayName: contact.contactNickname || contact.contactUsername || `用户#${contact.contactUserId}`,
      subtitle: contact.contactUsername ? `用户名：${contact.contactUsername}` : `用户ID：${contact.contactUserId}`,
    }
  }
  const conversation = conversations.value.find((item) => item.peerUserId === selectedPeerId.value)
  if (conversation) {
    return {
      userId: conversation.peerUserId,
      displayName: conversation.peerNickname || conversation.peerUsername || `用户#${conversation.peerUserId}`,
      subtitle: conversation.peerUsername ? `用户名：${conversation.peerUsername}` : `用户ID：${conversation.peerUserId}`,
    }
  }
  return {
    userId: selectedPeerId.value,
    displayName: `用户#${selectedPeerId.value}`,
    subtitle: `用户ID：${selectedPeerId.value}`,
  }
})

const selectedPeerLabel = computed(() => {
  if (!selectedPeerInfo.value) return ''
  return `${selectedPeerInfo.value.displayName} (${selectedPeerInfo.value.userId})`
})

function createClientMessageId(): string {
  return `client_msg_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`
}

function parseUserIdFromKeyRef(keyRef: string): number | null {
  if (!keyRef) return null
  const [userIdText] = keyRef.split(':')
  const userId = Number(userIdText)
  return Number.isNaN(userId) ? null : userId
}

function toPeerKey(peerUserId: number, peerDeviceId: number): string {
  return `${peerUserId}.${peerDeviceId}`
}

function isSessionMissingError(error: unknown): boolean {
  const message = extractErrorMessage(error)
  return message.includes('No established session') || message.includes('createSession first')
}

function isIdentityMismatchError(error: unknown): boolean {
  const message = extractErrorMessage(error)
  return isIdentityMismatchText(message)
}

function isIdentityMismatchText(message: string): boolean {
  return (
    message.includes('Identity key mismatch') ||
    message.includes('untrusted identity for address') ||
    message.includes('untrusted identity')
  )
}

function extractErrorMessage(error: unknown): string {
  const anyError = error as any
  const rawMessage = String(anyError?.message || '')
  const backendMessage = String(
    anyError?.response?.data?.message || anyError?.response?.data?.msg || anyError?.response?.data?.error || '',
  )
  const merged = [rawMessage, backendMessage].filter(Boolean).join(' | ')
  console.info(`${LOG_PREFIX} error extracted`, {
    rawMessage,
    backendMessage,
    merged,
  })
  return merged
}

function formatMessageTime(input?: string): string {
  if (!input) return '--:--'
  const date = new Date(input)
  if (Number.isNaN(date.getTime())) return '--:--'
  const hh = `${date.getHours()}`.padStart(2, '0')
  const mm = `${date.getMinutes()}`.padStart(2, '0')
  return `${hh}:${mm}`
}

function formatMessagePreview(lastMessage: string, messageType: string): string {
  if (!lastMessage) return ''
  const preview = lastMessage.length > 40 ? `${lastMessage.slice(0, 40)}...` : lastMessage
  return `[${messageType}] ${preview}`
}

function buildTechnical(message: MessageResult, extra?: Partial<MessageTechnical>): MessageTechnical {
  return {
    messageType: message.messageType,
    messageVersion: message.messageVersion,
    cipherText: message.cipherText,
    status: message.status,
    createdAt: message.createdAt,
    ...extra,
  }
}

function pushMessage(peerUserId: number, message: ChatMessageItem) {
  if (!messageMap[peerUserId]) {
    messageMap[peerUserId] = []
  }
  messageMap[peerUserId].push(message)
  console.debug(`${LOG_PREFIX} pushMessage`, {
    peerUserId,
    direction: message.direction,
    hasPlaintext: Boolean(message.plaintext),
    fallbackText: message.fallbackText,
    totalForPeer: messageMap[peerUserId].length,
  })
}

function createChatMessage(options: {
  direction: ChatMessageItem['direction']
  plaintext?: string
  fallbackText: string
  createdAt?: string
  sortAt?: number
  technical: MessageTechnical
  raw: unknown
  localIdPrefix: string
}): ChatMessageItem {
  const resolvedSortAt =
    options.sortAt ?? (options.createdAt ? new Date(options.createdAt).getTime() : Date.now())
  return {
    localId: `${options.localIdPrefix}_${Date.now()}_${sequence.value++}`,
    direction: options.direction,
    plaintext: options.plaintext,
    fallbackText: options.fallbackText,
    createdAt: formatMessageTime(options.createdAt || new Date().toISOString()),
    sortAt: Number.isNaN(resolvedSortAt) ? Date.now() : resolvedSortAt,
    technical: options.technical,
    raw: options.raw,
  }
}

function setHistoryMessages(peerUserId: number, messages: ChatMessageItem[]) {
  messageMap[peerUserId] = messages.sort((a, b) => a.sortAt - b.sortAt)
  console.debug(`${LOG_PREFIX} setHistoryMessages`, {
    peerUserId,
    count: messageMap[peerUserId].length,
  })
}

async function runAction(action: () => Promise<void>) {
  loading.value = true
  try {
    await action()
  } catch (error: any) {
    console.error(`${LOG_PREFIX} runAction failed`, {
      message: error?.message,
      backendMessage: error?.response?.data?.message,
      stack: error?.stack,
    })
    statusText.value = `请求失败：${error?.response?.data?.message || error.message}`
  } finally {
    loading.value = false
  }
}

async function loadContacts() {
  if (!currentUser.value) return
  contacts.value = await fetchContactsApi(currentUser.value.userId)
}

async function loadConversations() {
  if (!currentUser.value) return
  conversations.value = await fetchConversationsApi(currentUser.value.userId)
}

async function loadHistoryMessages(peerUserId: number) {
  if (!currentUser.value) return
  const history = await fetchHistoryMessagesApi(currentUser.value.userId, peerUserId)
  const mapped: ChatMessageItem[] = []
  const keyRefUserId = parseUserIdFromKeyRef(currentKeyRef.value)
  const canTryDecrypt = Boolean(currentKeyRef.value && keyRefUserId === currentUser.value.userId)

  for (const item of history) {
    const direction: ChatMessageItem['direction'] =
      item.senderUserId === currentUser.value.userId ? 'outgoing' : 'incoming'

    if (direction === 'outgoing') {
      const knownPlaintext = sentPlaintextMap[item.clientMessageId]
      mapped.push(
        createChatMessage({
          direction,
          plaintext: knownPlaintext,
          fallbackText: knownPlaintext ? '' : '[已发送加密消息]',
          createdAt: item.createdAt,
          sortAt: new Date(item.createdAt || '').getTime(),
          technical: buildTechnical(item, {
            sessionRef: peerSessionRefMap[peerUserId],
          }),
          raw: item,
          localIdPrefix: `h_${item.id}`,
        }),
      )
      continue
    }

    if (canTryDecrypt) {
      try {
        console.info(`${LOG_PREFIX} history signalDecrypt before`, {
          senderUserId: item.senderUserId,
          senderDeviceId: item.senderDeviceId,
          messageType: item.messageType,
          messageVersion: item.messageVersion,
        })
        const decrypted = await signalCryptoApi.signalDecrypt({
          keyRef: currentKeyRef.value,
          remoteUserId: item.senderUserId,
          remoteDeviceId: item.senderDeviceId,
          messageType: item.messageType,
          cipherText: item.cipherText,
          messageVersion: item.messageVersion,
        })
        peerSessionRefMap[item.senderUserId] = decrypted.sessionRef
        console.info(`${LOG_PREFIX} history signalDecrypt after`, {
          senderUserId: item.senderUserId,
          sessionRef: decrypted.sessionRef,
          plaintextLength: decrypted.plaintext.length,
        })
        lastDecryptText.value = JSON.stringify({ original: item, decrypted }, null, 2)
        mapped.push(
          createChatMessage({
            direction,
            plaintext: decrypted.plaintext,
            fallbackText: '',
            createdAt: item.createdAt,
            sortAt: new Date(item.createdAt || '').getTime(),
            technical: buildTechnical(item, {
              sessionRef: decrypted.sessionRef,
            }),
            raw: { original: item, decrypted },
            localIdPrefix: `h_${item.id}`,
          }),
        )
      } catch (error: any) {
        console.error(`${LOG_PREFIX} history signalDecrypt failed`, {
          senderUserId: item.senderUserId,
          messageType: item.messageType,
          messageVersion: item.messageVersion,
          error: error?.message,
        })
        mapped.push(
          createChatMessage({
            direction,
            fallbackText: '[解密失败]',
            createdAt: item.createdAt,
            sortAt: new Date(item.createdAt || '').getTime(),
            technical: buildTechnical(item, {
              decryptError: error?.message || 'unknown decrypt error',
            }),
            raw: { original: item, decryptError: error?.message || 'unknown decrypt error' },
            localIdPrefix: `h_${item.id}`,
          }),
        )
      }
    } else {
      mapped.push(
        createChatMessage({
          direction,
          fallbackText: '[解密失败]',
          createdAt: item.createdAt,
          sortAt: new Date(item.createdAt || '').getTime(),
          technical: buildTechnical(item, {
            decryptError: 'keyRef unavailable or mismatched user',
          }),
          raw: { original: item, decryptError: 'keyRef unavailable or mismatched user' },
          localIdPrefix: `h_${item.id}`,
        }),
      )
    }
    peerDeviceMap[item.senderUserId] = item.senderDeviceId
  }
  setHistoryMessages(peerUserId, mapped)
}

async function selectPeer(peerUserId: number) {
  selectedPeerId.value = peerUserId
  await runAction(async () => {
    await loadHistoryMessages(peerUserId)
  })
}

async function handleManualRebuildCurrentPeerSession() {
  if (!selectedPeerId.value || !currentKeyRef.value) {
    statusText.value = '请先选择聊天对象并初始化本地密钥'
    return
  }
  if (manualRebuildInFlight.value) {
    statusText.value = '手动重建进行中，请勿重复点击'
    return
  }
  const peerUserId = selectedPeerId.value
  const sourceFunction = 'handleManualRebuildCurrentPeerSession'
  manualRebuildInFlight.value = true

  await runAction(async () => {
    const remoteDeviceId = peerDeviceMap[peerUserId] || 1
    console.warn(`${LOG_PREFIX} manual rebuild start`, {
      sourceFunction,
      peerUserId,
      remoteDeviceId,
    })

    const bundle = await getPreKeyBundleApi(peerUserId, remoteDeviceId)
    preKeyBundleText.value = JSON.stringify(bundle, null, 2)
    peerDeviceMap[peerUserId] = bundle.deviceId

    const sessionStatus = await hasSession({
      keyRef: currentKeyRef.value,
      remoteUserId: peerUserId,
      remoteDeviceId: bundle.deviceId,
    })
    console.warn(`${LOG_PREFIX} manual rebuild session status`, {
      sourceFunction,
      peerUserId,
      remoteDeviceId: bundle.deviceId,
      hasSession: sessionStatus.hasSession,
      sessionRef: sessionStatus.sessionRef,
      trustedIdentityFingerprint: sessionStatus.trustedIdentityFingerprint,
    })

    if (!sessionStatus.trustedIdentityFingerprint) {
      throw new Error('当前联系人缺少受信任身份，请先手动建会后重试')
    }

    const recovered = await recoverIdentity({
      keyRef: currentKeyRef.value,
      remoteUserId: peerUserId,
      remoteDeviceId: bundle.deviceId,
      newIdentityKeyPublic: bundle.identityKeyPublic,
      sourceFunction,
      whyRecoverTriggered: 'manual-rebuild-security-session',
      trustedIdentityFingerprint: sessionStatus.trustedIdentityFingerprint,
      latestBundleFingerprint: null,
      mismatchDetected: true,
    })
    console.warn(`${LOG_PREFIX} manual rebuild recover done`, recovered)

    const session = await createSession({
      keyRef: currentKeyRef.value,
      remoteUserId: peerUserId,
      remoteDeviceId: bundle.deviceId,
      remoteBundle: bundle,
    })
    peerSessionRefMap[peerUserId] = session.sessionRef
    statusText.value = `已手动重建安全会话：${session.sessionRef}`
    console.info(`${LOG_PREFIX} manual rebuild success`, {
      sourceFunction,
      peerUserId,
      remoteDeviceId: bundle.deviceId,
      sessionRef: session.sessionRef,
    })
  })

  manualRebuildInFlight.value = false
}

async function handleAddContact(payload: { username: string; remark: string }) {
  if (!currentUser.value) return
  const loginUser = currentUser.value
  await runAction(async () => {
    await addContactApi({
      userId: loginUser.userId,
      contactUsername: payload.username,
      remark: payload.remark || undefined,
    })
    await loadContacts()
    statusText.value = `联系人 ${payload.username} 添加成功`
  })
}

async function ensureSessionForPeer(peerUserId: number) {
  const bundleFetchedAt = new Date().toISOString()
  console.info(`${LOG_PREFIX} ensureSessionForPeer start`, {
    peerUserId,
    keyRef: currentKeyRef.value,
    bundleFetchedAt,
  })
  if (!currentKeyRef.value) {
    throw new Error('请先在调试面板初始化密钥')
  }
  const bundle = await getPreKeyBundleApi(peerUserId, 1)
  console.info(`${LOG_PREFIX} getPreKeyBundle success`, {
    peerUserId,
    bundleUserId: bundle.userId ?? null,
    bundleDeviceId: bundle.deviceId,
    registrationId: bundle.registrationId,
    signedPreKeyId: bundle.signedPreKeyId,
    kyberPreKeyId: bundle.kyberPreKeyId ?? null,
    oneTimePreKeyId: bundle.oneTimePreKeyId,
    identityKeyRef: (bundle.identityKeyPublic || '').slice(0, 16),
    bundleFetchedAt,
  })
  preKeyBundleText.value = JSON.stringify(bundle, null, 2)
  peerDeviceMap[peerUserId] = bundle.deviceId
  const session = await createSession({
    keyRef: currentKeyRef.value,
    remoteUserId: peerUserId,
    remoteDeviceId: bundle.deviceId,
    remoteBundle: bundle,
  })
  peerSessionRefMap[peerUserId] = session.sessionRef
  const currentPeerKey = toPeerKey(peerUserId, bundle.deviceId)
  console.info(`${LOG_PREFIX} ensureSessionForPeer success`, {
    peerUserId,
    peerKey: currentPeerKey,
    keyRef: currentKeyRef.value,
    remoteAddress: session.remoteAddress,
    sessionRef: session.sessionRef,
    bundleFetchedAt,
  })
  return session
}

async function handleInitKeys() {
  if (!currentUser.value) {
    statusText.value = '当前未登录，请先登录'
    return
  }
  const loginUser = currentUser.value
  await runAction(async () => {
    const generated = await generateInitKeys({
      userId: loginUser.userId,
      deviceId: 1,
      deviceName: 'electron-desktop-device',
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 20,
    })
    const result = await initSignalKeysApi(generated.initRequest)
    currentKeyRef.value = generated.keyRef
    console.info(`${LOG_PREFIX} initSignalKeys done`, {
      keyRef: generated.keyRef,
      registrationId: generated.initRequest.registrationId,
      deviceId: generated.initRequest.deviceId,
      signedPreKeyId: generated.initRequest.signedPreKeyId,
      kyberPreKeyId: generated.initRequest.kyberPreKeyId,
      oneTimePreKeyFirstId: generated.initRequest.oneTimePreKeys[0]?.preKeyId ?? null,
      oneTimePreKeyLastId:
        generated.initRequest.oneTimePreKeys[generated.initRequest.oneTimePreKeys.length - 1]?.preKeyId ??
        null,
      oneTimePreKeyCount: generated.initRequest.oneTimePreKeys.length,
      identityKeyRef: generated.initRequest.identityKeyPublic.slice(0, 16),
    })
    statusText.value = `密钥初始化成功：${JSON.stringify(result)}`
  })
}

async function handleBuildSession() {
  if (!selectedPeerId.value) {
    statusText.value = '请先选择聊天对象'
    return
  }
  const peerUserId = selectedPeerId.value
  await runAction(async () => {
    const session = await ensureSessionForPeer(peerUserId)
    statusText.value = `会话建立成功：${session.sessionRef}`
  })
}

async function handleSendMessage(text: string) {
  console.info(`${LOG_PREFIX} handleSendMessage click`, {
    hasCurrentUser: Boolean(currentUser.value),
    selectedPeerId: selectedPeerId.value,
    textLength: text.length,
    keyRef: currentKeyRef.value,
  })
  if (!currentUser.value) {
    statusText.value = '当前未登录，请先登录'
    return
  }
  if (!selectedPeerId.value) {
    statusText.value = '请先选择聊天对象'
    return
  }
  if (!currentKeyRef.value) {
    statusText.value = '请先在调试面板初始化密钥'
    return
  }
  const loginUser = currentUser.value

  await runAction(async () => {
    const peerUserId = selectedPeerId.value!
    let remoteDeviceId = peerDeviceMap[peerUserId] || 1
    const sessionStatus = await hasSession({
      keyRef: currentKeyRef.value,
      remoteUserId: peerUserId,
      remoteDeviceId,
    })
    console.info(`${LOG_PREFIX} sendMessage sessionStatus`, {
      peerUserId,
      remoteDeviceId,
      existingSession: sessionStatus.hasSession,
      sessionRef: sessionStatus.sessionRef,
      remoteAddress: sessionStatus.remoteAddress,
    })

    if (!sessionStatus.hasSession) {
      console.warn(`${LOG_PREFIX} auto session start`, {
        peerUserId,
        remoteDeviceId,
      })
      try {
        const session = await ensureSessionForPeer(peerUserId)
        remoteDeviceId = peerDeviceMap[peerUserId] || remoteDeviceId
        console.info(`${LOG_PREFIX} auto session success`, {
          peerUserId,
          remoteDeviceId,
          sessionRef: session.sessionRef,
          remoteAddress: session.remoteAddress,
        })
      } catch (error: any) {
        console.error(`${LOG_PREFIX} auto session failed`, {
          peerUserId,
          remoteDeviceId,
          error: error?.message || String(error),
        })
        if (isIdentityMismatchError(error)) {
          throw new Error('检测到身份相关错误，请先点击“手动检查身份变化”后再决定是否恢复会话。')
        }
        throw new Error(`自动建会失败：${error?.message || String(error)}`)
      }
    }

    let encrypted: Awaited<ReturnType<typeof signalCryptoApi.signalEncrypt>>
    try {
      console.info(`${LOG_PREFIX} signalEncrypt before`, {
        peerUserId,
        remoteDeviceId,
        mode: sessionStatus.hasSession ? 'existing-session' : 'auto-created-session',
      })
      encrypted = await signalCryptoApi.signalEncrypt({
        keyRef: currentKeyRef.value,
        remoteUserId: peerUserId,
        remoteDeviceId,
        plaintext: text,
      })
    } catch (error: any) {
      if (isIdentityMismatchError(error)) {
        throw new Error('检测到身份相关错误，请先点击“手动检查身份变化”后再决定是否恢复会话。')
      }
      if (!isSessionMissingError(error)) {
        throw error
      }
      console.warn(`${LOG_PREFIX} signalEncrypt fallback: missing session`, {
        peerUserId,
        remoteDeviceId,
      })
      const session = await ensureSessionForPeer(peerUserId)
      remoteDeviceId = peerDeviceMap[peerUserId] || remoteDeviceId
      console.info(`${LOG_PREFIX} signalEncrypt fallback session created`, {
        sessionRef: session.sessionRef,
        remoteAddress: session.remoteAddress,
        remoteDeviceId,
      })
      encrypted = await signalCryptoApi.signalEncrypt({
        keyRef: currentKeyRef.value,
        remoteUserId: peerUserId,
        remoteDeviceId,
        plaintext: text,
      })
    }
    console.info(`${LOG_PREFIX} signalEncrypt after`, {
      peerUserId,
      messageType: encrypted.messageType,
      messageVersion: encrypted.messageVersion,
      sessionRef: encrypted.sessionRef,
    })
    lastEncryptText.value = JSON.stringify(encrypted, null, 2)

    const finalRemoteDeviceId = peerDeviceMap[peerUserId] || remoteDeviceId
    const payload = {
      clientMessageId: createClientMessageId(),
      senderUserId: loginUser.userId,
      receiverUserId: peerUserId,
      senderDeviceId: 1,
      receiverDeviceId: finalRemoteDeviceId,
      messageType: encrypted.messageType,
      cipherText: encrypted.cipherText,
      messageVersion: encrypted.messageVersion,
    }
    console.info(`${LOG_PREFIX} sendMessageApi before`, {
      senderUserId: payload.senderUserId,
      receiverUserId: payload.receiverUserId,
      senderDeviceId: payload.senderDeviceId,
      receiverDeviceId: payload.receiverDeviceId,
      messageType: payload.messageType,
      messageVersion: payload.messageVersion,
      cipherTextLength: payload.cipherText.length,
    })
    const saved = await sendMessageApi(payload)
    console.info(`${LOG_PREFIX} sendMessageApi after`, {
      id: saved.id,
      status: saved.status,
      createdAt: saved.createdAt,
    })
    sentPlaintextMap[saved.clientMessageId] = text
    peerSessionRefMap[peerUserId] = encrypted.sessionRef
    pushMessage(
      peerUserId,
      createChatMessage({
        direction: 'outgoing',
        plaintext: text,
        fallbackText: '[已发送加密消息]',
        createdAt: saved.createdAt,
        technical: buildTechnical(saved, { sessionRef: encrypted.sessionRef }),
        raw: { payload, encrypted, saved },
        localIdPrefix: 'm',
      }),
    )
    await loadConversations()
    statusText.value = `消息发送成功：sessionRef=${encrypted.sessionRef}`
  })
}

async function handleFetchOfflineMessages() {
  console.info(`${LOG_PREFIX} handleFetchOfflineMessages click`, {
    hasCurrentUser: Boolean(currentUser.value),
    keyRef: currentKeyRef.value,
  })
  if (!currentUser.value) {
    statusText.value = '当前未登录，请先登录'
    return
  }
  const loginUser = currentUser.value

  await runAction(async () => {
    const list = await fetchOfflineMessagesApi(loginUser.userId)
    console.info(`${LOG_PREFIX} fetchOfflineMessagesApi after`, {
      receiverUserId: loginUser.userId,
      count: list.length,
    })
    if (!list.length) {
      statusText.value = '暂无离线消息'
      return
    }

    const keyRefUserId = parseUserIdFromKeyRef(currentKeyRef.value)
    const canDecrypt = Boolean(currentKeyRef.value && keyRefUserId === loginUser.userId)
    let decryptedCount = 0

    for (const item of list) {
      peerDeviceMap[item.senderUserId] = item.senderDeviceId
      if (canDecrypt) {
        try {
          console.info(`${LOG_PREFIX} signalDecrypt before`, {
            senderUserId: item.senderUserId,
            senderDeviceId: item.senderDeviceId,
            messageType: item.messageType,
            messageVersion: item.messageVersion,
          })
          const decrypted = await signalCryptoApi.signalDecrypt({
            keyRef: currentKeyRef.value,
            remoteUserId: item.senderUserId,
            remoteDeviceId: item.senderDeviceId,
            messageType: item.messageType,
            cipherText: item.cipherText,
            messageVersion: item.messageVersion,
          })
          console.info(`${LOG_PREFIX} signalDecrypt after`, {
            senderUserId: item.senderUserId,
            sessionRef: decrypted.sessionRef,
            plaintextLength: decrypted.plaintext.length,
          })
          peerSessionRefMap[item.senderUserId] = decrypted.sessionRef
          lastDecryptText.value = JSON.stringify({ original: item, decrypted }, null, 2)
          pushMessage(
            item.senderUserId,
            createChatMessage({
              direction: 'incoming',
              plaintext: decrypted.plaintext,
              fallbackText: '',
              createdAt: item.createdAt,
              technical: buildTechnical(item, { sessionRef: decrypted.sessionRef }),
              raw: { original: item, decrypted },
              localIdPrefix: 'off',
            }),
          )
          decryptedCount += 1
          continue
        } catch (error: any) {
          console.error(`${LOG_PREFIX} signalDecrypt failed`, {
            senderUserId: item.senderUserId,
            messageType: item.messageType,
            messageVersion: item.messageVersion,
            error: error?.message,
          })
          pushMessage(
            item.senderUserId,
            createChatMessage({
              direction: 'incoming',
              fallbackText: '[解密失败]',
              createdAt: item.createdAt,
              technical: buildTechnical(item, {
                decryptError: error?.message || 'unknown decrypt error',
              }),
              raw: { original: item, decryptError: error?.message || 'unknown decrypt error' },
              localIdPrefix: 'off',
            }),
          )
          continue
        }
      }
      pushMessage(
        item.senderUserId,
        createChatMessage({
          direction: 'incoming',
          fallbackText: '[解密失败]',
          createdAt: item.createdAt,
          technical: buildTechnical(item, { decryptError: 'keyRef unavailable or mismatched user' }),
          raw: { original: item, decryptError: 'keyRef unavailable or mismatched user' },
          localIdPrefix: 'off',
        }),
      )
    }
    await loadConversations()
    statusText.value = canDecrypt
      ? `离线消息拉取完成：${list.length} 条，成功解密 ${decryptedCount} 条`
      : `离线消息拉取完成：${list.length} 条，当前仅显示解密失败占位`
  })
}

function handleLogout() {
  removeToken()
  removeCurrentUser()
  router.replace('/login')
}

onMounted(async () => {
  if (!currentUser.value) {
    removeToken()
    router.replace('/login')
    return
  }

  await runAction(async () => {
    await Promise.all([loadContacts(), loadConversations()])
  })

  const firstConversation = conversationItems.value[0]
  if (firstConversation) {
    await selectPeer(firstConversation.peerUserId)
    return
  }
  const firstContact = contactItems.value[0]
  if (firstContact) {
    selectedPeerId.value = firstContact.userId
    await runAction(async () => {
      await loadHistoryMessages(firstContact.userId)
    })
  }
})
</script>

<template>
  <section v-if="currentUser" class="chat-page">
    <aside class="left-column">
      <div class="left-slot">
        <UserPanel :user="currentUser" @logout="handleLogout" />
      </div>
      <div class="left-slot">
        <AddContactForm :loading="loading" @submit="handleAddContact" />
      </div>
      <div class="left-slot">
        <ContactList :contacts="contactItems" :selected-peer-id="selectedPeerId" @select="selectPeer" />
      </div>
      <div class="left-slot">
        <ConversationList
          :conversations="conversationItems"
          :selected-peer-id="selectedPeerId"
          @select="selectPeer"
        />
      </div>
    </aside>

    <section class="right-column">
      <ChatHeader :peer="selectedPeerInfo" :session-ref="selectedSessionRef" />
      <section v-if="selectedPeerId" class="identity-check-bar">
        <button
          class="identity-check-btn"
          :disabled="loading || manualIdentityCheckInFlight"
          type="button"
          @click="handleManualIdentityCheck"
        >
          手动检查身份变化
        </button>
      </section>
      <section v-if="identityRecoveryForSelected" class="identity-alert">
        <p>
          对方密钥已更新，旧安全会话已失效。请接受新身份并重建会话后再发送消息。
        </p>
        <button class="identity-recover-btn" :disabled="loading" type="button" @click="handleAcceptNewIdentityAndRebuild">
          接受新身份并重建会话
        </button>
      </section>
      <MessageList :messages="selectedMessages" :has-peer="Boolean(selectedPeerId)" />
      <MessageInput :disabled="loading || !selectedPeerId" @send="handleSendMessage" />
    </section>

    <DebugDrawer
      :open="debugOpen"
      :loading="loading"
      :status-text="statusText"
      :key-ref="currentKeyRef"
      :session-ref="selectedSessionRef"
      :bundle-text="preKeyBundleText"
      :encrypt-text="lastEncryptText"
      :decrypt-text="lastDecryptText"
      :selected-peer-label="selectedPeerLabel"
      @toggle="debugOpen = !debugOpen"
      @init-keys="handleInitKeys"
      @build-session="handleBuildSession"
      @fetch-offline="handleFetchOfflineMessages"
    />
  </section>

  <section v-else class="card">
    <p class="tip">正在跳转登录页...</p>
  </section>
</template>

<style scoped>
.chat-page {
  display: grid;
  grid-template-columns: minmax(260px, 300px) minmax(0, 1fr);
  gap: 12px;
  height: calc(100vh - 140px);
  min-height: 560px;
  align-items: stretch;
  overflow: hidden;
}

.left-column {
  min-width: 0;
  display: grid;
  grid-template-rows: auto auto 1fr 1fr;
  gap: 8px;
  min-height: 0;
  padding: 0 2px;
}

.left-slot {
  width: 100%;
  max-width: 292px;
  min-width: 0;
  margin: 0 auto;
}

.right-column {
  position: relative;
  min-width: 0;
  border: 1px solid #d8e1ee;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.identity-alert {
  border-bottom: 1px solid #f0d7b3;
  background: #fff7ed;
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.identity-alert p {
  margin: 0;
  color: #8a4b00;
  font-size: 13px;
}

.identity-recover-btn {
  border: 1px solid #c56a00;
  background: #c56a00;
  color: #fff;
  border-radius: 8px;
  padding: 6px 10px;
  cursor: pointer;
  flex-shrink: 0;
}

.identity-recover-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.identity-check-bar {
  border-bottom: 1px solid #e5eaf3;
  background: #f8fafc;
  padding: 8px 14px;
  display: flex;
  justify-content: flex-end;
}

.identity-check-btn {
  border: 1px solid #1f5fbf;
  background: #1f5fbf;
  color: #fff;
  border-radius: 8px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 12px;
}

.identity-check-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 980px) {
  .chat-page {
    grid-template-columns: 1fr;
    height: auto;
    min-height: calc(100vh - 120px);
    overflow: visible;
  }

  .left-column {
    grid-template-rows: auto auto auto auto;
  }
}
</style>


