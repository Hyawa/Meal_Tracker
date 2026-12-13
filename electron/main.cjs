const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  dialog,
  ipcMain,
  nativeImage,
  shell,
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');

const APP_ID = 'com.mealtracker.app';
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
const MAX_TIMEOUT = 2_147_483_647; // limite do setTimeout do Node (~24,8 dias)

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Tray | null} */
let tray = null;
let isQuitting = false;

/** @type {Map<number, ReturnType<typeof setTimeout>>} */
const reminderTimers = new Map();

app.setAppUserModelId(APP_ID);

function resourcePath(...segments) {
  // Em dev: <projeto>/resources. Empacotado: app.asar/resources
  return path.join(__dirname, '..', 'resources', ...segments);
}

function windowIcon() {
  const iconPath = resourcePath('electron-icon.png');
  return fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : undefined;
}

function showWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function showNotification({ title, body }) {
  if (!Notification.isSupported()) return false;
  const notification = new Notification({
    title: title || 'Registrador de Refeições',
    body: body || '',
    icon: windowIcon(),
    timeoutType: 'default',
  });
  notification.on('click', showWindow);
  notification.show();
  return true;
}

function clearReminder(id) {
  const timer = reminderTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    reminderTimers.delete(id);
  }
}

function clearAllReminders() {
  for (const timer of reminderTimers.values()) clearTimeout(timer);
  reminderTimers.clear();
}

function registerIpc() {
  ipcMain.handle('notifications:check-permission', () =>
    Notification.isSupported() ? 'granted' : 'unsupported',
  );

  ipcMain.handle('notifications:schedule', (_event, items) => {
    const scheduled = [];
    if (!Array.isArray(items)) return scheduled;

    for (const item of items) {
      const id = Number(item?.id);
      const at = new Date(item?.at).getTime();
      if (!Number.isFinite(id) || !Number.isFinite(at)) continue;

      const delay = at - Date.now();
      if (delay <= 0 || delay > MAX_TIMEOUT) continue;

      clearReminder(id);
      const timer = setTimeout(() => {
        reminderTimers.delete(id);
        showNotification(item);
      }, delay);
      reminderTimers.set(id, timer);
      scheduled.push(id);
    }

    return scheduled;
  });

  ipcMain.handle('notifications:cancel', (_event, ids) => {
    if (!Array.isArray(ids)) return;
    for (const id of ids) clearReminder(Number(id));
  });

  ipcMain.handle('notifications:cancel-all', () => {
    clearAllReminders();
  });

  ipcMain.handle('notifications:show', (_event, payload) =>
    showNotification({ title: payload?.title, body: payload?.body }),
  );

  ipcMain.handle('file:save', async (_event, payload) => {
    const filename = typeof payload?.filename === 'string' ? payload.filename : 'export.txt';
    const content = typeof payload?.content === 'string' ? payload.content : '';
    const extension = path.extname(filename).replace('.', '') || 'txt';

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow ?? undefined, {
      title: 'Salvar exportação',
      defaultPath: path.join(app.getPath('documents'), filename),
      filters: [
        { name: extension.toUpperCase(), extensions: [extension] },
        { name: 'Todos os arquivos', extensions: ['*'] },
      ],
    });

    if (canceled || !filePath) return 'cancelled';

    try {
      await fsp.writeFile(filePath, content, 'utf8');
      return 'saved';
    } catch (error) {
      console.error('Falha ao salvar arquivo.', error);
      return 'failed';
    }
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'Arquivo',
      submenu: [isMac ? { role: 'close' } : { role: 'quit', label: 'Sair' }],
    },
    {
      label: 'Editar',
      submenu: [
        { role: 'undo', label: 'Desfazer' },
        { role: 'redo', label: 'Refazer' },
        { type: 'separator' },
        { role: 'cut', label: 'Recortar' },
        { role: 'copy', label: 'Copiar' },
        { role: 'paste', label: 'Colar' },
        { role: 'selectAll', label: 'Selecionar tudo' },
      ],
    },
    {
      label: 'Exibir',
      submenu: [
        { role: 'reload', label: 'Recarregar' },
        { role: 'resetZoom', label: 'Zoom normal' },
        { role: 'zoomIn', label: 'Ampliar' },
        { role: 'zoomOut', label: 'Reduzir' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Tela cheia' },
        { role: 'toggleDevTools', label: 'Ferramentas de desenvolvimento' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 860,
    minWidth: 360,
    minHeight: 560,
    show: false,
    backgroundColor: '#faf7f2',
    title: 'Registrador de Refeições',
    icon: windowIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  mainWindow.on('close', (event) => {
    if (isQuitting || !tray) return;
    event.preventDefault();
    mainWindow?.hide();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isDevServer = Boolean(DEV_SERVER_URL) && url.startsWith(DEV_SERVER_URL);
    const isLocalFile = url.startsWith('file://');
    if (isDevServer || isLocalFile) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) void shell.openExternal(url);
  });

  if (DEV_SERVER_URL) {
    void mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function createTray() {
  const trayIconPath = resourcePath('tray.png');
  if (!fs.existsSync(trayIconPath)) {
    console.warn('Ícone da bandeja não encontrado em', trayIconPath);
    return;
  }

  try {
    // No Windows o tray fica melhor com 16px; no macOS/Linux 22–32px funcionam bem.
    const trayIcon = nativeImage
      .createFromPath(trayIconPath)
      .resize({ width: process.platform === 'darwin' ? 22 : 16 });

    tray = new Tray(trayIcon);
    tray.setToolTip('Registrador de Refeições');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: 'Abrir', click: showWindow },
        {
          label: 'Enviar notificação de teste',
          click: () =>
            showNotification({
              title: 'Lembrete de teste',
              body: 'É assim que o aviso de refeição vai aparecer.',
            }),
        },
        { type: 'separator' },
        {
          label: 'Sair',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ]),
    );
    tray.on('click', showWindow);
    tray.on('double-click', showWindow);
  } catch (error) {
    // Sem bandeja, fechar a janela encerra o app (comportamento padrão).
    console.error('Não foi possível criar o ícone da bandeja.', error);
    tray = null;
  }
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());

  app.whenReady().then(() => {
    registerIpc();
    buildMenu();
    createWindow();
    createTray();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else showWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    clearAllReminders();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !tray) app.quit();
  });
}
