import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export interface PersistedSessionEntry {
  sessionRef: string
  createdAt: string
  sessionRecord: string
  inboundEstablishedAt?: string
  lastOutboundType?: string
}

interface PersistedSignalState {
  version: 1
  keyMaterials: Record<string, unknown>
  trustedIdentities: Record<string, Record<string, string>>
  sessions: Record<string, Record<string, PersistedSessionEntry>>
}

const STATE_FILE_NAME = 'signal-state.json'

function createDefaultState(): PersistedSignalState {
  return {
    version: 1,
    keyMaterials: {},
    trustedIdentities: {},
    sessions: {},
  }
}

function resolveStateDir(): string {
  const fromEnv = process.env.SIGNAL_STATE_DIR
  if (fromEnv && fromEnv.trim()) {
    return fromEnv
  }

  const namespace = resolveNamespace()
  return path.join(os.homedir(), '.signal-frontend', namespace)
}

function sanitizeNamespace(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, '_')
}

function resolveNamespace(): string {
  const fromEnv = process.env.SIGNAL_STATE_NAMESPACE
  if (fromEnv && fromEnv.trim()) {
    return sanitizeNamespace(fromEnv.trim())
  }

  const rendererUrl = process.env.ELECTRON_RENDERER_URL
  if (rendererUrl) {
    try {
      const url = new URL(rendererUrl)
      if (url.port) {
        return `renderer-${sanitizeNamespace(url.port)}`
      }
      if (url.hostname) {
        return `renderer-${sanitizeNamespace(url.hostname)}`
      }
    } catch {
      // Ignore malformed URL and fall through to default namespace.
    }
  }

  return 'default'
}

function resolveStateFilePath(): string {
  return path.join(resolveStateDir(), STATE_FILE_NAME)
}

function ensureStateDir(): void {
  const dir = resolveStateDir()
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  }
}

function readState(): PersistedSignalState {
  ensureStateDir()
  const file = resolveStateFilePath()
  if (!fs.existsSync(file)) {
    return createDefaultState()
  }

  try {
    const raw = fs.readFileSync(file, 'utf8')
    const parsed = JSON.parse(raw) as Partial<PersistedSignalState> | null
    if (!parsed || typeof parsed !== 'object') {
      return createDefaultState()
    }
    return {
      version: 1,
      keyMaterials: parsed.keyMaterials ?? {},
      trustedIdentities: parsed.trustedIdentities ?? {},
      sessions: parsed.sessions ?? {},
    }
  } catch {
    return createDefaultState()
  }
}

function writeState(state: PersistedSignalState): void {
  ensureStateDir()
  const file = resolveStateFilePath()
  fs.writeFileSync(file, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 })
}

export function getSignalStateFilePath(): string {
  return resolveStateFilePath()
}

export function loadPersistedKeyMaterials<T>(): Record<string, T> {
  const state = readState()
  return state.keyMaterials as Record<string, T>
}

export function savePersistedKeyMaterials<T>(materials: Record<string, T>): void {
  const state = readState()
  state.keyMaterials = materials as Record<string, unknown>
  writeState(state)
}

export function loadPersistedTrustedIdentities(keyRef: string): Record<string, string> {
  const state = readState()
  return state.trustedIdentities[keyRef] ?? {}
}

export function savePersistedTrustedIdentities(
  keyRef: string,
  identities: Record<string, string>,
): void {
  const state = readState()
  state.trustedIdentities[keyRef] = identities
  writeState(state)
}

export function loadPersistedSessions(keyRef: string): Record<string, PersistedSessionEntry> {
  const state = readState()
  return state.sessions[keyRef] ?? {}
}

export function savePersistedSessions(
  keyRef: string,
  sessions: Record<string, PersistedSessionEntry>,
): void {
  const state = readState()
  state.sessions[keyRef] = sessions
  writeState(state)
}

export function clearPersistedSessions(keyRef: string): void {
  const state = readState()
  if (state.sessions[keyRef]) {
    delete state.sessions[keyRef]
    writeState(state)
  }
}

export function clearPersistedTrustedIdentities(keyRef: string): void {
  const state = readState()
  if (state.trustedIdentities[keyRef]) {
    delete state.trustedIdentities[keyRef]
    writeState(state)
  }
}

export function resetPersistedLocalSignalContext(keyRef: string): void {
  const state = readState()
  let changed = false
  if (state.sessions[keyRef]) {
    delete state.sessions[keyRef]
    changed = true
  }
  if (state.trustedIdentities[keyRef]) {
    delete state.trustedIdentities[keyRef]
    changed = true
  }
  if (changed) {
    writeState(state)
  }
}
