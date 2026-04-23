import type {
  CreateSessionInput,
  CreateSessionResult,
  RecoverPeerIdentityInput,
  RecoverPeerIdentityResult,
  SessionStatusInput,
  SessionStatusResult,
} from '../../shared/signal/types'

export type {
  CreateSessionInput,
  CreateSessionResult,
  RecoverPeerIdentityInput,
  RecoverPeerIdentityResult,
  SessionStatusInput,
  SessionStatusResult,
} from '../../shared/signal/types'

export async function createSession(input: CreateSessionInput): Promise<CreateSessionResult> {
  console.debug('[renderer][signal][session] invoke createSession', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? input.remoteBundle.deviceId,
  })
  if (!window.signalApi?.createSession) {
    throw new Error('signalApi.createSession is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.createSession(input)
  console.debug('[renderer][signal][session] createSession success', {
    sessionRef: result.sessionRef,
    remoteAddress: result.remoteAddress,
  })
  return result
}

export async function hasSession(input: SessionStatusInput): Promise<SessionStatusResult> {
  console.debug('[renderer][signal][session] invoke hasSession', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
  })
  if (!window.signalApi?.hasSession) {
    throw new Error('signalApi.hasSession is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.hasSession(input)
  console.debug('[renderer][signal][session] hasSession result', result)
  return result
}

export async function recoverIdentity(
  input: RecoverPeerIdentityInput,
): Promise<RecoverPeerIdentityResult> {
  console.warn('[renderer][signal][session] invoke recoverIdentity', {
    keyRef: input.keyRef,
    remoteUserId: input.remoteUserId,
    remoteDeviceId: input.remoteDeviceId ?? 1,
  })
  if (!window.signalApi?.recoverIdentity) {
    throw new Error('signalApi.recoverIdentity is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.recoverIdentity(input)
  console.warn('[renderer][signal][session] recoverIdentity success', result)
  return result
}
