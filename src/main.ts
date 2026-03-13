import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'path';
type Settings = {
  urls: string[];
  widths: number[];
};

type StoreApi<T> = {
  get: <K extends keyof T>(key: K, defaultValue?: T[K]) => T[K];
  set: <K extends keyof T>(key: K, value: T[K]) => void;
};

const DEFAULT_URLS = [
  'https://x.com/home',
  'https://x.com/home',
  'https://x.com/home'
];

const DEFAULT_WIDTHS = [1 / 3, 1 / 3, 1 / 3];

let store: StoreApi<Settings> | null = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    backgroundColor: '#0b0b0b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true
    }
  });

  win.loadFile(path.join(__dirname, '..', 'index.html'));

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

const importElectronStore = () => {
  // Keep dynamic import at runtime even with CommonJS output.
  const importer = new Function('return import("electron-store")') as () => Promise<{
    default: new (options?: { defaults?: Settings }) => StoreApi<Settings>;
  }>;
  return importer();
};

app.whenReady().then(async () => {
  const { default: Store } = await importElectronStore();
  store = new Store({
    defaults: {
      urls: DEFAULT_URLS,
      widths: DEFAULT_WIDTHS
    }
  }) as unknown as StoreApi<Settings>;

  ipcMain.handle('settings:get', () => {
    return {
      urls: store?.get('urls', DEFAULT_URLS) ?? DEFAULT_URLS,
      widths: store?.get('widths', DEFAULT_WIDTHS) ?? DEFAULT_WIDTHS
    };
  });

  ipcMain.handle('settings:set', (_event, next: Partial<Settings>) => {
    if (next?.urls && Array.isArray(next.urls) && next.urls.length === 3) {
      store?.set('urls', next.urls);
    }
    if (next?.widths && Array.isArray(next.widths) && next.widths.length === 3) {
      store?.set('widths', next.widths);
    }
    return {
      urls: store?.get('urls', DEFAULT_URLS) ?? DEFAULT_URLS,
      widths: store?.get('widths', DEFAULT_WIDTHS) ?? DEFAULT_WIDTHS
    };
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
