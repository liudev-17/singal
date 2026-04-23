import { createHash, randomInt } from 'node:crypto'
import * as libsignal from '@signalapp/libsignal-client'
import type {
  GenerateInitKeysInput,
  GenerateInitKeysMainResult,
  GenerateInitKeysRendererResult,
  InitKeysOneTimePreKeyItem,
  LocalPrivateKeyMaterial,
} from '../../shared/signal/types.js'
import {
  getSignalStateFilePath,
  loadPersistedKeyMaterials,
  resetPersistedLocalSignalContext,
  savePersistedKeyMaterials,
} from './persistence.js'

interface StoredKeyMaterial extends LocalPrivateKeyMaterial {
  userId: number
  deviceId: number
  registrationId: number
  identityPublicKey: string
  generationTag: string
  savedAt: string
}

function deriveIdentityPublicFromPrivate(identityPrivateKeyBase64: string): string {
  const privateKey = libsignal.PrivateKey.deserialize(fromBase64(identityPrivateKeyBase64))
  return toBase64(privateKey.getPublicKey().serialize())
}

function normalizeStoredMaterial(raw: StoredKeyMaterial | (LocalPrivateKeyMaterial & {
  userId?: number
  deviceId?: number
  registrationId?: number
  identityPublicKey?: string
  generationTag?: string
  savedAt?: string
}) | null): StoredKeyMaterial | null {
  if (!raw) return null
  if (!raw.identityPrivateKey || !raw.signedPreKeyRecord || !raw.kyberPreKeyRecord) {
    return null
  }

  const userId = Number(raw.userId ?? 0)
  const deviceId = Number(raw.deviceId ?? 0)
  const registrationId = Number(raw.registrationId ?? 0)
  const signedPreKeyId = Number(raw.signedPreKeyId ?? 0)
  const kyberPreKeyId = Number(raw.kyberPreKeyId ?? 0)
  if (!Number.isInteger(userId) || userId <= 0) return null
  if (!Number.isInteger(deviceId) || deviceId <= 0) return null
  if (!Number.isInteger(registrationId) || registrationId <= 0) return null
  if (!Number.isInteger(signedPreKeyId) || signedPreKeyId <= 0) return null
  if (!Number.isInteger(kyberPreKeyId) || kyberPreKeyId <= 0) return null

  const identityPublicKey = raw.identityPublicKey || deriveIdentityPublicFromPrivate(raw.identityPrivateKey)
  const generationTag =
    raw.generationTag || `${registrationId}:${shortFingerprint(fromBase64(identityPublicKey))}`

  return {
    userId,
    deviceId,
    registrationId,
    signedPreKeyId,
    kyberPreKeyId,
    identityPrivateKey: raw.identityPrivateKey,
    signedPreKeyPrivate: raw.signedPreKeyPrivate,
    signedPreKeyRecord: raw.signedPreKeyRecord,
    kyberPreKeySecret: raw.kyberPreKeySecret,
    kyberPreKeyRecord: raw.kyberPreKeyRecord,
    oneTimePreKeyPrivateList: raw.oneTimePreKeyPrivateList ?? [],
    identityPublicKey,
    generationTag,
    savedAt: raw.savedAt || new Date().toISOString(),
  }
}

const persistedMaterials = loadPersistedKeyMaterials<StoredKeyMaterial>()
const keyMaterialStore = new Map<string, StoredKeyMaterial>()
for (const [keyRef, raw] of Object.entries(persistedMaterials)) {
  const normalized = normalizeStoredMaterial(raw)
  if (normalized) {
    keyMaterialStore.set(keyRef, normalized)
  }
}
console.info('[electron][signal][keygen] persistence file', getSignalStateFilePath())

function persistKeyMaterialStore(): void {
  savePersistedKeyMaterials<StoredKeyMaterial>(Object.fromEntries(keyMaterialStore.entries()))
}

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

function fromBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'))
}

function shortFingerprint(input: Uint8Array | string): string {
  const source = typeof input === 'string' ? Buffer.from(input, 'utf8') : Buffer.from(input)
  return createHash('sha256').update(source).digest('hex').slice(0, 16)
}

function generateRegistrationId(): number {
  return randomInt(1, 16381)
}

function buildKeyRef(userId: number, deviceId: number): string {
  return `${userId}:${deviceId}`
}

function assertPositiveInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`)
  }
}

function loadKeyMaterialFromPersistence(keyRef: string): StoredKeyMaterial | null {
  const loaded = loadPersistedKeyMaterials<StoredKeyMaterial>()
  const material = normalizeStoredMaterial(loaded[keyRef])
  if (!material) return null
  keyMaterialStore.set(keyRef, material)
  return material
}

function getLatestStoredMaterial(keyRef: string): StoredKeyMaterial | null {
  const cached = keyMaterialStore.get(keyRef)
  const persisted = loadKeyMaterialFromPersistence(keyRef)
  if (persisted && cached) {
    if (persisted.generationTag !== cached.generationTag || persisted.savedAt !== cached.savedAt) {
      keyMaterialStore.set(keyRef, persisted)
      return persisted
    }
    return cached
  }
  if (persisted) return persisted
  if (cached) return cached
  return null
}

export function getStoredPrivateKeys(keyRef: string): LocalPrivateKeyMaterial | null {
  const found = getLatestStoredMaterial(keyRef)
  if (!found) return null
  return {
    signedPreKeyId: found.signedPreKeyId,
    kyberPreKeyId: found.kyberPreKeyId,
    identityPrivateKey: found.identityPrivateKey,
    signedPreKeyPrivate: found.signedPreKeyPrivate,
    signedPreKeyRecord: found.signedPreKeyRecord,
    kyberPreKeySecret: found.kyberPreKeySecret,
    kyberPreKeyRecord: found.kyberPreKeyRecord,
    oneTimePreKeyPrivateList: found.oneTimePreKeyPrivateList,
  }
}

export function __resetKeyMaterialCacheForTest(): void {
  keyMaterialStore.clear()
  const loaded = loadPersistedKeyMaterials<StoredKeyMaterial>()
  for (const [keyRef, raw] of Object.entries(loaded)) {
    const material = normalizeStoredMaterial(raw)
    if (material) {
      keyMaterialStore.set(keyRef, material)
    }
  }
}

export interface LocalIdentityContext {
  keyRef: string
  userId: number
  deviceId: number
  registrationId: number
  signedPreKeyId: number
  kyberPreKeyId: number
  oneTimePreKeyCount: number
  identityPrivateKey: string
  identityPublicKey: string
  identityFingerprint: string
  generationTag: string
  stateFilePath: string
  savedAt: string
}

export function getLocalIdentityContext(keyRef: string): LocalIdentityContext | null {
  const found = getLatestStoredMaterial(keyRef)
  if (!found) return null
  return {
    keyRef,
    userId: found.userId,
    deviceId: found.deviceId,
    registrationId: found.registrationId,
    signedPreKeyId: found.signedPreKeyId,
    kyberPreKeyId: found.kyberPreKeyId,
    oneTimePreKeyCount: found.oneTimePreKeyPrivateList.length,
    identityPrivateKey: found.identityPrivateKey,
    identityPublicKey: found.identityPublicKey,
    identityFingerprint: shortFingerprint(fromBase64(found.identityPublicKey)),
    generationTag: found.generationTag,
    stateFilePath: getSignalStateFilePath(),
    savedAt: found.savedAt,
  }
}

/**
 * Real key generation in Electron main process using @signalapp/libsignal-client.
 *
 * APIs used:
 * - libsignal.IdentityKeyPair.generate()
 * - libsignal.PrivateKey.generate()
 * - libsignal.SignedPreKeyRecord.new(...)
 * - libsignal.PreKeyRecord.new(...)
 * - .serialize() / .id() / .publicKey() / .privateKey() / .signature()
 */
export async function generateInitKeys(
  input: GenerateInitKeysInput,
): Promise<GenerateInitKeysRendererResult> {
  console.info('[electron][signal][keygen] generateInitKeys start', {
    userId: input.userId,
    deviceId: input.deviceId ?? 1,
    signedPreKeyId: input.signedPreKeyId ?? 1,
    oneTimePreKeyStartId: input.oneTimePreKeyStartId ?? 1,
    oneTimePreKeyCount: input.oneTimePreKeyCount ?? 20,
  })
  assertPositiveInt(input.userId, 'userId')

  const deviceId = input.deviceId ?? 1
  const signedPreKeyId = input.signedPreKeyId ?? 1
  const oneTimePreKeyStartId = input.oneTimePreKeyStartId ?? 1
  const oneTimePreKeyCount = input.oneTimePreKeyCount ?? 20

  assertPositiveInt(deviceId, 'deviceId')
  assertPositiveInt(signedPreKeyId, 'signedPreKeyId')
  assertPositiveInt(oneTimePreKeyStartId, 'oneTimePreKeyStartId')
  assertPositiveInt(oneTimePreKeyCount, 'oneTimePreKeyCount')

  const identityKeyPair = libsignal.IdentityKeyPair.generate()
  const registrationId = generateRegistrationId()

  const signedPreKeyPrivate = libsignal.PrivateKey.generate()
  const signedPreKeyPublic = signedPreKeyPrivate.getPublicKey()
  const signedPreKeySignature = identityKeyPair.privateKey.sign(signedPreKeyPublic.serialize())
  const signedPreKeyRecord = libsignal.SignedPreKeyRecord.new(
    signedPreKeyId,
    Date.now(),
    signedPreKeyPublic,
    signedPreKeyPrivate,
    signedPreKeySignature,
  )

  const kyberPreKeyId = 1
  const kyberKeyPair = libsignal.KEMKeyPair.generate()
  const kyberPreKeySignature = identityKeyPair.privateKey.sign(kyberKeyPair.getPublicKey().serialize())
  const kyberPreKeyRecord = libsignal.KyberPreKeyRecord.new(
    kyberPreKeyId,
    Date.now(),
    kyberKeyPair,
    kyberPreKeySignature,
  )

  const oneTimePreKeys: InitKeysOneTimePreKeyItem[] = []
  const oneTimePreKeyPrivateList: LocalPrivateKeyMaterial['oneTimePreKeyPrivateList'] = []

  for (let i = 0; i < oneTimePreKeyCount; i += 1) {
    const preKeyId = oneTimePreKeyStartId + i
    const oneTimePreKeyPrivate = libsignal.PrivateKey.generate()
    const oneTimePreKeyPublic = oneTimePreKeyPrivate.getPublicKey()
    const oneTimePreKeyRecord = libsignal.PreKeyRecord.new(
      preKeyId,
      oneTimePreKeyPublic,
      oneTimePreKeyPrivate,
    )

    oneTimePreKeys.push({
      preKeyId,
      publicKey: toBase64(oneTimePreKeyRecord.publicKey().serialize()),
    })

    oneTimePreKeyPrivateList.push({
      preKeyId,
      privateKey: toBase64(oneTimePreKeyRecord.privateKey().serialize()),
    })
  }

  const generated: GenerateInitKeysMainResult = {
    initRequest: {
      userId: input.userId,
      deviceId,
      deviceName: input.deviceName,
      registrationId,
      identityKeyPublic: toBase64(identityKeyPair.publicKey.serialize()),
      signedPreKeyId: signedPreKeyRecord.id(),
      signedPreKeyPublic: toBase64(signedPreKeyRecord.publicKey().serialize()),
      signedPreKeySignature: toBase64(signedPreKeyRecord.signature()),
      kyberPreKeyId: kyberPreKeyRecord.id(),
      kyberPreKeyPublic: toBase64(kyberPreKeyRecord.publicKey().serialize()),
      kyberPreKeySignature: toBase64(kyberPreKeyRecord.signature()),
      oneTimePreKeys,
    },
    localPrivateKeys: {
      signedPreKeyId: signedPreKeyRecord.id(),
      kyberPreKeyId: kyberPreKeyRecord.id(),
      identityPrivateKey: toBase64(identityKeyPair.privateKey.serialize()),
      signedPreKeyPrivate: toBase64(signedPreKeyRecord.privateKey().serialize()),
      signedPreKeyRecord: toBase64(signedPreKeyRecord.serialize()),
      kyberPreKeySecret: toBase64(kyberPreKeyRecord.secretKey().serialize()),
      kyberPreKeyRecord: toBase64(kyberPreKeyRecord.serialize()),
      oneTimePreKeyPrivateList,
    },
  }

  const keyRef = buildKeyRef(input.userId, deviceId)
  const savedAt = new Date().toISOString()
  const identityPublicKey = generated.initRequest.identityKeyPublic
  const generationTag = `${registrationId}:${shortFingerprint(fromBase64(identityPublicKey))}`
  const existing = keyMaterialStore.get(keyRef) ?? loadKeyMaterialFromPersistence(keyRef)

  if (existing) {
    console.warn('[electron][signal][keygen] key material rotation detected; reset local signal context', {
      keyRef,
      previousGenerationTag: existing.generationTag,
      nextGenerationTag: generationTag,
      stateFilePath: getSignalStateFilePath(),
    })
    resetPersistedLocalSignalContext(keyRef)
  }

  keyMaterialStore.set(keyRef, {
    userId: input.userId,
    deviceId,
    registrationId,
    identityPublicKey,
    generationTag,
    ...generated.localPrivateKeys,
    savedAt,
  })
  persistKeyMaterialStore()
  console.info('[electron][signal][keygen] generateInitKeys success', {
    keyRef,
    generationTag,
    registrationId,
    signedPreKeyId: generated.initRequest.signedPreKeyId,
    kyberPreKeyId: generated.initRequest.kyberPreKeyId,
    oneTimePreKeyFirstId: generated.initRequest.oneTimePreKeys[0]?.preKeyId ?? null,
    oneTimePreKeyCount,
    identityFingerprint: shortFingerprint(fromBase64(identityPublicKey)),
    stateFilePath: getSignalStateFilePath(),
    savedAt,
  })

  return {
    initRequest: generated.initRequest,
    keyRef,
    savedAt,
  }
}
