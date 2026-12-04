const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { fileFields: fields, contentTypes, typeOf, localDate } = require('./catalog.js');

const statuses = ['working', 'queued', 'published'];
const defaultChannels = ['KOC A', 'KOC B', 'Store A', 'Store B'];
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
    throw new Error(field.label + ' hỗ trợ: ' + field.extensions.map(ext => '.' + ext).join(', ') + '.');
  }
}

function projectDate(value, defaultToday) {
  if (!value) return defaultToday ? localDate() : '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)
    || localDate(new Date(value + 'T12:00:00')) !== value || value > localDate()) {
    throw new Error('Ngày hoàn thành hoặc ngày đăng tải không hợp lệ hoặc nằm trong tương lai.');
  }
  return value;
}

function tiktokPostUrl(value) {
  const url = URL.parse(value);
  if (url?.protocol === 'https:' && !url.username && !url.password && !url.port) {
    const mainDomain = ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com'].includes(url.hostname);
    const shortDomain = ['vm.tiktok.com', 'vt.tiktok.com'].includes(url.hostname);
    if ((mainDomain && /^\/(?:@[^/]+\/video\/\d+|t\/[a-z0-9_-]+)\/?$/i.test(url.pathname))
      || (shortDomain && /^\/[a-z0-9_-]+\/?$/i.test(url.pathname))) {
      return url.href;
    }
  }
  throw new Error('Hãy dán link video TikTok hoặc link chia sẻ do TikTok cung cấp.');
}

function normalizeAccount(value) {
  const account = String(value ?? '').trim().replace(/^@/, '').toLowerCase();
  if (account && !/^[a-z0-9._]{1,24}$/.test(account)) {
    throw new Error('Nhập tên tài khoản TikTok, tối đa 24 ký tự, gồm chữ, số, dấu chấm hoặc gạch dưới.');
  }
  return account;
}

