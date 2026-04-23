import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const STATE_FILE_NAME = 'signal-state.json';
function createDefaultState() {
    return {
        version: 1,
        keyMaterials: {},
        trustedIdentities: {},
        sessions: {},
    };
}
function resolveStateDir() {
    const fromEnv = process.env.SIGNAL_STATE_DIR;
    if (fromEnv && fromEnv.trim()) {
        return fromEnv;
    }
    const namespace = resolveNamespace();
    return path.join(os.homedir(), '.signal-frontend', namespace);
}
function sanitizeNamespace(input) {
    return input.replace(/[^a-zA-Z0-9._-]/g, '_');
}
function resolveNamespace() {
    const fromEnv = process.env.SIGNAL_STATE_NAMESPACE;
    if (fromEnv && fromEnv.trim()) {
        return sanitizeNamespace(fromEnv.trim());
    }
    const rendererUrl = process.env.ELECTRON_RENDERER_URL;
    if (rendererUrl) {
        try {
            const url = new URL(rendererUrl);
            if (url.port) {
                return `renderer-${sanitizeNamespace(url.port)}`;
            }
            if (url.hostname) {
                return `renderer-${sanitizeNamespace(url.hostname)}`;
            }
        }
        catch {
            // Ignore malformed URL and fall through to default namespace.
        }
    }
    return 'default';
}
function resolveStateFilePath() {
    return path.join(resolveStateDir(), STATE_FILE_NAME);
}
function ensureStateDir() {
    const dir = resolveStateDir();
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
}
function readState() {
    ensureStateDir();
    const file = resolveStateFilePath();
    if (!fs.existsSync(file)) {
        return createDefaultState();
    }
    try {
        const raw = fs.readFileSync(file, 'utf8');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
            return createDefaultState();
        }
        return {
            version: 1,
            keyMaterials: parsed.keyMaterials ?? {},
            trustedIdentities: parsed.trustedIdentities ?? {},
            sessions: parsed.sessions ?? {},
        };
    }
    catch {
        return createDefaultState();
    }
}
function writeState(state) {
    ensureStateDir();
    const file = resolveStateFilePath();
    fs.writeFileSync(file, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
}
export function getSignalStateFilePath() {
    return resolveStateFilePath();
}
export function loadPersistedKeyMaterials() {
    const state = readState();
    return state.keyMaterials;
}
export function savePersistedKeyMaterials(materials) {
    const state = readState();
    state.keyMaterials = materials;
    writeState(state);
}
export function loadPersistedTrustedIdentities(keyRef) {
    const state = readState();
    return state.trustedIdentities[keyRef] ?? {};
}
export function savePersistedTrustedIdentities(keyRef, identities) {
    const state = readState();
    state.trustedIdentities[keyRef] = identities;
    writeState(state);
}
export function loadPersistedSessions(keyRef) {
    const state = readState();
    return state.sessions[keyRef] ?? {};
}
export function savePersistedSessions(keyRef, sessions) {
    const state = readState();
    state.sessions[keyRef] = sessions;
    writeState(state);
}
export function clearPersistedSessions(keyRef) {
    const state = readState();
    if (state.sessions[keyRef]) {
        delete state.sessions[keyRef];
        writeState(state);
    }
}
export function clearPersistedTrustedIdentities(keyRef) {
    const state = readState();
    if (state.trustedIdentities[keyRef]) {
        delete state.trustedIdentities[keyRef];
        writeState(state);
    }
}
export function resetPersistedLocalSignalContext(keyRef) {
    const state = readState();
    let changed = false;
    if (state.sessions[keyRef]) {
        delete state.sessions[keyRef];
        changed = true;
    }
    if (state.trustedIdentities[keyRef]) {
        delete state.trustedIdentities[keyRef];
        changed = true;
    }
    if (changed) {
        writeState(state);
    }
}
