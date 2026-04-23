import type {
  SignalDecryptInput,
  SignalDecryptResult,
  SignalEncryptInput,
  SignalEncryptResult,
} from '../../shared/signal/types'

export type {
  SignalDecryptInput,
  SignalDecryptResult,
  SignalEncryptInput,
  SignalEncryptResult,
} from '../../shared/signal/types'

export async function signalEncrypt(input: SignalEncryptInput): Promise<SignalEncryptResult> {
  console.debug('[renderer][signal][crypto] invoke signalEncrypt', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
    plaintextLength: input.plaintext?.length ?? 0,
  })
  if (!window.signalApi?.signalEncrypt) {
    throw new Error('signalApi.signalEncrypt is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.signalEncrypt(input)
  console.debug('[renderer][signal][crypto] signalEncrypt success', {
    messageType: result.messageType,
    messageVersion: result.messageVersion,
    sessionRef: result.sessionRef,
    cipherTextLength: result.cipherText.length,
  })
  return result
}

export async function signalDecrypt(input: SignalDecryptInput): Promise<SignalDecryptResult> {
  console.debug('[renderer][signal][crypto] invoke signalDecrypt', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
    messageType: input.messageType,
    messageVersion: input.messageVersion,
    cipherTextLength: input.cipherText.length,
  })
  if (!window.signalApi?.signalDecrypt) {
    throw new Error('signalApi.signalDecrypt is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.signalDecrypt(input)
  console.debug('[renderer][signal][crypto] signalDecrypt success', {
    sessionRef: result.sessionRef,
    plaintextLength: result.plaintext.length,
  })
  return result
}

const signalCryptoApi = {
  signalEncrypt,
  signalDecrypt,
}

export default signalCryptoApi
