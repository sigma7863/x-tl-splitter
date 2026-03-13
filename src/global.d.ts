export {};

type Settings = {
  urls: string[];
  widths: number[];
};

declare global {
  type WebviewTag = HTMLElement & {
    src: string;
    getURL: () => string;
    loadURL: (url: string) => void;
    setUserAgent: (userAgent: string) => void;
    isLoading: () => boolean;
  };

  interface Window {
    api: {
      getSettings: () => Promise<Settings>;
      setSettings: (next: Settings) => Promise<Settings>;
    };
  }
}
