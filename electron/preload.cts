import { contextBridge, ipcRenderer } from 'electron'
import type {
  CreateSessionInput,
  CreateSessionResult,
  GenerateInitKeysInput,
  GenerateInitKeysRendererResult,
  RecoverPeerIdentityInput,
  RecoverPeerIdentityResult,
  SessionStatusInput,
  SessionStatusResult,
  SignalEncryptInput,
  SignalEncryptResult,
  SignalDecryptInput,
  SignalDecryptResult,
} from '../shared/signal/types.js'

const signalApi = {
  ping(): Promise<string> {
    console.debug('[electron][preload] invoke signal:ping')
    return ipcRenderer.invoke('signal:ping')
  },
  generateInitKeys(input: GenerateInitKeysInput): Promise<GenerateInitKeysRendererResult> {
    console.debug('[electron][preload] invoke signal:generateInitKeys', {
      userId: input.userId,
      deviceId: input.deviceId ?? 1,
    })
    return ipcRenderer.invoke('signal:generateInitKeys', input)
  },
  createSession(input: CreateSessionInput): Promise<CreateSessionResult> {
    console.debug('[electron][preload] invoke signal:createSession', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId: input.remoteDeviceId ?? input.remoteBundle.deviceId,
    })
    return ipcRenderer.invoke('signal:createSession', input)
  },
  hasSession(input: SessionStatusInput): Promise<SessionStatusResult> {
    console.debug('[electron][preload] invoke signal:hasSession', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId: input.remoteDeviceId ?? 1,
    })
    return ipcRenderer.invoke('signal:hasSession', input)
  },
  recoverIdentity(input: RecoverPeerIdentityInput): Promise<RecoverPeerIdentityResult> {
    console.warn('[electron][preload] invoke signal:recoverIdentity', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId: input.remoteDeviceId ?? 1,
    })
    return ipcRenderer.invoke('signal:recoverIdentity', input)
  },
  signalEncrypt(input: SignalEncryptInput): Promise<SignalEncryptResult> {
    console.debug('[electron][preload] invoke signal:encrypt', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId: input.remoteDeviceId ?? 1,
      plaintextLength: input.plaintext?.length ?? 0,
    })
    return ipcRenderer.invoke('signal:encrypt', input)
  },
  signalDecrypt(input: SignalDecryptInput): Promise<SignalDecryptResult> {
    console.debug('[electron][preload] invoke signal:decrypt', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId: input.remoteDeviceId ?? 1,
      messageType: input.messageType,
      cipherTextLength: input.cipherText.length,
    })
    return ipcRenderer.invoke('signal:decrypt', input)
  },
}

contextBridge.exposeInMainWorld('signalApi', signalApi)
console.log('[electron][preload] signalApi exposed:', Object.keys(signalApi))
