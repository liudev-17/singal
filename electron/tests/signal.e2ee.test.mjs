import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..', '..')
const compiledSignalDir = path.join(projectRoot, 'electron-dist', 'electron', 'signal')

function moduleUrl(fileName, tag) {
  const url = pathToFileURL(path.join(compiledSignalDir, fileName)).href
  return `${url}?v=${tag}_${Date.now()}_${Math.random()}`
}

async function loadSignalModules(tag) {
  const keygen = await import(moduleUrl('keygen.js', `keygen_${tag}`))
  const session = await import(moduleUrl('session.js', `session_${tag}`))
  const crypto = await import(moduleUrl('crypto.js', `crypto_${tag}`))
  return { keygen, session, crypto }
}

function createStateDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'signal-e2ee-test-'))
}

function removeStateDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true })
}

function bundleFromInitRequest(initRequest) {
  return {
    userId: initRequest.userId,
    deviceId: initRequest.deviceId,
    registrationId: initRequest.registrationId,
    identityKeyPublic: initRequest.identityKeyPublic,
    signedPreKeyId: initRequest.signedPreKeyId,
    signedPreKeyPublic: initRequest.signedPreKeyPublic,
    signedPreKeySignature: initRequest.signedPreKeySignature,
    oneTimePreKeyId: initRequest.oneTimePreKeys[0].preKeyId,
    oneTimePreKeyPublic: initRequest.oneTimePreKeys[0].publicKey,
    kyberPreKeyId: initRequest.kyberPreKeyId,
    kyberPreKeyPublic: initRequest.kyberPreKeyPublic,
    kyberPreKeySignature: initRequest.kyberPreKeySignature,
  }
}

test('identity trust: first trust succeeds, changed identity is rejected', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session } = await loadSignalModules('identity')
    const local = await keygen.generateInitKeys({
      userId: 1001,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 5,
    })
    const remoteA = await keygen.generateInitKeys({
      userId: 1002,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 5,
    })
    const remoteB = await keygen.generateInitKeys({
      userId: 1002,
      deviceId: 1,
      signedPreKeyId: 21,
      oneTimePreKeyStartId: 21,
      oneTimePreKeyCount: 5,
    })

    await session.createSession({
      keyRef: local.keyRef,
      remoteUserId: 1002,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(remoteA.initRequest),
    })

    await assert.rejects(
      async () =>
        session.createSession({
          keyRef: local.keyRef,
          remoteUserId: 1002,
          remoteDeviceId: 1,
          remoteBundle: bundleFromInitRequest(remoteB.initRequest),
        }),
      /Identity key mismatch/,
    )
  } finally {
    removeStateDir(stateDir)
  }
})

test('session persistence: decrypt still works after in-memory reset', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session, crypto } = await loadSignalModules('persistence')
    const alice = await keygen.generateInitKeys({
      userId: 2001,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })
    const bob = await keygen.generateInitKeys({
      userId: 2002,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 2002,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(bob.initRequest),
    })

    const first = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2002,
      remoteDeviceId: 1,
      plaintext: 'first-message',
    })
    assert.equal(first.messageType, 'PREKEY')

    const firstPlain = await crypto.signalDecrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2001,
      remoteDeviceId: 1,
      messageType: first.messageType,
      cipherText: first.cipherText,
      messageVersion: first.messageVersion,
    })
    assert.equal(firstPlain.plaintext, 'first-message')

    const second = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2002,
      remoteDeviceId: 1,
      plaintext: 'message-after-restart',
    })
    assert.equal(second.messageType, 'PREKEY')

    keygen.__resetKeyMaterialCacheForTest()
    session.__resetSessionCacheForTest()
    crypto.__resetCryptoCacheForTest()

    const secondPlain = await crypto.signalDecrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2001,
      remoteDeviceId: 1,
      messageType: second.messageType,
      cipherText: second.cipherText,
      messageVersion: second.messageVersion,
    })

    assert.equal(secondPlain.plaintext, 'message-after-restart')
  } finally {
    removeStateDir(stateDir)
  }
})

