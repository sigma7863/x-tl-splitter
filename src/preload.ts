import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (next: { urls: string[]; widths: number[] }) =>
    ipcRenderer.invoke('settings:set', next)
});
