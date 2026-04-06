import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS, IPC_EVENTS, type CcSwitchApi } from '@shared/ipc';

const api: CcSwitchApi = {
  listProfiles: () => ipcRenderer.invoke(IPC_CHANNELS.listProfiles),
  getAppState: () => ipcRenderer.invoke(IPC_CHANNELS.getAppState),
  getProfileDraft: (command) => ipcRenderer.invoke(IPC_CHANNELS.getProfileDraft, command),
  getLocale: () => ipcRenderer.invoke(IPC_CHANNELS.getLocale),
  onLocaleChanged: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, locale: Parameters<typeof listener>[0]) => {
      listener(locale);
    };

    ipcRenderer.on(IPC_EVENTS.localeChanged, handler);

    return () => {
      ipcRenderer.removeListener(IPC_EVENTS.localeChanged, handler);
    };
  },
  importLocalProfiles: (command) => ipcRenderer.invoke(IPC_CHANNELS.importLocalProfiles, command),
  saveProfile: (input) => ipcRenderer.invoke(IPC_CHANNELS.saveProfile, input),
  deleteProfile: (command) => ipcRenderer.invoke(IPC_CHANNELS.deleteProfile, command),
  activateProfile: (command) => ipcRenderer.invoke(IPC_CHANNELS.activateProfile, command)
};

contextBridge.exposeInMainWorld('ccSwitch', api);
