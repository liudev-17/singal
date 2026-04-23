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
} from '../../shared/signal/types'

export {}

declare global {
  interface Window {
    signalApi: {
      ping: () => Promise<string>
      generateInitKeys: (input: GenerateInitKeysInput) => Promise<GenerateInitKeysRendererResult>
      createSession: (input: CreateSessionInput) => Promise<CreateSessionResult>
      hasSession: (input: SessionStatusInput) => Promise<SessionStatusResult>
      recoverIdentity: (input: RecoverPeerIdentityInput) => Promise<RecoverPeerIdentityResult>
      signalEncrypt: (input: SignalEncryptInput) => Promise<SignalEncryptResult>
      signalDecrypt: (input: SignalDecryptInput) => Promise<SignalDecryptResult>
    }
  }
}
