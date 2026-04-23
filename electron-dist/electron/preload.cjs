"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const signalApi = {
    ping() {
        console.debug('[electron][preload] invoke signal:ping');
        return electron_1.ipcRenderer.invoke('signal:ping');
    },
    generateInitKeys(input) {
        console.debug('[electron][preload] invoke signal:generateInitKeys', {
            userId: input.userId,
            deviceId: input.deviceId ?? 1,
        });
        return electron_1.ipcRenderer.invoke('signal:generateInitKeys', input);
    },
    createSession(input) {
        console.debug('[electron][preload] invoke signal:createSession', {
            keyRef: input.keyRef,
            remoteUserId: input.remoteUserId,
            remoteDeviceId: input.remoteDeviceId ?? input.remoteBundle.deviceId,
        });
        return electron_1.ipcRenderer.invoke('signal:createSession', input);
    },
    hasSession(input) {
        console.debug('[electron][preload] invoke signal:hasSession', {
            keyRef: input.keyRef,
            remoteUserId: input.remoteUserId,
            remoteDeviceId: input.remoteDeviceId ?? 1,
        });
        return electron_1.ipcRenderer.invoke('signal:hasSession', input);
    },
    recoverIdentity(input) {
        console.warn('[electron][preload] invoke signal:recoverIdentity', {
            keyRef: input.keyRef,
            remoteUserId: input.remoteUserId,
            remoteDeviceId: input.remoteDeviceId ?? 1,
        });
        return electron_1.ipcRenderer.invoke('signal:recoverIdentity', input);
    },
    signalEncrypt(input) {
        console.debug('[electron][preload] invoke signal:encrypt', {
            keyRef: input.keyRef,
            remoteUserId: input.remoteUserId,
            remoteDeviceId: input.remoteDeviceId ?? 1,
            plaintextLength: input.plaintext?.length ?? 0,
        });
        return electron_1.ipcRenderer.invoke('signal:encrypt', input);
    },
    signalDecrypt(input) {
        console.debug('[electron][preload] invoke signal:decrypt', {
            keyRef: input.keyRef,
            remoteUserId: input.remoteUserId,
            remoteDeviceId: input.remoteDeviceId ?? 1,
            messageType: input.messageType,
            cipherTextLength: input.cipherText.length,
        });
        return electron_1.ipcRenderer.invoke('signal:decrypt', input);
    },
};
electron_1.contextBridge.exposeInMainWorld('signalApi', signalApi);
console.log('[electron][preload] signalApi exposed:', Object.keys(signalApi));
