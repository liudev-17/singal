import * as libsignal from '@signalapp/libsignal-client'
import { createHash } from 'node:crypto'
import type {
  CreateSessionInput,
  CreateSessionResult,
  RecoverPeerIdentityInput,
  RecoverPeerIdentityResult,
  RemotePreKeyBundleDTO,
  SessionStatusInput,
  SessionStatusResult,
} from '../../shared/signal/types.js'
import { getLocalIdentityContext } from './keygen.js'
import {
  getSignalStateFilePath,
  loadPersistedSessions,
  loadPersistedTrustedIdentities,
  savePersistedSessions,
  savePersistedTrustedIdentities,
  type PersistedSessionEntry,
} from './persistence.js'

function toBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64')
}

function shortFingerprint(input: Uint8Array): string {
  return createHash('sha256').update(Buffer.from(input)).digest('hex').slice(0, 16)
}

function fromBase64(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64'))
}

function assertPositiveInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${fieldName} must be a positive integer`)
  }
}

class InMemorySessionStore extends libsignal.SessionStore {
  private readonly map = new Map<string, libsignal.SessionRecord>()
  private readonly onChange: (() => void) | null

  constructor(initialRecords: Record<string, string>, onChange: (() => void) | null) {
    super()
    this.onChange = onChange
    for (const [address, serialized] of Object.entries(initialRecords)) {
      try {
        const record = libsignal.SessionRecord.deserialize(fromBase64(serialized))
        this.map.set(address, record)
      } catch {
        // Ignore malformed persisted session records.
      }
    }
  }

  async saveSession(name: libsignal.ProtocolAddress, record: libsignal.SessionRecord): Promise<void> {
    this.map.set(name.toString(), record)
    this.onChange?.()
  }

  async getSession(name: libsignal.ProtocolAddress): Promise<libsignal.SessionRecord | null> {
    return this.map.get(name.toString()) ?? null
  }

  async getExistingSessions(addresses: libsignal.ProtocolAddress[]): Promise<libsignal.SessionRecord[]> {
    const sessions: libsignal.SessionRecord[] = []
    for (const address of addresses) {
      const session = this.map.get(address.toString())
      if (session) sessions.push(session)
    }
    return sessions
  }

  snapshotSerialized(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [address, record] of this.map.entries()) {
      out[address] = toBase64(record.serialize())
    }
    return out
  }

  deleteSession(name: libsignal.ProtocolAddress): boolean {
    return this.map.delete(name.toString())
  }
}

class InMemoryIdentityStore extends libsignal.IdentityKeyStore {
  private readonly map = new Map<string, libsignal.PublicKey>()
  private readonly localIdentityPrivateKey: libsignal.PrivateKey
  private readonly localRegistrationId: number
  private readonly onChange: (() => void) | null

  constructor(
    localIdentityPrivateKey: libsignal.PrivateKey,
    localRegistrationId: number,
    initialTrustedIdentities: Record<string, string>,
    onChange: (() => void) | null,
  ) {
    super()
    this.localIdentityPrivateKey = localIdentityPrivateKey
    this.localRegistrationId = localRegistrationId
    this.onChange = onChange

    for (const [address, keyBase64] of Object.entries(initialTrustedIdentities)) {
      try {
        this.map.set(address, libsignal.PublicKey.deserialize(fromBase64(keyBase64)))
      } catch {
        // Ignore malformed persisted identities.
      }
    }
  }

  async getIdentityKey(): Promise<libsignal.PrivateKey> {
    return this.localIdentityPrivateKey
  }

  async getLocalRegistrationId(): Promise<number> {
    return this.localRegistrationId
  }

  async saveIdentity(
    name: libsignal.ProtocolAddress,
    key: libsignal.PublicKey,
  ): Promise<libsignal.IdentityChange> {
    const cacheKey = name.toString()
    const existing = this.map.get(cacheKey)
    if (!existing) {
      this.map.set(cacheKey, key)
      this.onChange?.()
      return libsignal.IdentityChange.NewOrUnchanged
    }

    if (existing.compare(key) === 0) {
      return libsignal.IdentityChange.NewOrUnchanged
    }

    // Keep the original trusted key and report replacement.
    return libsignal.IdentityChange.ReplacedExisting
  }

  async isTrustedIdentity(
    name: libsignal.ProtocolAddress,
    key: libsignal.PublicKey,
    _direction: libsignal.Direction,
  ): Promise<boolean> {
    const existing = this.map.get(name.toString())
    if (!existing) {
      // TOFU: first seen key is accepted.
      return true
    }
    return existing.compare(key) === 0
  }

  async getIdentity(name: libsignal.ProtocolAddress): Promise<libsignal.PublicKey | null> {
    return this.map.get(name.toString()) ?? null
  }

  snapshotSerialized(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [address, key] of this.map.entries()) {
      out[address] = toBase64(key.serialize())
    }
    return out
  }

  deleteIdentity(name: libsignal.ProtocolAddress): boolean {
    return this.map.delete(name.toString())
  }

  async forceReplaceIdentity(name: libsignal.ProtocolAddress, key: libsignal.PublicKey): Promise<void> {
    this.map.set(name.toString(), key)
    this.onChange?.()
  }
}

interface SessionState {
  keyRef: string
  remoteAddress: string
  createdAt: string
  sessionRef: string
  inboundEstablishedAt?: string
  lastOutboundType?: string
}

interface LocalSessionContext {
  keyRef: string
  materialGenerationTag: string
  sessionStore: InMemorySessionStore
  identityStore: InMemoryIdentityStore
  sessions: Map<string, SessionState>
}

const contextStore = new Map<string, LocalSessionContext>()

export interface LocalSignalStoreContext {
  sessionStore: libsignal.SessionStore
  identityStore: libsignal.IdentityKeyStore
}

function buildRemoteAddress(remoteUserId: number, remoteDeviceId: number): libsignal.ProtocolAddress {
  return libsignal.ProtocolAddress.new(String(remoteUserId), remoteDeviceId)
}

function persistLocalContext(localContext: LocalSessionContext): void {
  const keyRef = localContext.keyRef
  const sessionsSerialized = localContext.sessionStore.snapshotSerialized()
  const persistedSessions: Record<string, PersistedSessionEntry> = {}

  for (const [remoteAddress, sessionRecord] of Object.entries(sessionsSerialized)) {
    const existing = localContext.sessions.get(remoteAddress)
    const createdAt = existing?.createdAt ?? new Date().toISOString()
    const sessionRef = existing?.sessionRef ?? `${keyRef}->${remoteAddress}`

    if (!existing) {
      localContext.sessions.set(remoteAddress, {
        keyRef,
        remoteAddress,
        createdAt,
        sessionRef,
      })
    }

    persistedSessions[remoteAddress] = {
      sessionRef,
      createdAt,
      sessionRecord,
      inboundEstablishedAt: existing?.inboundEstablishedAt,
      lastOutboundType: existing?.lastOutboundType,
    }
  }

  savePersistedSessions(keyRef, persistedSessions)
  savePersistedTrustedIdentities(keyRef, localContext.identityStore.snapshotSerialized())
  console.debug('[electron][signal][session] persisted local context', {
    keyRef,
    sessionCount: Object.keys(persistedSessions).length,
    trustedIdentityCount: Object.keys(localContext.identityStore.snapshotSerialized()).length,
  })
}

function getIdentityFingerprint(key: libsignal.PublicKey | null): string | null {
  if (!key) return null
  return shortFingerprint(key.getPublicKeyBytes())
}

function getOrCreateLocalContext(keyRef: string): LocalSessionContext {
  const local = getLocalIdentityContext(keyRef)
  if (!local) {
    throw new Error(`Local key material not found for keyRef: ${keyRef}`)
  }
  const existing = contextStore.get(keyRef)
  if (existing) {
    if (existing.materialGenerationTag === local.generationTag) {
      return existing
    }
    console.warn('[electron][signal][session] key material generation changed; rebuilding session context', {
      keyRef,
      previousGenerationTag: existing.materialGenerationTag,
      nextGenerationTag: local.generationTag,
      stateFilePath: local.stateFilePath,
    })
    contextStore.delete(keyRef)
  }

  const persistedSessions = loadPersistedSessions(keyRef)
  const persistedTrustedIdentities = loadPersistedTrustedIdentities(keyRef)
  console.info('[electron][signal][session] load local context', {
    keyRef,
    registrationId: local.registrationId,
    signedPreKeyId: local.signedPreKeyId,
    kyberPreKeyId: local.kyberPreKeyId,
    identityFingerprint: local.identityFingerprint,
    generationTag: local.generationTag,
    stateFilePath: local.stateFilePath,
    persistedSessionCount: Object.keys(persistedSessions).length,
    persistedTrustedIdentityCount: Object.keys(persistedTrustedIdentities).length,
  })

  const initialSessionRecords: Record<string, string> = {}
  const initialSessionStates = new Map<string, SessionState>()
  for (const [remoteAddress, entry] of Object.entries(persistedSessions)) {
    if (!entry?.sessionRecord) {
      continue
    }
    initialSessionRecords[remoteAddress] = entry.sessionRecord
    initialSessionStates.set(remoteAddress, {
      keyRef,
      remoteAddress,
      createdAt: entry.createdAt,
      sessionRef: entry.sessionRef,
      inboundEstablishedAt: entry.inboundEstablishedAt,
      lastOutboundType: entry.lastOutboundType,
    })
  }

  const identityPrivate = libsignal.PrivateKey.deserialize(fromBase64(local.identityPrivateKey))

  let contextRef: LocalSessionContext | null = null
  const onStoreChange = () => {
    if (contextRef) {
      persistLocalContext(contextRef)
    }
  }

  const identityStore = new InMemoryIdentityStore(
    identityPrivate,
    local.registrationId,
    persistedTrustedIdentities,
    onStoreChange,
  )
  const sessionStore = new InMemorySessionStore(initialSessionRecords, onStoreChange)

  const context: LocalSessionContext = {
    keyRef,
    materialGenerationTag: local.generationTag,
    identityStore,
    sessionStore,
    sessions: initialSessionStates,
  }
  contextRef = context
  contextStore.set(keyRef, context)
  return context
}

export function __resetSessionCacheForTest(): void {
  contextStore.clear()
}

export function getOrCreateSignalStoreContext(keyRef: string): LocalSignalStoreContext {
  const localContext = getOrCreateLocalContext(keyRef)
  return {
    sessionStore: localContext.sessionStore,
    identityStore: localContext.identityStore,
  }
}

export function upsertSessionState(
  keyRef: string,
  remoteUserId: number,
  remoteDeviceId: number,
): SessionState {
  const localContext = getOrCreateLocalContext(keyRef)
  const remoteAddressText = buildRemoteAddress(remoteUserId, remoteDeviceId).toString()

  const existing = localContext.sessions.get(remoteAddressText)
  if (existing) {
    return existing
  }

  const createdAt = new Date().toISOString()
  const sessionRef = `${keyRef}->${remoteAddressText}`
  const created: SessionState = {
    keyRef,
    remoteAddress: remoteAddressText,
    createdAt,
    sessionRef,
    inboundEstablishedAt: undefined,
    lastOutboundType: undefined,
  }

  localContext.sessions.set(remoteAddressText, created)
  persistLocalContext(localContext)
  return created
}

export function markSessionInbound(
  keyRef: string,
  remoteUserId: number,
  remoteDeviceId: number,
): SessionState {
  const localContext = getOrCreateLocalContext(keyRef)
  const remoteAddressText = buildRemoteAddress(remoteUserId, remoteDeviceId).toString()
  const state = upsertSessionState(keyRef, remoteUserId, remoteDeviceId)
  if (!state.inboundEstablishedAt) {
    state.inboundEstablishedAt = new Date().toISOString()
  }
  localContext.sessions.set(remoteAddressText, state)
  persistLocalContext(localContext)
  const persisted = loadPersistedSessions(keyRef)[remoteAddressText]
  if (!persisted?.inboundEstablishedAt) {
    throw new Error(
      `markSessionInbound persistence failed for ${remoteAddressText}: inboundEstablishedAt missing after persist`,
    )
  }
  console.info('[electron][signal][session] markSessionInbound', {
    keyRef,
    remoteAddress: remoteAddressText,
    inboundEstablishedAt: state.inboundEstablishedAt,
    persistedInboundEstablishedAt: persisted.inboundEstablishedAt,
    sessionRef: state.sessionRef,
  })
  return state
}

export function markSessionOutboundType(
  keyRef: string,
  remoteUserId: number,
  remoteDeviceId: number,
  messageType: string,
): SessionState {
  const localContext = getOrCreateLocalContext(keyRef)
  const remoteAddressText = buildRemoteAddress(remoteUserId, remoteDeviceId).toString()
  const state = upsertSessionState(keyRef, remoteUserId, remoteDeviceId)
  state.lastOutboundType = messageType
  localContext.sessions.set(remoteAddressText, state)
  persistLocalContext(localContext)
  const persisted = loadPersistedSessions(keyRef)[remoteAddressText]
  console.info('[electron][signal][session] markSessionOutboundType', {
    keyRef,
    remoteAddress: remoteAddressText,
    lastOutboundType: state.lastOutboundType,
    persistedLastOutboundType: persisted?.lastOutboundType ?? null,
    sessionRef: state.sessionRef,
  })
  return state
}

export function getSessionHandshakeState(
  keyRef: string,
  remoteUserId: number,
  remoteDeviceId: number,
): { inboundEstablished: boolean; inboundEstablishedAt: string | null; lastOutboundType: string | null } {
  const localContext = getOrCreateLocalContext(keyRef)
  const remoteAddress = buildRemoteAddress(remoteUserId, remoteDeviceId).toString()
  const state = localContext.sessions.get(remoteAddress)
  const persisted = loadPersistedSessions(keyRef)[remoteAddress]
  const inboundEstablishedAt = state?.inboundEstablishedAt ?? persisted?.inboundEstablishedAt ?? null
  const lastOutboundType = state?.lastOutboundType ?? persisted?.lastOutboundType ?? null
  if ((!state?.inboundEstablishedAt && persisted?.inboundEstablishedAt) || (!state?.lastOutboundType && persisted?.lastOutboundType)) {
    const hydratedInbound = inboundEstablishedAt ?? undefined
    const hydratedOutbound = lastOutboundType ?? undefined
    const hydrated: SessionState = state
      ? { ...state, inboundEstablishedAt: hydratedInbound, lastOutboundType: hydratedOutbound }
      : {
          keyRef,
          remoteAddress,
          createdAt: persisted?.createdAt ?? new Date().toISOString(),
          sessionRef: persisted?.sessionRef ?? `${keyRef}->${remoteAddress}`,
          inboundEstablishedAt: hydratedInbound,
          lastOutboundType: hydratedOutbound,
        }
    localContext.sessions.set(remoteAddress, hydrated)
  }
  return {
    inboundEstablished: Boolean(inboundEstablishedAt),
    inboundEstablishedAt,
    lastOutboundType,
  }
}

function ensureKyberFields(bundle: RemotePreKeyBundleDTO): {
  kyberPreKeyId: number
  kyberPreKeyPublic: string
  kyberPreKeySignature: string
} {
  if (
    bundle.kyberPreKeyId == null ||
    !bundle.kyberPreKeyPublic ||
    !bundle.kyberPreKeySignature
  ) {
    throw new Error(
      'remoteBundle is missing kyberPreKeyId/kyberPreKeyPublic/kyberPreKeySignature; current libsignal-client processPreKeyBundle requires these fields.',
    )
  }

  return {
    kyberPreKeyId: bundle.kyberPreKeyId,
    kyberPreKeyPublic: bundle.kyberPreKeyPublic,
    kyberPreKeySignature: bundle.kyberPreKeySignature,
  }
}

export interface SessionEncryptionContext {
  sessionStore: libsignal.SessionStore
  identityStore: libsignal.IdentityKeyStore
  remoteAddress: libsignal.ProtocolAddress
  remoteAddressText: string
  sessionRef: string
}

export async function getSessionStatus(input: SessionStatusInput): Promise<SessionStatusResult> {
  if (!input.keyRef) {
    throw new Error('keyRef is required')
  }
  assertPositiveInt(input.remoteUserId, 'remoteUserId')
  const remoteDeviceId = input.remoteDeviceId ?? 1
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')

  const localContext = getOrCreateLocalContext(input.keyRef)
  const remoteAddress = buildRemoteAddress(input.remoteUserId, remoteDeviceId)
  const remoteAddressText = remoteAddress.toString()
  const sessionState = localContext.sessions.get(remoteAddressText)
  const sessionRecord = await localContext.sessionStore.getSession(remoteAddress)
  const trustedIdentity = await localContext.identityStore.getIdentity(remoteAddress)
  const trustedIdentityFingerprint = getIdentityFingerprint(trustedIdentity)
  const hasSession = Boolean(sessionState && sessionRecord)

  console.info('[electron][signal][session] getSessionStatus', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId,
    remoteAddress: remoteAddressText,
    hasSession,
    hasSessionState: Boolean(sessionState),
    hasSessionRecord: Boolean(sessionRecord),
    sessionRef: sessionState?.sessionRef ?? null,
    trustedIdentityFingerprint,
  })

  return {
    hasSession,
    sessionRef: sessionState?.sessionRef ?? null,
    remoteAddress: remoteAddressText,
    trustedIdentityFingerprint,
  }
}

export async function recoverPeerIdentity(
  input: RecoverPeerIdentityInput,
): Promise<RecoverPeerIdentityResult> {
  if (!input.keyRef) {
    throw new Error('keyRef is required')
  }
  assertPositiveInt(input.remoteUserId, 'remoteUserId')
  const remoteDeviceId = input.remoteDeviceId ?? 1
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')
  if (!input.newIdentityKeyPublic) {
    throw new Error('newIdentityKeyPublic is required')
  }

  const localContext = getOrCreateLocalContext(input.keyRef)
  const remoteAddress = buildRemoteAddress(input.remoteUserId, remoteDeviceId)
  const oldIdentity = await localContext.identityStore.getIdentity(remoteAddress)
  const oldIdentityFingerprint = getIdentityFingerprint(oldIdentity)
  const newIdentity = libsignal.PublicKey.deserialize(fromBase64(input.newIdentityKeyPublic))
  const newIdentityFingerprint = shortFingerprint(newIdentity.getPublicKeyBytes())

  const mismatchDetectedByStore = oldIdentity ? oldIdentity.compare(newIdentity) !== 0 : false
  const mismatchDetectedByInput = Boolean(input.mismatchDetected)
  const sourceFunction = input.sourceFunction ?? 'unknown'
  const whyRecoverTriggered = input.whyRecoverTriggered ?? 'unspecified'

  console.warn('[electron][signal][session] recoverPeerIdentity gate', {
    keyRef: input.keyRef,
    remoteAddress: remoteAddress.toString(),
    sourceFunction,
    whyRecoverTriggered,
    trustedIdentityFingerprint: oldIdentityFingerprint,
    latestBundleFingerprint: newIdentityFingerprint,
    mismatchDetected: mismatchDetectedByStore,
    mismatchDetectedByInput,
    stateFilePath: getSignalStateFilePath(),
  })

  if (!oldIdentity) {
    throw new Error(
      `Recover blocked for ${remoteAddress.toString()}: trusted identity is missing; mismatch not confirmed.`,
    )
  }

  if (!mismatchDetectedByStore) {
    throw new Error(
      `Recover blocked for ${remoteAddress.toString()}: latest bundle fingerprint equals trustedIdentityFingerprint; refusing to clear session.`,
    )
  }

  const removedIdentity = localContext.identityStore.deleteIdentity(remoteAddress)
  const removedSessionFromStore = localContext.sessionStore.deleteSession(remoteAddress)
  const removedSessionState = localContext.sessions.delete(remoteAddress.toString())

  await localContext.identityStore.forceReplaceIdentity(remoteAddress, newIdentity)
  const persistedIdentity = await localContext.identityStore.getIdentity(remoteAddress)
  if (!persistedIdentity || persistedIdentity.compare(newIdentity) !== 0) {
    throw new Error(`Failed to replace trusted identity for ${remoteAddress.toString()}`)
  }

  persistLocalContext(localContext)
  const persistedIdentityMap = loadPersistedTrustedIdentities(input.keyRef)
  const persistedIdentityBase64 = persistedIdentityMap[remoteAddress.toString()]
  const persistedIdentityFromDisk = persistedIdentityBase64
    ? libsignal.PublicKey.deserialize(fromBase64(persistedIdentityBase64))
    : null
  const persistedFingerprintFromDisk = getIdentityFingerprint(persistedIdentityFromDisk)
  if (!persistedIdentityFromDisk || persistedIdentityFromDisk.compare(newIdentity) !== 0) {
    throw new Error(
      `trusted identity missing after recovery for ${remoteAddress.toString()} (persisted fingerprint=${persistedFingerprintFromDisk})`,
    )
  }

  const trustedIdentityReplaced = mismatchDetectedByStore && removedIdentity

  console.warn('[electron][signal][session] recoverPeerIdentity', {
    keyRef: input.keyRef,
    remoteAddress: remoteAddress.toString(),
    sourceFunction,
    whyRecoverTriggered,
    oldIdentityFingerprint,
    newIdentityFingerprint,
    persistedFingerprintFromDisk,
    trustedIdentityExistsAfterRecover: Boolean(persistedIdentityFromDisk),
    sessionCleared: removedSessionFromStore || removedSessionState,
    removedIdentity,
    trustedIdentityReplaced,
    stateFilePath: getSignalStateFilePath(),
  })

  return {
    remoteAddress: remoteAddress.toString(),
    oldIdentityFingerprint,
    newIdentityFingerprint,
    sessionCleared: removedSessionFromStore || removedSessionState,
    trustedIdentityReplaced,
    recoveredAt: new Date().toISOString(),
  }
}

export function getSessionContextForEncryption(
  keyRef: string,
  remoteUserId: number,
  remoteDeviceId: number,
): SessionEncryptionContext {
  if (!keyRef) {
    throw new Error('keyRef is required')
  }

  assertPositiveInt(remoteUserId, 'remoteUserId')
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')

  const localContext = getOrCreateLocalContext(keyRef)
  const remoteAddress = buildRemoteAddress(remoteUserId, remoteDeviceId)
  const remoteAddressText = remoteAddress.toString()
  const sessionState = localContext.sessions.get(remoteAddressText)

  if (!sessionState) {
    throw new Error(
      `No established session for ${remoteAddressText} under keyRef ${keyRef}. Please call createSession first.`,
    )
  }

  return {
    sessionStore: localContext.sessionStore,
    identityStore: localContext.identityStore,
    remoteAddress,
    remoteAddressText,
    sessionRef: sessionState.sessionRef,
  }
}

/**
 * Real session establishment in Electron main process.
 *
 * APIs used:
 * - libsignal.ProtocolAddress.new(...)
 * - libsignal.PublicKey.deserialize(...)
 * - libsignal.KEMPublicKey.deserialize(...)
 * - libsignal.PreKeyBundle.new(...)
 * - libsignal.processPreKeyBundle(...)
 * - libsignal.SessionStore / libsignal.IdentityKeyStore (abstract store implementations)
 */
export async function createSession(input: CreateSessionInput): Promise<CreateSessionResult> {
  console.info('[electron][signal][session] createSession start', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? input.remoteBundle.deviceId,
    remoteBundleUserId: input.remoteBundle.userId ?? null,
  })
  if (!input.keyRef) {
    throw new Error('keyRef is required')
  }

  assertPositiveInt(input.remoteUserId, 'remoteUserId')
  const remoteDeviceId = input.remoteDeviceId ?? input.remoteBundle.deviceId
  assertPositiveInt(remoteDeviceId, 'remoteDeviceId')

  assertPositiveInt(input.remoteBundle.registrationId, 'remoteBundle.registrationId')
  assertPositiveInt(input.remoteBundle.signedPreKeyId, 'remoteBundle.signedPreKeyId')
  assertPositiveInt(input.remoteBundle.oneTimePreKeyId, 'remoteBundle.oneTimePreKeyId')
  if (input.remoteBundle.userId != null && input.remoteBundle.userId !== input.remoteUserId) {
    throw new Error(
      `remoteBundle.userId (${input.remoteBundle.userId}) does not match remoteUserId (${input.remoteUserId})`,
    )
  }

  const kyber = ensureKyberFields(input.remoteBundle)
  const localContext = getOrCreateLocalContext(input.keyRef)
  const remoteAddress = buildRemoteAddress(input.remoteUserId, remoteDeviceId)
  const remoteAddressText = remoteAddress.toString()
  const previousSessionState = localContext.sessions.get(remoteAddressText)
  const previousPersistedSessionState = loadPersistedSessions(input.keyRef)[remoteAddressText]
  const previousInboundEstablishedAt =
    previousSessionState?.inboundEstablishedAt ?? previousPersistedSessionState?.inboundEstablishedAt ?? null
  const previousLastOutboundType =
    previousSessionState?.lastOutboundType ?? previousPersistedSessionState?.lastOutboundType ?? null
  const remoteIdentityKey = libsignal.PublicKey.deserialize(fromBase64(input.remoteBundle.identityKeyPublic))
  const localIdentity = getLocalIdentityContext(input.keyRef)

  console.info('[electron][signal][session] createSession material snapshot', {
    keyRef: input.keyRef,
    stateFilePath: getSignalStateFilePath(),
    localRegistrationId: localIdentity?.registrationId ?? null,
    localDeviceId: localIdentity?.deviceId ?? null,
    localSignedPreKeyId: localIdentity?.signedPreKeyId ?? null,
    localKyberPreKeyId: localIdentity?.kyberPreKeyId ?? null,
    localIdentityFingerprint: localIdentity?.identityFingerprint ?? null,
    localGenerationTag: localIdentity?.generationTag ?? null,
    remoteRegistrationId: input.remoteBundle.registrationId,
    remoteDeviceId,
    remoteOneTimePreKeyId: input.remoteBundle.oneTimePreKeyId,
    remoteSignedPreKeyId: input.remoteBundle.signedPreKeyId,
    remoteKyberPreKeyId: kyber.kyberPreKeyId,
    remoteIdentityFingerprint: shortFingerprint(remoteIdentityKey.getPublicKeyBytes()),
    remoteAddress: remoteAddress.toString(),
  })

  const trusted = await localContext.identityStore.isTrustedIdentity(
    remoteAddress,
    remoteIdentityKey,
    libsignal.Direction.Sending,
  )
  if (!trusted) {
    console.error('[electron][signal][session] createSession identity mismatch', {
      keyRef: input.keyRef,
      remoteAddress: remoteAddress.toString(),
    })
    throw new Error(
      `Identity key mismatch for ${remoteAddress.toString()}. Refusing session establishment; verify peer identity before continuing.`,
    )
  }

  const preKeyBundle = libsignal.PreKeyBundle.new(
    input.remoteBundle.registrationId,
    remoteDeviceId,
    input.remoteBundle.oneTimePreKeyId,
    libsignal.PublicKey.deserialize(fromBase64(input.remoteBundle.oneTimePreKeyPublic)),
    input.remoteBundle.signedPreKeyId,
    libsignal.PublicKey.deserialize(fromBase64(input.remoteBundle.signedPreKeyPublic)),
    fromBase64(input.remoteBundle.signedPreKeySignature),
    remoteIdentityKey,
    kyber.kyberPreKeyId,
    libsignal.KEMPublicKey.deserialize(fromBase64(kyber.kyberPreKeyPublic)),
    fromBase64(kyber.kyberPreKeySignature),
  )

  await libsignal.processPreKeyBundle(
    preKeyBundle,
    remoteAddress,
    localContext.sessionStore,
    localContext.identityStore,
  )
  console.info('[electron][signal][session] processPreKeyBundle success', {
    keyRef: input.keyRef,
    remoteAddress: remoteAddress.toString(),
  })

  await localContext.identityStore.saveIdentity(remoteAddress, remoteIdentityKey)
  const sessionState = upsertSessionState(input.keyRef, input.remoteUserId, remoteDeviceId)
  if (previousInboundEstablishedAt && !sessionState.inboundEstablishedAt) {
    sessionState.inboundEstablishedAt = previousInboundEstablishedAt
  }
  if (previousLastOutboundType && !sessionState.lastOutboundType) {
    sessionState.lastOutboundType = previousLastOutboundType
  }
  localContext.sessions.set(remoteAddressText, sessionState)
  persistLocalContext(localContext)
  console.info('[electron][signal][session] createSession success', {
    sessionRef: sessionState.sessionRef,
    createdAt: sessionState.createdAt,
    previousInboundEstablishedAt,
    previousLastOutboundType,
    preservedInboundEstablishedAt: sessionState.inboundEstablishedAt ?? null,
    preservedLastOutboundType: sessionState.lastOutboundType ?? null,
  })

  return {
    sessionCreated: true,
    sessionRef: sessionState.sessionRef,
    createdAt: sessionState.createdAt,
    remoteAddress: sessionState.remoteAddress,
  }
}
