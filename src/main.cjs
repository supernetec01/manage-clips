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

function inside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative && relative !== '..' && !relative.startsWith('..' + path.sep)
    && !path.isAbsolute(relative);
}

async function resolveFile(folder, relative) {
  if (!folder) throw new Error('Hãy chọn thư mục chung trước.');
  const outside = 'Tệp phải nằm trong thư mục chung hoặc thư mục con của nó.';
  try {
    const root = await fs.realpath(folder);
    const candidate = path.resolve(root, relative);
    if (!inside(root, candidate)) throw new Error(outside);
    const target = await fs.realpath(candidate);
    if (!inside(root, target)) throw new Error(outside);
    if (!(await fs.stat(target)).isFile()) throw new Error('Hãy chọn một tệp.');
    return candidate;
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
      throw new Error('Không tìm thấy tệp hoặc thư mục chung. Hãy kiểm tra đường dẫn và chọn lại.');
    }
    if (error.code === 'EACCES' || error.code === 'EPERM') {
      throw new Error('Không thể truy cập tệp hoặc thư mục chung. Hãy kiểm tra quyền truy cập.');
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

  handle('state:load', () => state);
  handle('folder:choose', async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: 'Chọn thư mục chứa tệp dự án',
      defaultPath: state.folder || app.getPath('documents'),
      properties: ['openDirectory'],
    });
    if (result.canceled) return state;
    const folder = await fs.realpath(result.filePaths[0]);
    if (folder === state.folder) return state;
    const linked = state.projects.some(project => Object.values(project.files).some(Boolean));
    if (linked) {
      const confirmation = await dialog.showMessageBox(windowOf(event), {
        type: 'question',
        message: 'Đổi thư mục chung?',
        detail: 'Ứng dụng sẽ tìm các tệp đã gắn theo cùng đường dẫn tương đối trong thư mục mới.',
        buttons: ['Hủy', 'Đổi thư mục'],
        cancelId: 0,
        defaultId: 0,
      });
      if (confirmation.response !== 1) return state;
    }
    await persist({ ...state, folder });
    return state;
  });
  handle('folder:open', async () => {
    if (!state.folder) return;
    const error = await shell.openPath(state.folder);
    if (error) throw new Error('Không mở được thư mục chung. Hãy kiểm tra đường dẫn.');
  });
  handle('file:choose', async (event, key, draftFolder) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Loại tệp không hợp lệ.');
    const field = fields[key];
    const folder = state.folder || draftFolder;
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: 'Chọn ' + field.name.toLowerCase(),
      buttonLabel: 'Gắn tệp',
      defaultPath: folder || app.getPath('documents'),
      properties: ['openFile'],
      filters: [
        { name: field.name, extensions: field.extensions },
        { name: 'Tất cả tệp', extensions: ['*'] },
      ],
    });
    if (result.canceled) return null;
    const selected = result.filePaths[0];
    validateExtension(selected, field);
    const base = folder || path.dirname(selected);
    const relative = path.relative(base, selected);
    await resolveFile(base, relative);
    return { folder: base, relative };
  });
  handle('file:reveal', async (_event, id, key) => {
    const project = state.projects.find(item => item.id === id);
    if (!Object.hasOwn(fields, key) || !project?.files[key]) return;
    let target;
    try {
      target = await resolveFile(state.folder, project.files[key]);
    } catch {
      throw new Error('Không tìm thấy tệp trong thư mục chung. Hãy gắn lại tệp nếu đã di chuyển.');
    }
    shell.showItemInFolder(target);
  });
  handle('project:save', async (_event, input) => {
    const title = String(input.title ?? '').trim();
    if (!title || title.length > 120) throw new Error('Tên dự án cần từ 1 đến 120 ký tự.');
    if (!statuses.includes(input.status)) throw new Error('Trạng thái không hợp lệ.');
    const previous = state.projects.find(project => project.id === input.id);
    if (input.id && !previous) throw new Error('Không tìm thấy dự án.');
    const folder = state.folder || input.folder || '';
    const files = {};
    for (const [key, field] of Object.entries(fields)) {
      const relative = input.files?.[key] || '';
      if (relative && relative !== previous?.files[key]) {
        validateExtension(relative, field);
        await resolveFile(folder, relative);
      }
      files[key] = relative;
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
    await persist({ ...state, folder, projects });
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