test('outbound type: before inbound remains PREKEY, after inbound becomes WHISPER', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session, crypto } = await loadSignalModules('message-type')
    const alice = await keygen.generateInitKeys({
      userId: 2101,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })
    const bob = await keygen.generateInitKeys({
      userId: 2102,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 2102,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(bob.initRequest),
    })

    const first = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2102,
      remoteDeviceId: 1,
      plaintext: 'a-prekey-1',
    })
    const secondBeforeInbound = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2102,
      remoteDeviceId: 1,
      plaintext: 'a-prekey-2',
    })
    assert.equal(first.messageType, 'PREKEY')
    assert.equal(secondBeforeInbound.messageType, 'PREKEY')

    await crypto.signalDecrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2101,
      remoteDeviceId: 1,
      messageType: first.messageType,
      cipherText: first.cipherText,
      messageVersion: first.messageVersion,
    })

    const bobReply = await crypto.signalEncrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2101,
      remoteDeviceId: 1,
      plaintext: 'b-whisper-reply',
    })
    assert.equal(bobReply.messageType, 'WHISPER')

    await crypto.signalDecrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2102,
      remoteDeviceId: 1,
      messageType: bobReply.messageType,
      cipherText: bobReply.cipherText,
      messageVersion: bobReply.messageVersion,
    })

    const thirdAfterInbound = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2102,
      remoteDeviceId: 1,
      plaintext: 'a-whisper-after-inbound',
    })
    assert.equal(thirdAfterInbound.messageType, 'WHISPER')
  } finally {
    removeStateDir(stateDir)
  }
})

test('session stage fields persist and survive context reset', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session, crypto } = await loadSignalModules('stage-persist')
    const alice = await keygen.generateInitKeys({
      userId: 2201,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })
    const bob = await keygen.generateInitKeys({
      userId: 2202,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 2202,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(bob.initRequest),
    })
    const first = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2202,
      remoteDeviceId: 1,
      plaintext: 'hello-prekey',
    })
    await crypto.signalDecrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2201,
      remoteDeviceId: 1,
      messageType: first.messageType,
      cipherText: first.cipherText,
      messageVersion: first.messageVersion,
    })
    const reply = await crypto.signalEncrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2201,
      remoteDeviceId: 1,
      plaintext: 'reply-whisper',
    })
    assert.equal(reply.messageType, 'WHISPER')
    await crypto.signalDecrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2202,
      remoteDeviceId: 1,
      messageType: reply.messageType,
      cipherText: reply.cipherText,
      messageVersion: reply.messageVersion,
    })

    // Simulate restart
    keygen.__resetKeyMaterialCacheForTest()
    session.__resetSessionCacheForTest()
    crypto.__resetCryptoCacheForTest()

    const afterRestart = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2202,
      remoteDeviceId: 1,
      plaintext: 'post-restart-whisper',
    })
    assert.equal(afterRestart.messageType, 'WHISPER')
  } finally {
    removeStateDir(stateDir)
  }
})

