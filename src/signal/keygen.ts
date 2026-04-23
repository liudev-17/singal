import type { GenerateInitKeysInput, GenerateInitKeysRendererResult } from '../../shared/signal/types'

export type {
  GenerateInitKeysInput,
  GenerateInitKeysRendererResult,
} from '../../shared/signal/types'

export async function generateInitKeys(
  input: GenerateInitKeysInput,
): Promise<GenerateInitKeysRendererResult> {
  console.debug('[renderer][signal][keygen] invoke generateInitKeys', {
    userId: input.userId,
    deviceId: input.deviceId ?? 1,
  })
  if (!window.signalApi?.generateInitKeys) {
    throw new Error('signalApi.generateInitKeys is not available. Please run in Electron environment.')
  }

  const result = await window.signalApi.generateInitKeys(input)
  console.debug('[renderer][signal][keygen] generateInitKeys success', {
    keyRef: result.keyRef,
    savedAt: result.savedAt,
  })
  return result
}
