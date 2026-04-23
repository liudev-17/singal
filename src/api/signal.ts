import request from '@/utils/request'

export interface InitKeysPayload {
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
  oneTimePreKeys: Array<{
    preKeyId: number
    publicKey: string
  }>
}

export interface InitKeysResult {
  userId: number
  deviceId: number
  savedOneTimePreKeys: number
}

export interface PreKeyBundleResult {
  userId: number
  deviceId: number
  registrationId: number
  identityKeyPublic: string
  signedPreKeyId: number
  signedPreKeyPublic: string
  signedPreKeySignature: string
  oneTimePreKeyId: number
  oneTimePreKeyPublic: string
  kyberPreKeyId: number
  kyberPreKeyPublic: string
  kyberPreKeySignature: string
}

export function initSignalKeysApi(data: InitKeysPayload): Promise<InitKeysResult> {
  return request.post('/api/signal/keys/init', data) as unknown as Promise<InitKeysResult>
}

export function getPreKeyBundleApi(userId: number, deviceId = 1): Promise<PreKeyBundleResult> {
  return request.get(`/api/signal/prekey-bundle/${userId}`, {
    params: { deviceId },
  }) as unknown as Promise<PreKeyBundleResult>
}
