import { app, BrowserWindow } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerSignalIpc } from './ipc/signal.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function createWindow() {
    const window = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    const rendererUrl = process.env.ELECTRON_RENDERER_URL;
    if (rendererUrl) {
        window.loadURL(rendererUrl);
    }
    else {
        window.loadFile(path.join(__dirname, '../dist/index.html'));
    }
    window.webContents.on('did-finish-load', () => {
        void window.webContents
            .executeJavaScript(`
        ({
          hasSignalApi: Boolean(window.signalApi),
          signalApiKeys: window.signalApi ? Object.keys(window.signalApi) : [],
          userAgent: navigator.userAgent
        })
      `)
            .then((result) => {
            console.log('[electron][preload-check]', result);
        })
            .catch((error) => {
            console.error('[electron][preload-check] failed', error);
        });
    });
    return window;
}
app.whenReady().then(() => {
    registerSignalIpc();
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
