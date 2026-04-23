import { ipcMain } from 'electron'
import { signalDecrypt, signalEncrypt } from '../signal/crypto.js'
import { generateInitKeys } from '../signal/keygen.js'
import { createSession, getSessionStatus, recoverPeerIdentity } from '../signal/session.js'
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
} from '../../shared/signal/types.js'

const SIGNAL_PING_CHANNEL = 'signal:ping'
const SIGNAL_GENERATE_INIT_KEYS_CHANNEL = 'signal:generateInitKeys'
const SIGNAL_CREATE_SESSION_CHANNEL = 'signal:createSession'
const SIGNAL_HAS_SESSION_CHANNEL = 'signal:hasSession'
const SIGNAL_RECOVER_IDENTITY_CHANNEL = 'signal:recoverIdentity'
const SIGNAL_ENCRYPT_CHANNEL = 'signal:encrypt'
const SIGNAL_DECRYPT_CHANNEL = 'signal:decrypt'

let ipcRegistered = false

export function registerSignalIpc(): void {
  if (ipcRegistered) return
  ipcRegistered = true

  ipcMain.handle(SIGNAL_PING_CHANNEL, async () => {
    return 'pong-from-electron'
  })

  ipcMain.handle(
    SIGNAL_GENERATE_INIT_KEYS_CHANNEL,
    async (_event, payload: GenerateInitKeysInput): Promise<GenerateInitKeysRendererResult> => {
      console.info('[electron][ipc] signal:generateInitKeys', {
        userId: payload.userId,
        deviceId: payload.deviceId ?? 1,
      })
      return generateInitKeys(payload)
    },
  )

  ipcMain.handle(
    SIGNAL_CREATE_SESSION_CHANNEL,
    async (_event, payload: CreateSessionInput): Promise<CreateSessionResult> => {
      console.info('[electron][ipc] signal:createSession', {
        keyRef: payload.keyRef,
        remoteUserId: payload.remoteUserId,
        remoteDeviceId: payload.remoteDeviceId ?? payload.remoteBundle.deviceId,
      })
      return createSession(payload)
    },
  )

  ipcMain.handle(
    SIGNAL_HAS_SESSION_CHANNEL,
    async (_event, payload: SessionStatusInput): Promise<SessionStatusResult> => {
      console.info('[electron][ipc] signal:hasSession', {
        keyRef: payload.keyRef,
        remoteUserId: payload.remoteUserId,
        remoteDeviceId: payload.remoteDeviceId ?? 1,
      })
      return getSessionStatus(payload)
    },
  )

  ipcMain.handle(
    SIGNAL_RECOVER_IDENTITY_CHANNEL,
    async (_event, payload: RecoverPeerIdentityInput): Promise<RecoverPeerIdentityResult> => {
      console.warn('[electron][ipc] signal:recoverIdentity', {
        keyRef: payload.keyRef,
        remoteUserId: payload.remoteUserId,
        remoteDeviceId: payload.remoteDeviceId ?? 1,
      })
      return recoverPeerIdentity(payload)
    },
  )

  ipcMain.handle(
    SIGNAL_ENCRYPT_CHANNEL,
    async (_event, payload: SignalEncryptInput): Promise<SignalEncryptResult> => {
      console.info('[electron][ipc] signal:encrypt', {
        keyRef: payload.keyRef,
        remoteUserId: payload.remoteUserId,
        remoteDeviceId: payload.remoteDeviceId ?? 1,
        plaintextLength: payload.plaintext?.length ?? 0,
      })
      return signalEncrypt(payload)
    },
  )

  ipcMain.handle(
    SIGNAL_DECRYPT_CHANNEL,
    async (_event, payload: SignalDecryptInput): Promise<SignalDecryptResult> => {
      console.info('[electron][ipc] signal:decrypt', {
        keyRef: payload.keyRef,
        remoteUserId: payload.remoteUserId,
        remoteDeviceId: payload.remoteDeviceId ?? 1,
        messageType: payload.messageType,
        cipherTextLength: payload.cipherText.length,
      })
      return signalDecrypt(payload)
    },
  )
}
