import type { IpcMain, IpcMainInvokeEvent } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc';
import type { DesktopAppApi } from './desktop-api';

type Handler = (payload?: unknown) => Promise<unknown>;

export function createIpcHandlers(api: DesktopAppApi) {
  return {
    [IPC_CHANNELS.listProfiles]: () => api.listProfiles(),
    [IPC_CHANNELS.getAppState]: () => api.getAppState(),
    [IPC_CHANNELS.getProfileDraft]: (payload?: unknown) => api.getProfileDraft(payload as never),
    [IPC_CHANNELS.getLocale]: () => api.getLocale(),
    [IPC_CHANNELS.importLocalProfiles]: (payload?: unknown) =>
      api.importLocalProfiles(payload as never),
    [IPC_CHANNELS.saveProfile]: (payload?: unknown) => api.saveProfile(payload as never),
    [IPC_CHANNELS.deleteProfile]: (payload?: unknown) => api.deleteProfile(payload as never),
    [IPC_CHANNELS.activateProfile]: (payload?: unknown) => api.activateProfile(payload as never)
  } satisfies Record<string, Handler>;
}

export function registerIpcHandlers(ipcMain: Pick<IpcMain, 'handle'>, api: DesktopAppApi): void {
  const handlers = createIpcHandlers(api);

  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event: IpcMainInvokeEvent, payload?: unknown) => handler(payload));
  }
}
