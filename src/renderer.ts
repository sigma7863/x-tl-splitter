const appEl = document.getElementById('app') as HTMLDivElement;
const settingsToggle = document.getElementById('settings-toggle') as HTMLButtonElement;
const settingsPanel = document.getElementById('settings-panel') as HTMLDivElement;
const settingsForm = document.getElementById('settings-form') as HTMLFormElement;
const resetWidthsBtn = document.getElementById('reset-widths') as HTMLButtonElement;
const columnsEl = document.getElementById('columns') as HTMLElement;

const webviews = [
  document.getElementById('wv-0') as WebviewTag,
  document.getElementById('wv-1') as WebviewTag,
  document.getElementById('wv-2') as WebviewTag
];

const DEFAULT_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const MIN_COL_PX = 240;
const DEFAULT_WIDTHS = [1 / 3, 1 / 3, 1 / 3];

let state = {
  urls: ['https://x.com/home', 'https://x.com/home', 'https://x.com/home'],
  widths: [...DEFAULT_WIDTHS]
};

const uaApplied = new WeakSet<WebviewTag>();
const statusNodes: HTMLDivElement[] = [];

function ensureStatusNode(index: number) {
  if (statusNodes[index]) return statusNodes[index];
  const col = columnsEl.querySelector(`.col[data-index=\"${index}\"]`) as HTMLElement;
  const node = document.createElement('div');
  node.className = 'status';
  node.textContent = 'Loading...';
  node.dataset.visible = 'false';
  col.appendChild(node);
  statusNodes[index] = node;
  return node;
}

function setStatus(index: number, text: string | null) {
  const node = ensureStatusNode(index);
  if (!text) {
    node.dataset.visible = 'false';
    return;
  }
  node.textContent = text;
  node.dataset.visible = 'true';
}

function bindWebviewEvents(view: WebviewTag, index: number) {
  view.addEventListener('dom-ready', () => {
    if (!uaApplied.has(view)) {
      uaApplied.add(view);
      view.setUserAgent(DEFAULT_UA);
      const current = view.getURL() || state.urls[index];
      view.loadURL(current);
    }
  });

  view.addEventListener('did-start-loading', () => {
    setStatus(index, 'Loading...');
  });

  view.addEventListener('did-stop-loading', () => {
    setStatus(index, null);
  });

  view.addEventListener('did-fail-load', (_ev: Event) => {
    setStatus(index, 'Failed to load. Check URL or network.');
  });
}

function normalizeUrl(raw: string) {
  const value = raw.trim();
  if (!value) return 'https://x.com/home';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  return `https://${value}`;
}

function applyWidths(widths: number[]) {
  const total = widths[0] + widths[1] + widths[2];
  const w1 = widths[0] / total;
  const w2 = widths[1] / total;
  const w3 = widths[2] / total;
  document.documentElement.style.setProperty('--w1', `${w1}fr`);
  document.documentElement.style.setProperty('--w2', `${w2}fr`);
  document.documentElement.style.setProperty('--w3', `${w3}fr`);
  state.widths = [w1, w2, w3];
}

function applyUrls(urls: string[]) {
  urls.forEach((url, i) => {
    const safe = normalizeUrl(url);
    if (webviews[i].getURL() !== safe) {
      webviews[i].src = safe;
    }
  });
  state.urls = urls.map(normalizeUrl);
}

function setSettingsOpen(open: boolean) {
  appEl.dataset.settings = open ? 'open' : 'closed';
  settingsPanel.hidden = !open;
}

function loadSettingsIntoForm() {
  (settingsForm.elements.namedItem('url0') as HTMLInputElement).value = state.urls[0];
  (settingsForm.elements.namedItem('url1') as HTMLInputElement).value = state.urls[1];
  (settingsForm.elements.namedItem('url2') as HTMLInputElement).value = state.urls[2];
}

async function bootstrap() {
  const loaded = await window.api.getSettings();
  if (loaded?.urls) state.urls = loaded.urls.map(normalizeUrl);
  if (loaded?.widths) state.widths = loaded.widths;

  applyWidths(state.widths);
  webviews.forEach((view, index) => bindWebviewEvents(view, index));
  applyUrls(state.urls);
  loadSettingsIntoForm();
}

function clampWidthPair(totalWidth: number, left: number, right: number) {
  const minFrac = MIN_COL_PX / totalWidth;
  let l = left;
  let r = right;
  const total = l + r;

  if (l < minFrac) l = minFrac;
  if (r < minFrac) r = minFrac;

  if (l + r > total) {
    const overflow = l + r - total;
    if (l > r) l -= overflow;
    else r -= overflow;
  }

  return [l, r] as const;
}

function startDrag(handleIndex: number, startX: number) {
  const totalWidth = columnsEl.clientWidth;
  const startWidths = [...state.widths];

  function onMove(ev: MouseEvent) {
    const dx = ev.clientX - startX;
    const delta = dx / totalWidth;

    if (handleIndex === 0) {
      let w1 = startWidths[0] + delta;
      let w2 = startWidths[1] - delta;
      [w1, w2] = clampWidthPair(totalWidth, w1, w2);
      applyWidths([w1, w2, startWidths[2]]);
    } else {
      let w2 = startWidths[1] + delta;
      let w3 = startWidths[2] - delta;
      [w2, w3] = clampWidthPair(totalWidth, w2, w3);
      applyWidths([startWidths[0], w2, w3]);
    }
  }

  async function onUp() {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    await window.api.setSettings({ urls: state.urls, widths: state.widths });
  }

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

settingsToggle.addEventListener('click', () => {
  const open = appEl.dataset.settings !== 'open';
  setSettingsOpen(open);
});

settingsForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const url0 = (settingsForm.elements.namedItem('url0') as HTMLInputElement).value;
  const url1 = (settingsForm.elements.namedItem('url1') as HTMLInputElement).value;
  const url2 = (settingsForm.elements.namedItem('url2') as HTMLInputElement).value;

  const nextUrls = [normalizeUrl(url0), normalizeUrl(url1), normalizeUrl(url2)];
  state.urls = nextUrls;
  applyUrls(nextUrls);
  await window.api.setSettings({ urls: state.urls, widths: state.widths });
  setSettingsOpen(false);
});

resetWidthsBtn.addEventListener('click', async () => {
  applyWidths([...DEFAULT_WIDTHS]);
  await window.api.setSettings({ urls: state.urls, widths: state.widths });
});

columnsEl.querySelectorAll('.handle').forEach((handle) => {
  (handle as HTMLElement).addEventListener('mousedown', (ev) => {
    const index = Number((handle as HTMLElement).dataset.index || '0');
    const mouseEvent = ev as MouseEvent;
    startDrag(index, mouseEvent.clientX);
  });
});

bootstrap();
