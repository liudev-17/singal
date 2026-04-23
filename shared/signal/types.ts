export interface GenerateInitKeysInput {
  userId: number
  deviceId?: number
  deviceName?: string
  signedPreKeyId?: number
  oneTimePreKeyStartId?: number
  oneTimePreKeyCount?: number
}

export interface InitKeysOneTimePreKeyItem {
  preKeyId: number
  publicKey: string
}

/**
 * DTO expected by backend POST /api/signal/keys/init.
 */
export interface InitKeysRequestDTO {
  userId: number
  deviceId: number
  deviceName?: string
  registrationId: number
  identityKeyPublic: string
  signedPreKeyId: number
  signedPreKeyPublic: string
  signedPreKeySignature: string
  kyberPreKeyId: number
  kyberPreKeyPublic: string
  kyberPreKeySignature: string
  oneTimePreKeys: InitKeysOneTimePreKeyItem[]
}

/**
 * Kept in Electron main process only.
 */
export interface LocalPrivateKeyMaterial {
  signedPreKeyId: number
  kyberPreKeyId: number
  identityPrivateKey: string
  signedPreKeyPrivate: string
  signedPreKeyRecord: string
  kyberPreKeySecret: string
  kyberPreKeyRecord: string
  oneTimePreKeyPrivateList: Array<{
    preKeyId: number
    privateKey: string
  }>
}

/**
 * Internal main-process result with private keys.
 */
export interface GenerateInitKeysMainResult {
  initRequest: InitKeysRequestDTO
  localPrivateKeys: LocalPrivateKeyMaterial
}

/**
 * Renderer-visible result without private keys.
 */
export interface GenerateInitKeysRendererResult {
  initRequest: InitKeysRequestDTO
  keyRef: string
  savedAt: string
}

export interface RemotePreKeyBundleDTO {
  userId?: number
  deviceId: number
  registrationId: number
  identityKeyPublic: string
  signedPreKeyId: number
  signedPreKeyPublic: string
  signedPreKeySignature: string
  oneTimePreKeyId: number
  oneTimePreKeyPublic: string
  kyberPreKeyId?: number
  kyberPreKeyPublic?: string
  kyberPreKeySignature?: string
}

export interface CreateSessionInput {
  keyRef: string
  remoteUserId: number
  remoteDeviceId?: number
  remoteBundle: RemotePreKeyBundleDTO
}

export interface CreateSessionResult {
  sessionCreated: true
  sessionRef: string
  createdAt: string
  remoteAddress: string
}

export interface SessionStatusInput {
  keyRef: string
  remoteUserId: number
  remoteDeviceId?: number
}

export interface SessionStatusResult {
  hasSession: boolean
  sessionRef: string | null
  remoteAddress: string
  trustedIdentityFingerprint: string | null
}

export interface RecoverPeerIdentityInput {
  keyRef: string
  remoteUserId: number
  remoteDeviceId?: number
  newIdentityKeyPublic: string
  sourceFunction?: string
  whyRecoverTriggered?: string
  trustedIdentityFingerprint?: string | null
  latestBundleFingerprint?: string | null
  mismatchDetected?: boolean
}

export interface RecoverPeerIdentityResult {
  remoteAddress: string
  oldIdentityFingerprint: string | null
  newIdentityFingerprint: string
  sessionCleared: boolean
  trustedIdentityReplaced: boolean
  recoveredAt: string
}

export interface SignalEncryptInput {
  keyRef: string
  remoteUserId: number
  remoteDeviceId?: number
  plaintext: string
}

export interface SignalEncryptResult {
  cipherText: string
  messageType: string
  messageVersion: number
  sessionRef: string
  encryptedAt: string
}

export interface SignalDecryptInput {
  keyRef: string
  remoteUserId: number
  remoteDeviceId?: number
  messageType: string
  cipherText: string
  messageVersion?: number
}

export interface SignalDecryptResult {
  plaintext: string
  decryptedAt: string
  messageType: string
  sessionRef: string
}
