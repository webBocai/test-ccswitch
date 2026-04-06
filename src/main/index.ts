import { app, BrowserWindow, ipcMain, safeStorage } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installApplicationMenu } from './app-menu';
import { createDesktopAppApi } from './desktop-api';
import { registerIpcHandlers } from './ipc';
import { createElectronSafeStorageClient } from './secrets/safe-storage-client';
import { IPC_EVENTS } from '@shared/ipc';
import type { AppLocale } from '@shared/locale';

const __dirname = dirname(fileURLToPath(import.meta.url));

function createWindow() {
  const window = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 1120,
    minHeight: 760,
    backgroundColor: '#08111f',
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      sandbox: false
    }
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return window;
}

app.whenReady().then(async () => {
  const api = createDesktopAppApi({
    userDataDir: app.getPath('userData'),
    safeStorageClient: createElectronSafeStorageClient(safeStorage)
  });
  let currentLocale = await api.getLocale();

  const syncLocale = async (nextLocale: AppLocale): Promise<void> => {
    currentLocale = await api.setLocale({ locale: nextLocale });
    installApplicationMenu({
      locale: currentLocale,
      appName: app.getName(),
      appVersion: app.getVersion(),
      onSelectLocale: (locale) => {
        void syncLocale(locale);
      }
    });

    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send(IPC_EVENTS.localeChanged, currentLocale);
    }
  };

  registerIpcHandlers(ipcMain, api);
  installApplicationMenu({
    locale: currentLocale,
    appName: app.getName(),
    appVersion: app.getVersion(),
    onSelectLocale: (locale) => {
      void syncLocale(locale);
    }
  });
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