function findChannel(id) {
  return state.channels.find(channel => channel.id === id);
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
  state.channels ??= defaultChannels.map(name => ({
    id: name.toLowerCase().replace(' ', '-'), name, account: '', archived: false,
  }));
  // Normalize single source and relative links from older profiles.
  for (const project of state.projects) {
    project.type = typeOf(project);
    project.channelId ??= '';
    for (const [key, field] of Object.entries(fields)) {
      const value = project.files[key];
      const absolute = filename => state.folder && !path.isAbsolute(filename)
        ? path.resolve(state.folder, filename)
        : filename;
      if (field.multiple) {
        project.files[key] = (Array.isArray(value) ? value : [value]).filter(Boolean).map(absolute);
      } else {
        project.files[key] = value ? absolute(value) : '';
      }
    }
  }

  handle('state:load', () => state);
  handle('channel:save', async (_event, input) => {
    const name = String(input.name ?? '').trim().normalize('NFC');
    if (!name || name.length > 60) throw new Error('Tên kênh cần từ 1 đến 60 ký tự.');
    const account = normalizeAccount(input.account);
    const previous = findChannel(input.id);
    if (input.id && !previous) throw new Error('Không tìm thấy kênh.');
    const others = state.channels.filter(channel => channel.id !== input.id);
    if (others.some(channel => channel.name.toLocaleLowerCase('vi') === name.toLocaleLowerCase('vi'))) {
      throw new Error('Tên kênh này đã được sử dụng.');
    }
    if (account && others.some(channel => channel.account === account)) {
      throw new Error('Tài khoản TikTok này đã được gán cho một kênh.');
    }
    const channel = { id: previous?.id ?? randomUUID(), name, account, archived: previous?.archived ?? false };
    if (input.matchAccount && (!account || channel.archived)) {
      throw new Error('Cần có tài khoản TikTok và kênh đang hoạt động để gán dự án cũ.');
    }
    const channels = previous
      ? state.channels.map(item => item.id === channel.id ? channel : item)
      : [...state.channels, channel];
    const projects = input.matchAccount
      ? state.projects.map(project => !project.channelId && project.account === account
        ? { ...project, channelId: channel.id }
        : project)
      : state.projects;
    await persist({ ...state, channels, projects });
    return state;
  });
  handle('channel:archive', async (_event, id, archived) => {
    if (!findChannel(id)) throw new Error('Không tìm thấy kênh.');
    const channels = state.channels.map(channel => channel.id === id ? { ...channel, archived: Boolean(archived) } : channel);
    await persist({ ...state, channels });
    return state;
  });
  handle('channel:delete', async (event, id) => {
    const channel = findChannel(id);
    if (!channel) throw new Error('Không tìm thấy kênh.');
    if (state.projects.some(project => project.channelId === id)) {
      throw new Error('Kênh có dự án. Hãy lưu trữ kênh hoặc chuyển các dự án trước khi xóa.');
    }
    const answer = await dialog.showMessageBox(windowOf(event), {
      type: 'warning',
      message: 'Xóa kênh ' + channel.name + '?',
      buttons: ['Hủy', 'Xóa kênh'],
      defaultId: 0,
      cancelId: 0,
    });
    if (answer.response === 1) {
      await persist({ ...state, channels: state.channels.filter(item => item.id !== id) });
    }
    return state;
  });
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
      title: 'Chọn ' + field.label.toLowerCase(),
      buttonLabel: 'Gắn tệp',
      defaultPath: state.folder || app.getPath('documents'),
      properties: field.multiple ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: [
        { name: field.label, extensions: field.extensions },
        { name: 'Tất cả tệp', extensions: ['*'] },
      ],
    });
    if (result.canceled) return null;
    for (const filename of result.filePaths) {
      validateExtension(filename, field);
      await verifyFile(filename);
    }
    return field.multiple ? result.filePaths : result.filePaths[0];
  });
  handle('file:reveal', async (_event, id, key, filename) => {
    const project = state.projects.find(item => item.id === id);
    if (!Object.hasOwn(fields, key) || !project) return;
    const value = project.files[key];
    const target = fields[key].multiple ? value.find(file => file === filename) : value;
    if (!target) return;
    await verifyFile(target);
    shell.showItemInFolder(target);
  });
  handle('project:open-studio', async (_event, id) => {
    const project = state.projects.find(item => item.id === id);
    if (project?.status !== 'queued') throw new Error('Dự án cần ở trạng thái Chờ đăng tải.');
    if (!project.files.final) throw new Error('Hãy gắn video hoàn thiện trước khi mở TikTok Studio.');
    await verifyFile(project.files.final);
    await shell.openExternal('https://www.tiktok.com/tiktokstudio/upload');
  });
  handle('project:open-post', async (_event, id) => {
    const project = state.projects.find(item => item.id === id);
    if (project?.status !== 'published' || !project.postUrl) return;
    await shell.openExternal(tiktokPostUrl(project.postUrl));
  });
  handle('project:save', async (_event, input) => {
    const title = String(input.title ?? '').trim();
    if (!title || title.length > 120) throw new Error('Tên dự án cần từ 1 đến 120 ký tự.');
    if (!statuses.includes(input.status)) throw new Error('Trạng thái không hợp lệ.');
    const previous = state.projects.find(project => project.id === input.id);
    if (input.id && !previous) throw new Error('Không tìm thấy dự án.');
    if (!Object.hasOwn(contentTypes, input.type)) throw new Error('Loại nội dung không hợp lệ.');
    const account = normalizeAccount(input.account);
    const channelId = input.channelId ?? previous?.channelId ?? '';
    const channel = findChannel(channelId);
    if (channelId && (!channel || (channel.archived && channelId !== previous?.channelId))) {
      throw new Error('Hãy chọn một kênh đang hoạt động.');
    }
    const link = String(input.postUrl ?? '').trim();
    const postUrl = input.status === 'published' && link ? tiktokPostUrl(link) : '';
    if (input.status === 'published' && !postUrl && (previous?.status !== 'published' || previous.postUrl)) {
      throw new Error('Hãy nhập link bài TikTok để xác nhận đã đăng.');
    }
    const files = {};
    for (const [key, field] of Object.entries(fields)) {
      const value = input.files?.[key];
      if (field.multiple) {
        if (!Array.isArray(value)) throw new Error('Danh sách video gốc không hợp lệ.');
        const paths = [...new Set(value)];
        const oldPaths = new Set(previous?.files[key]);
        for (const filename of paths.filter(file => !oldPaths.has(file))) {
          validateExtension(filename, field);
          await verifyFile(filename);
        }
        files[key] = paths;
      } else {
        const filename = value || '';
        if (filename && filename !== previous?.files[key]) {
          validateExtension(filename, field);
          await verifyFile(filename);
        }
        files[key] = filename;
      }
    }
    const completedOn = input.status === 'working' ? '' : projectDate(
      input.completedOn, !previous || previous.status === 'working',
    );
    const publishedOn = input.status !== 'published' ? '' : projectDate(
      input.publishedOn, previous?.status !== 'published',
    );
    if (completedOn && publishedOn && publishedOn < completedOn) {
      throw new Error('Ngày đăng tải phải bằng hoặc sau ngày hoàn thành.');
    }
    const timestamp = new Date().toISOString();
    const project = {
      id: previous?.id ?? randomUUID(),
      title,
      status: input.status,
      type: input.type,
      account,
      channelId,
      completedOn,
      publishedOn,
      postUrl,
      content: String(input.content ?? ''),
      product: String(input.product ?? '').trim(),
      productName: String(input.productName ?? '').trim(),
      productReference: String(input.productReference ?? '').trim(),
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
