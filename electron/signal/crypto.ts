import * as libsignal from '@signalapp/libsignal-client'
import type {
  LocalPrivateKeyMaterial,
  SignalDecryptInput,
  SignalDecryptResult,
  SignalEncryptInput,
  SignalEncryptResult,
} from '../../shared/signal/types.js'
import { getLocalIdentityContext, getStoredPrivateKeys } from './keygen.js'
import { getSignalStateFilePath } from './persistence.js'
import {
  getOrCreateSignalStoreContext,
  getSessionContextForEncryption,
  getSessionHandshakeState,
  markSessionInbound,
  markSessionOutboundType,
  upsertSessionState,
} from './session.js'
import { createHash } from 'node:crypto'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

type MessageKind = 'PREKEY' | 'WHISPER' | 'AUTO'

interface ReceiverPreKeyContext {
  materialGenerationTag: string
  material: LocalPrivateKeyMaterial
  preKeyStore: InMemoryPreKeyStore
  signedPreKeyStore: InMemorySignedPreKeyStore
  kyberPreKeyStore: InMemoryKyberPreKeyStore
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

function fromBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'))
}

function shortFingerprint(input: Uint8Array): string {
  return createHash('sha256').update(Buffer.from(input)).digest('hex').slice(0, 16)
}

function assertPositiveInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`)
  }
}

function mapMessageType(type: number): string {
  if (type === libsignal.CiphertextMessageType.PreKey) return 'PREKEY'
  if (type === libsignal.CiphertextMessageType.Whisper) return 'WHISPER'
  if (type === libsignal.CiphertextMessageType.SenderKey) return 'SENDER_KEY'
  if (type === libsignal.CiphertextMessageType.Plaintext) return 'PLAINTEXT'
  return `TYPE_${type}`
}

function resolveMessageVersion(type: number, serialized: Uint8Array): number {
  try {
    if (type === libsignal.CiphertextMessageType.PreKey) {
      return libsignal.PreKeySignalMessage.deserialize(serialized).version()
    }
    if (type === libsignal.CiphertextMessageType.Whisper) {
      return libsignal.SignalMessage.deserialize(serialized).messageVersion()
    }
  } catch {
    // Fallback for backend storage
  }
  return 1
}

function normalizeMessageType(value: string): MessageKind {
  const normalized = value.trim().toUpperCase()
  if (normalized === 'PREKEY' || normalized === 'PRE_KEY' || normalized === '3') {
    return 'PREKEY'
  }
  if (
    normalized === 'WHISPER' ||
    normalized === 'SIGNAL' ||
    normalized === 'CIPHERTEXT' ||
    normalized === '2'
  ) {
    return 'WHISPER'
  }
  return 'AUTO'
}

class InMemoryPreKeyStore extends libsignal.PreKeyStore {
  private readonly map = new Map<number, libsignal.PreKeyRecord>()

  constructor(material: LocalPrivateKeyMaterial) {
    super()
    for (const item of material.oneTimePreKeyPrivateList) {
      const privateKey = libsignal.PrivateKey.deserialize(fromBase64(item.privateKey))
      const publicKey = privateKey.getPublicKey()
      const record = libsignal.PreKeyRecord.new(item.preKeyId, publicKey, privateKey)
      this.map.set(item.preKeyId, record)
    }
  }

  async savePreKey(id: number, record: libsignal.PreKeyRecord): Promise<void> {
    this.map.set(id, record)
  }

  async getPreKey(id: number): Promise<libsignal.PreKeyRecord> {
    const record = this.map.get(id)
    if (!record) {
      throw new Error(`PreKeyRecord not found for id: ${id}`)
    }
    return record
  }

  async removePreKey(id: number): Promise<void> {
    this.map.delete(id)
  }

  hasPreKey(id: number): boolean {
    return this.map.has(id)
  }

  ids(): number[] {
    return Array.from(this.map.keys()).sort((a, b) => a - b)
  }
}

class InMemorySignedPreKeyStore extends libsignal.SignedPreKeyStore {
  private readonly map = new Map<number, libsignal.SignedPreKeyRecord>()

  constructor(material: LocalPrivateKeyMaterial) {
    super()
    const record = libsignal.SignedPreKeyRecord.deserialize(fromBase64(material.signedPreKeyRecord))
    this.map.set(record.id(), record)
  }

  async saveSignedPreKey(id: number, record: libsignal.SignedPreKeyRecord): Promise<void> {
    this.map.set(id, record)
  }

  async getSignedPreKey(id: number): Promise<libsignal.SignedPreKeyRecord> {
    const record = this.map.get(id)
    if (!record) {
      throw new Error(`SignedPreKeyRecord not found for id: ${id}`)
    }
    return record
  }

  hasSignedPreKey(id: number): boolean {
    return this.map.has(id)
  }

  ids(): number[] {
    return Array.from(this.map.keys()).sort((a, b) => a - b)
  }
}

class InMemoryKyberPreKeyStore extends libsignal.KyberPreKeyStore {
  private readonly map = new Map<number, libsignal.KyberPreKeyRecord>()

  constructor(material: LocalPrivateKeyMaterial) {
    super()
    const record = libsignal.KyberPreKeyRecord.deserialize(fromBase64(material.kyberPreKeyRecord))
    this.map.set(record.id(), record)
  }

  async saveKyberPreKey(kyberPreKeyId: number, record: libsignal.KyberPreKeyRecord): Promise<void> {
    this.map.set(kyberPreKeyId, record)
  }

  async getKyberPreKey(kyberPreKeyId: number): Promise<libsignal.KyberPreKeyRecord> {
    const record = this.map.get(kyberPreKeyId)
    if (!record) {
      throw new Error(`KyberPreKeyRecord not found for id: ${kyberPreKeyId}`)
    }
    return record
  }

  async markKyberPreKeyUsed(
    kyberPreKeyId: number,
    signedPreKeyId: number,
    baseKey: libsignal.PublicKey,
  ): Promise<void> {
    void signedPreKeyId
    void baseKey
    // Keep record in memory for demo stability; only mark as observed.
    if (!this.map.has(kyberPreKeyId)) {
      throw new Error(`KyberPreKeyRecord not found for id: ${kyberPreKeyId}`)
    }
  }

  hasKyberPreKey(id: number): boolean {
    return this.map.has(id)
  }

  ids(): number[] {
    return Array.from(this.map.keys()).sort((a, b) => a - b)
  }
}

function buildReceiverPreKeyContextFresh(keyRef: string): ReceiverPreKeyContext {
  const localIdentity = getLocalIdentityContext(keyRef)
  if (!localIdentity) {
    throw new Error(`Local identity context not found for keyRef: ${keyRef}`)
  }

  const material = getStoredPrivateKeys(keyRef)
  if (!material) {
    throw new Error(`Local private key material not found for keyRef: ${keyRef}`)
  }

  console.info('[electron][signal][crypto] load receiver prekey stores', {
    keyRef,
    generationTag: localIdentity.generationTag,
    registrationId: localIdentity.registrationId,
    deviceId: localIdentity.deviceId,
    signedPreKeyId: material.signedPreKeyId,
    kyberPreKeyId: material.kyberPreKeyId,
    oneTimePreKeyCount: material.oneTimePreKeyPrivateList.length,
    identityFingerprint: localIdentity.identityFingerprint,
    stateFilePath: localIdentity.stateFilePath,
  })

  const context: ReceiverPreKeyContext = {
    materialGenerationTag: localIdentity.generationTag,
    material,
    preKeyStore: new InMemoryPreKeyStore(material),
    signedPreKeyStore: new InMemorySignedPreKeyStore(material),
    kyberPreKeyStore: new InMemoryKyberPreKeyStore(material),
  }
  return context
}

export function __resetCryptoCacheForTest(): void {
  // no-op: receiver prekey stores are rebuilt from persistence for each decrypt
}

/**
 * Real message encryption in Electron main process.
 *
 * APIs used:
 * - libsignal.signalEncrypt(...)
 * - libsignal.CiphertextMessage.serialize()
 * - libsignal.CiphertextMessage.type()
 * - libsignal.PreKeySignalMessage.deserialize(...).version()
 * - libsignal.SignalMessage.deserialize(...).messageVersion()
 */
export async function signalEncrypt(input: SignalEncryptInput): Promise<SignalEncryptResult> {
  console.info('[electron][signal][crypto] signalEncrypt start', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
    plaintextLength: input.plaintext?.length ?? 0,
  })
  if (!input.keyRef) {
    throw new Error('keyRef is required')
  }
  assertPositiveInt(input.remoteUserId, 'remoteUserId')

  const remoteDeviceId = input.remoteDeviceId ?? 1
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')

  if (typeof input.plaintext !== 'string') {
    throw new Error('plaintext must be a string')
  }

  try {
    const sessionContext = getSessionContextForEncryption(input.keyRef, input.remoteUserId, remoteDeviceId)
    const localIdentity = getLocalIdentityContext(input.keyRef)
    const existingSession = await sessionContext.sessionStore.getSession(sessionContext.remoteAddress)
    const handshake = getSessionHandshakeState(input.keyRef, input.remoteUserId, remoteDeviceId)
    console.info('[electron][signal][crypto] signalEncrypt context', {
      keyRef: input.keyRef,
      sessionRef: sessionContext.sessionRef,
      remoteAddress: sessionContext.remoteAddressText,
      existingSession: Boolean(existingSession),
      inboundEstablished: handshake.inboundEstablished,
      inboundEstablishedAt: handshake.inboundEstablishedAt,
      lastOutboundType: handshake.lastOutboundType,
      handshakeLookupAddress: sessionContext.remoteAddressText,
      localRegistrationId: localIdentity?.registrationId ?? null,
      localDeviceId: localIdentity?.deviceId ?? null,
      localSignedPreKeyId: localIdentity?.signedPreKeyId ?? null,
      localKyberPreKeyId: localIdentity?.kyberPreKeyId ?? null,
      localIdentityFingerprint: localIdentity?.identityFingerprint ?? null,
      localGenerationTag: localIdentity?.generationTag ?? null,
      stateFilePath: localIdentity?.stateFilePath ?? getSignalStateFilePath(),
    })

    const ciphertext = await libsignal.signalEncrypt(
      textEncoder.encode(input.plaintext),
      sessionContext.remoteAddress,
      sessionContext.sessionStore,
      sessionContext.identityStore,
    )

    const serialized = ciphertext.serialize()
    const type = ciphertext.type()

    const result = {
      cipherText: toBase64(serialized),
      messageType: mapMessageType(type),
      messageVersion: resolveMessageVersion(type, serialized),
      sessionRef: sessionContext.sessionRef,
      encryptedAt: new Date().toISOString(),
    }
    markSessionOutboundType(input.keyRef, input.remoteUserId, remoteDeviceId, result.messageType)
    const outboundPhase =
      result.messageType === 'PREKEY' && !handshake.inboundEstablished
        ? 'prekey-unacknowledged'
        : result.messageType === 'PREKEY'
          ? 'unexpected-prekey-after-inbound'
          : 'whisper-established'
    console.info('[electron][signal][crypto] signalEncrypt success', {
      messageType: result.messageType,
      messageVersion: result.messageVersion,
      sessionRef: result.sessionRef,
      remoteAddress: sessionContext.remoteAddressText,
      existingSession: Boolean(existingSession),
      outboundPhase,
      cipherTextLength: result.cipherText.length,
    })
    return result
  } catch (error: any) {
    console.error('[electron][signal][crypto] signalEncrypt failed', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId,
      error: error?.message || String(error),
    })
    throw error
  }
}

/**
 * Real message decryption in Electron main process.
 *
 * APIs used:
 * - libsignal.PreKeySignalMessage.deserialize(...)
 * - libsignal.SignalMessage.deserialize(...)
 * - libsignal.signalDecryptPreKey(...)
 * - libsignal.signalDecrypt(...)
 */
export async function signalDecrypt(input: SignalDecryptInput): Promise<SignalDecryptResult> {
  console.info('[electron][signal][crypto] signalDecrypt start', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
    messageType: input.messageType,
    messageVersion: input.messageVersion,
    cipherTextLength: input.cipherText.length,
  })
  if (!input.keyRef) {
    throw new Error('keyRef is required')
  }
  assertPositiveInt(input.remoteUserId, 'remoteUserId')

  const remoteDeviceId = input.remoteDeviceId ?? 1
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')

  if (!input.cipherText) {
    throw new Error('cipherText is required')
  }
  if (!input.messageType) {
    throw new Error('messageType is required')
  }

  try {
    const sessionContext = getOrCreateSignalStoreContext(input.keyRef)
    const receiverPreKeyContext = buildReceiverPreKeyContextFresh(input.keyRef)
    const localIdentity = getLocalIdentityContext(input.keyRef)
    const remoteAddress = libsignal.ProtocolAddress.new(String(input.remoteUserId), remoteDeviceId)
    const existingSession = await sessionContext.sessionStore.getSession(remoteAddress)
    const trustedIdentity = await sessionContext.identityStore.getIdentity(remoteAddress)
    const trustedIdentityFingerprint = trustedIdentity
      ? shortFingerprint(trustedIdentity.getPublicKeyBytes())
      : null
    const trustedIdentityExists = Boolean(trustedIdentity)
    console.info('[electron][signal][crypto] signalDecrypt trust snapshot', {
      keyRef: input.keyRef,
      remoteAddress: remoteAddress.toString(),
      trustedIdentityExists,
      trustedIdentityFingerprint,
      existingSession: Boolean(existingSession),
      stateFilePath: localIdentity?.stateFilePath ?? getSignalStateFilePath(),
    })
    if (existingSession && !trustedIdentityExists) {
      throw new Error(`trusted identity missing after recovery for ${remoteAddress.toString()}`)
    }
    const messageBytes = fromBase64(input.cipherText)
    const kind = normalizeMessageType(input.messageType)

    let plaintextBytes: Uint8Array

    if (kind === 'PREKEY') {
      const preKeyMessage = libsignal.PreKeySignalMessage.deserialize(messageBytes)
      const messagePreKeyId = preKeyMessage.preKeyId()
      const messageSignedPreKeyId = preKeyMessage.signedPreKeyId()
      const hasMessagePreKey =
        typeof messagePreKeyId === 'number' ? receiverPreKeyContext.preKeyStore.hasPreKey(messagePreKeyId) : false
      const hasMessageSignedPreKey = receiverPreKeyContext.signedPreKeyStore.hasSignedPreKey(messageSignedPreKeyId)
      const hasMessageKyberPreKey = receiverPreKeyContext.kyberPreKeyStore.hasKyberPreKey(
        receiverPreKeyContext.material.kyberPreKeyId,
      )
      console.info('[electron][signal][crypto] signalDecrypt PREKEY details', {
        keyRef: input.keyRef,
        remoteAddress: remoteAddress.toString(),
        existingSession: Boolean(existingSession),
        localRegistrationId: localIdentity?.registrationId ?? null,
        localDeviceId: localIdentity?.deviceId ?? null,
        localSignedPreKeyId: localIdentity?.signedPreKeyId ?? null,
        localKyberPreKeyId: localIdentity?.kyberPreKeyId ?? null,
        localIdentityFingerprint: localIdentity?.identityFingerprint ?? null,
        localGenerationTag: localIdentity?.generationTag ?? null,
        messagePreKeyId,
        messageSignedPreKeyId,
        messageKyberPreKeyId: receiverPreKeyContext.material.kyberPreKeyId,
        localHasMessagePreKey: hasMessagePreKey,
        localHasMessageSignedPreKey: hasMessageSignedPreKey,
        localHasMessageKyberPreKey: hasMessageKyberPreKey,
        localAvailablePreKeyIdsSample: receiverPreKeyContext.preKeyStore.ids().slice(0, 10),
        localAvailableSignedPreKeyIds: receiverPreKeyContext.signedPreKeyStore.ids(),
        localAvailableKyberPreKeyIds: receiverPreKeyContext.kyberPreKeyStore.ids(),
        senderRegistrationId: preKeyMessage.registrationId(),
        stateFilePath: localIdentity?.stateFilePath ?? getSignalStateFilePath(),
      })
      if (!hasMessagePreKey || !hasMessageSignedPreKey || !hasMessageKyberPreKey) {
        throw new Error(
          [
            'Local PREKEY material mismatch before decrypt',
            `remoteAddress=${remoteAddress.toString()}`,
            `messagePreKeyId=${String(messagePreKeyId)}`,
            `messageSignedPreKeyId=${String(messageSignedPreKeyId)}`,
            `localHasMessagePreKey=${hasMessagePreKey}`,
            `localHasMessageSignedPreKey=${hasMessageSignedPreKey}`,
            `localHasMessageKyberPreKey=${hasMessageKyberPreKey}`,
            `stateFilePath=${localIdentity?.stateFilePath ?? getSignalStateFilePath()}`,
          ].join('; '),
        )
      }
      plaintextBytes = await libsignal.signalDecryptPreKey(
        preKeyMessage,
        remoteAddress,
        sessionContext.sessionStore,
        sessionContext.identityStore,
        receiverPreKeyContext.preKeyStore,
        receiverPreKeyContext.signedPreKeyStore,
        receiverPreKeyContext.kyberPreKeyStore,
      )
    } else if (kind === 'WHISPER') {
      const signalMessage = libsignal.SignalMessage.deserialize(messageBytes)
      plaintextBytes = await libsignal.signalDecrypt(
        signalMessage,
        remoteAddress,
        sessionContext.sessionStore,
        sessionContext.identityStore,
      )
    } else {
      try {
        const preKeyMessage = libsignal.PreKeySignalMessage.deserialize(messageBytes)
        plaintextBytes = await libsignal.signalDecryptPreKey(
          preKeyMessage,
          remoteAddress,
          sessionContext.sessionStore,
          sessionContext.identityStore,
          receiverPreKeyContext.preKeyStore,
          receiverPreKeyContext.signedPreKeyStore,
          receiverPreKeyContext.kyberPreKeyStore,
        )
      } catch {
        const signalMessage = libsignal.SignalMessage.deserialize(messageBytes)
        plaintextBytes = await libsignal.signalDecrypt(
          signalMessage,
          remoteAddress,
          sessionContext.sessionStore,
          sessionContext.identityStore,
        )
      }
    }

    const sessionState = upsertSessionState(input.keyRef, input.remoteUserId, remoteDeviceId)
    const inboundState = markSessionInbound(input.keyRef, input.remoteUserId, remoteDeviceId)

    const result = {
      plaintext: textDecoder.decode(plaintextBytes),
      decryptedAt: new Date().toISOString(),
      messageType: input.messageType,
      sessionRef: sessionState.sessionRef,
    }
    console.info('[electron][signal][crypto] signalDecrypt success', {
      sessionRef: result.sessionRef,
      remoteAddress: remoteAddress.toString(),
      inboundEstablishedAt: inboundState.inboundEstablishedAt ?? null,
      lastOutboundType: inboundState.lastOutboundType ?? null,
      plaintextLength: result.plaintext.length,
    })
    return result
  } catch (error: any) {
    console.error('[electron][signal][crypto] signalDecrypt failed', {
      keyRef: input.keyRef,
      remoteUserId: input.remoteUserId,
      remoteDeviceId,
      messageType: input.messageType,
      error: error?.message || String(error),
    })
    throw error
  }
}