test('repeated createSession keeps existing stage fields for same remoteAddress', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session, crypto } = await loadSignalModules('create-session-preserve')
    const alice = await keygen.generateInitKeys({
      userId: 2301,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })
    const bob = await keygen.generateInitKeys({
      userId: 2302,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    const bobBundle = bundleFromInitRequest(bob.initRequest)

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 2302,
      remoteDeviceId: 1,
      remoteBundle: bobBundle,
    })

    const first = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2302,
      remoteDeviceId: 1,
      plaintext: 'a-to-b-prekey',
    })
    await crypto.signalDecrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2301,
      remoteDeviceId: 1,
      messageType: first.messageType,
      cipherText: first.cipherText,
      messageVersion: first.messageVersion,
    })
    const reply = await crypto.signalEncrypt({
      keyRef: bob.keyRef,
      remoteUserId: 2301,
      remoteDeviceId: 1,
      plaintext: 'b-to-a-whisper',
    })
    await crypto.signalDecrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2302,
      remoteDeviceId: 1,
      messageType: reply.messageType,
      cipherText: reply.cipherText,
      messageVersion: reply.messageVersion,
    })

    const beforeRecreate = await session.getSessionHandshakeState(alice.keyRef, 2302, 1)
    assert.equal(beforeRecreate.inboundEstablished, true)
    assert.ok(beforeRecreate.inboundEstablishedAt)
    assert.equal(beforeRecreate.lastOutboundType, 'PREKEY')

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 2302,
      remoteDeviceId: 1,
      remoteBundle: bobBundle,
    })

    const afterRecreate = await session.getSessionHandshakeState(alice.keyRef, 2302, 1)
    assert.equal(afterRecreate.inboundEstablished, true)
    assert.equal(afterRecreate.inboundEstablishedAt, beforeRecreate.inboundEstablishedAt)
    assert.equal(afterRecreate.lastOutboundType, 'PREKEY')

    const next = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 2302,
      remoteDeviceId: 1,
      plaintext: 'after-recreate-should-whisper',
    })
    assert.equal(next.messageType, 'WHISPER')
  } finally {
    removeStateDir(stateDir)
  }
})

test('prekey decrypt still works after key rotation on same keyRef', async () => {
  const stateDir = createStateDir()
  process.env.SIGNAL_STATE_DIR = stateDir

  try {
    const { keygen, session, crypto } = await loadSignalModules('rotation')

    const alice = await keygen.generateInitKeys({
      userId: 3001,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })
    const bobV1 = await keygen.generateInitKeys({
      userId: 3002,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    await session.createSession({
      keyRef: alice.keyRef,
      remoteUserId: 3002,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(bobV1.initRequest),
    })

    const warmup = await crypto.signalEncrypt({
      keyRef: alice.keyRef,
      remoteUserId: 3002,
      remoteDeviceId: 1,
      plaintext: 'warmup-prekey',
    })
    const warmupPlain = await crypto.signalDecrypt({
      keyRef: bobV1.keyRef,
      remoteUserId: 3001,
      remoteDeviceId: 1,
      messageType: warmup.messageType,
      cipherText: warmup.cipherText,
      messageVersion: warmup.messageVersion,
    })
    assert.equal(warmupPlain.plaintext, 'warmup-prekey')

    const bobV2 = await keygen.generateInitKeys({
      userId: 3002,
      deviceId: 1,
      signedPreKeyId: 101,
      oneTimePreKeyStartId: 101,
      oneTimePreKeyCount: 10,
    })
    const charlie = await keygen.generateInitKeys({
      userId: 3003,
      deviceId: 1,
      signedPreKeyId: 1,
      oneTimePreKeyStartId: 1,
      oneTimePreKeyCount: 10,
    })

    await session.createSession({
      keyRef: charlie.keyRef,
      remoteUserId: 3002,
      remoteDeviceId: 1,
      remoteBundle: bundleFromInitRequest(bobV2.initRequest),
    })

    const rotated = await crypto.signalEncrypt({
      keyRef: charlie.keyRef,
      remoteUserId: 3002,
      remoteDeviceId: 1,
      plaintext: 'post-rotation-prekey',
    })
    const rotatedPlain = await crypto.signalDecrypt({
      keyRef: bobV2.keyRef,
      remoteUserId: 3003,
      remoteDeviceId: 1,
      messageType: rotated.messageType,
      cipherText: rotated.cipherText,
      messageVersion: rotated.messageVersion,
    })

    assert.equal(rotatedPlain.plaintext, 'post-rotation-prekey')
  } finally {
    removeStateDir(stateDir)
  }
})
