const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const fields = {
  source: { name: 'Video gốc', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'] },
  audio: { name: 'Âm thanh gốc', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'aiff'] },
  subtitle: { name: 'Bản dịch tiếng Việt', extensions: ['srt'] },
  final: { name: 'Video hoàn thiện', extensions: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'] },
};
const statuses = ['working', 'queued', 'published'];
let state;
let queue = Promise.resolve();
let dataPath;

function handle(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    const pending = queue.then(() => handler(event, ...args));
    queue = pending.catch(() => {});
    return pending;
  });
}

async function verifyFile(filename) {
  if (!path.isAbsolute(filename)) throw new Error('Đường dẫn tệp không hợp lệ. Hãy chọn lại tệp.');
  const missing = 'Không tìm thấy tệp tại vị trí đã lưu. Tệp có thể đã bị di chuyển, đổi tên hoặc xóa. Hãy mở dự án để gắn lại tệp.';
  try {
    if (!(await fs.stat(filename)).isFile()) throw new Error(missing);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      throw new Error(missing);
    }
    if (error.code === 'EACCES' || error.code === 'EPERM') {
      throw new Error('Không thể truy cập tệp. Hãy kiểm tra quyền truy cập.');
    }
    throw error;
  }
}

function validateExtension(filename, field) {
  if (typeof filename !== 'string' || !field.extensions.includes(path.extname(filename).slice(1).toLowerCase())) {
    throw new Error(field.name + ' hỗ trợ: ' + field.extensions.map(ext => '.' + ext).join(', ') + '.');
  }
}

async function persist(next) {
  const temporary = dataPath + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temporary, JSON.stringify(next, null, 2), { mode: 0o600 });
    await fs.rename(temporary, dataPath);
    state = next;
  } finally {
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

function windowOf(event) {
  return BrowserWindow.fromWebContents(event.sender);
}

async function start() {
  dataPath = path.join(app.getPath('userData'), 'projects.json');
  await fs.mkdir(path.dirname(dataPath), { recursive: true });
  try {
    state = JSON.parse(await fs.readFile(dataPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { folder: '', projects: [] };
  }
  // Older profiles stored links relative to the selected folder.
  if (state.folder) {
    for (const project of state.projects) {
      for (const [key, filename] of Object.entries(project.files)) {
        if (filename && !path.isAbsolute(filename)) project.files[key] = path.resolve(state.folder, filename);
      }
    }
  }

  handle('state:load', () => state);
  handle('folder:choose', async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: 'Chọn thư mục mở mặc định',
      defaultPath: state.folder || app.getPath('documents'),
      properties: ['openDirectory'],
    });
    if (result.canceled) return state;
    const folder = await fs.realpath(result.filePaths[0]);
    if (folder === state.folder) return state;
    await persist({ ...state, folder });
    return state;
  });
  handle('folder:open', async () => {
    if (!state.folder) return;
    const error = await shell.openPath(state.folder);
    if (error) throw new Error('Không mở được thư mục mặc định. Hãy kiểm tra đường dẫn hoặc chọn thư mục khác.');
  });
  handle('file:choose', async (event, key) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Loại tệp không hợp lệ.');
    const field = fields[key];
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: 'Chọn ' + field.name.toLowerCase(),
      buttonLabel: 'Gắn tệp',
      defaultPath: state.folder || app.getPath('documents'),
      properties: ['openFile'],
      filters: [
        { name: field.name, extensions: field.extensions },
        { name: 'Tất cả tệp', extensions: ['*'] },
      ],
    });
    if (result.canceled) return null;
    const selected = result.filePaths[0];
    validateExtension(selected, field);
    await verifyFile(selected);
    return selected;
  });
  handle('file:reveal', async (_event, id, key) => {
    const project = state.projects.find(item => item.id === id);
    if (!Object.hasOwn(fields, key) || !project?.files[key]) return;
    const target = project.files[key];
    await verifyFile(target);
    shell.showItemInFolder(target);
  });
  handle('project:save', async (_event, input) => {
    const title = String(input.title ?? '').trim();
    if (!title || title.length > 120) throw new Error('Tên dự án cần từ 1 đến 120 ký tự.');
    if (!statuses.includes(input.status)) throw new Error('Trạng thái không hợp lệ.');
    const previous = state.projects.find(project => project.id === input.id);
    if (input.id && !previous) throw new Error('Không tìm thấy dự án.');
    const files = {};
    for (const [key, field] of Object.entries(fields)) {
      const filename = input.files?.[key] || '';
      if (filename && filename !== previous?.files[key]) {
        validateExtension(filename, field);
        await verifyFile(filename);
      }
      files[key] = filename;
    }
    const timestamp = new Date().toISOString();
    const project = {
      id: previous?.id ?? randomUUID(),
      title,
      status: input.status,
      caption: String(input.caption ?? ''),
      files,
      createdAt: previous?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };
    const projects = previous
      ? state.projects.map(item => item.id === project.id ? project : item)
      : [project, ...state.projects];
    await persist({ ...state, projects });
    return state;
  });

  function createWindow() {
    const window = new BrowserWindow({
      width: 1440,
      height: 940,
      minWidth: 850,
      minHeight: 560,
      autoHideMenuBar: true,
      backgroundColor: '#f8f9fc',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', event => event.preventDefault());
    window.loadFile(path.join(__dirname, 'index.html'));
  }

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

// Preserve the existing profile and projects after renaming the app.
app.setPath('userData', path.join(app.getPath('appData'), 'Clipdesk'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox('Không thể khởi động Cách Vũ Manage', error.message);
    app.quit();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
