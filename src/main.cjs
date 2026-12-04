const { app, BrowserWindow, Notification, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const { fileFields: fields, contentTypes, typeOf, finalVideoKey, localDate } = require('./catalog.js');
const { postingNow, isPostingSlot, validatePostingSchedule, postingCapacity, keepsPostingDay, shouldRemind } = require('./posting-schedule.js');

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

function verifyUniqueFinal(filename, projectId) {
  const key = finalVideoKey(path.normalize(filename));
  const other = state.projects.find(project => project.id !== projectId && project.files.final
    && finalVideoKey(path.normalize(project.files.final)) === key);
  if (other) throw new Error('Video hoàn thiện này đang được dùng trong dự án “' + other.title + '”. Hãy chọn tệp khác.');
}

async function pickerFolder() {
  for (const folder of [state.recentFolder, state.folder]) {
    if (folder && (await fs.stat(folder).catch(() => null))?.isDirectory()) return folder;
  }
  return app.getPath('documents');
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

function publicationFields(input, previous) {
  const status = input.status;
  if (!statuses.includes(status)) throw new Error('Trạng thái không hợp lệ.');
  const link = String(input.postUrl ?? '').trim();
  const postUrl = status === 'published' && link ? tiktokPostUrl(link) : '';
  if (status === 'published' && !postUrl && (previous?.status !== 'published' || previous.postUrl)) {
    throw new Error('Hãy nhập link bài TikTok để xác nhận đã đăng.');
  }
  const completedOn = status === 'working' ? '' : projectDate(
    input.completedOn, !previous || previous.status === 'working',
  );
  const publishedOn = status !== 'published' ? '' : projectDate(
    input.publishedOn, previous?.status !== 'published',
  );
  if (completedOn && publishedOn && publishedOn < completedOn) {
    throw new Error('Ngày đăng tải phải bằng hoặc sau ngày hoàn thành.');
  }
  return { status, completedOn, publishedOn, postUrl };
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

function verifyScheduledFor(scheduledFor, channel, status, previous) {
  if (!scheduledFor) return '';
  if (scheduledFor === previous?.scheduledFor && channel?.id === previous.channelId) return scheduledFor;
  if (!channel || channel.archived || !isPostingSlot(channel.schedule, scheduledFor)) {
    throw new Error('Hãy chọn một khung giờ trong lịch của kênh đang hoạt động.');
  }
  if (status === 'published') throw new Error('Video đã đăng không thể gán vào khung mới.');
  if (scheduledFor <= postingNow()) throw new Error('Khung giờ này đã qua. Hãy chọn giờ khác.');
  if (state.projects.some(project =>
    project.id !== previous?.id && project.channelId === channel.id && project.scheduledFor === scheduledFor,
  )) {
    throw new Error('Khung giờ này đã có video. Hãy chọn giờ khác.');
  }
  const day = scheduledFor.slice(0, 10);
  if (!keepsPostingDay(previous, channel.id, day) && !postingCapacity(channel.schedule, state.projects, channel.id, day)) {
    throw new Error('Kênh đã đủ số video dự kiến trong ngày này. Hãy chọn ngày khác.');
  }
  return scheduledFor;
}

function startPostingReminders() {
  if (!Notification.isSupported()) return;
  const reminded = new Set();
  const check = () => {
    const now = Date.now();
    const upcoming = new Set();
    for (const project of state.projects) {
      const channel = findChannel(project.channelId);
      if (!channel?.schedule || channel.archived || project.status === 'published'
        || !shouldRemind(project.scheduledFor, channel.schedule.reminder, now)) continue;
      const key = project.id + '/' + project.scheduledFor;
      upcoming.add(key);
      if (reminded.has(key)) continue;
      const notice = new Notification({
        title: 'Lịch đăng · ' + channel.name,
        body: project.scheduledFor.slice(11) + ' · ' + project.title
          + (project.status === 'working' ? ' (Chưa xong)' : ''),
      });
      notice.on('click', () => {
        const window = BrowserWindow.getAllWindows()[0];
        if (window?.isMinimized()) window.restore();
        window?.focus();
      });
      notice.show();
      reminded.add(key);
    }
    for (const key of reminded) if (!upcoming.has(key)) reminded.delete(key);
  };
  check();
  setInterval(check, 15_000).unref();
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
    const channel = { ...previous, id: previous?.id ?? randomUUID(), name, account, archived: previous?.archived ?? false };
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
  handle('channel:schedule', async (_event, id, input) => {
    const channel = findChannel(id);
    if (!channel || channel.archived) throw new Error('Hãy chọn một kênh đang hoạt động.');
    const schedule = validatePostingSchedule(input);
    const channels = state.channels.map(item => item.id === id ? { ...item, schedule } : item);
    await persist({ ...state, channels });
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
    if (folder === state.folder && !state.recentFolder) return state;
    await persist({ ...state, folder, recentFolder: '' });
    return state;
  });
  handle('folder:open', async () => {
    if (!state.folder) return;
    const error = await shell.openPath(state.folder);
    if (error) throw new Error('Không mở được thư mục mặc định. Hãy kiểm tra đường dẫn hoặc chọn thư mục khác.');
  });
  handle('file:choose', async (event, key, projectId) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Loại tệp không hợp lệ.');
    const field = fields[key];
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: 'Chọn ' + field.label.toLowerCase(),
      buttonLabel: 'Gắn tệp',
      defaultPath: await pickerFolder(),
      properties: field.multiple ? ['openFile', 'multiSelections'] : ['openFile'],
      filters: [
        { name: field.label, extensions: field.extensions },
        { name: 'Tất cả tệp', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePaths.length) return null;
    for (const filename of result.filePaths) {
      validateExtension(filename, field);
      await verifyFile(filename);
      if (key === 'final') verifyUniqueFinal(filename, projectId);
    }
    const recentFolder = path.dirname(result.filePaths[0]);
    if (recentFolder !== state.recentFolder) await persist({ ...state, recentFolder });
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
  handle('project:schedule', async (_event, id, channelId, slot) => {
    const project = state.projects.find(item => item.id === id);
    if (!project || project.channelId !== channelId) throw new Error('Hãy chọn một dự án của kênh này.');
    if (!slot || project.status === 'published') throw new Error('Hãy chọn khung giờ cho một dự án chưa đăng.');
    if (project.scheduledFor) throw new Error('Dự án đã lên lịch. Hãy mở dự án nếu muốn đổi khung giờ.');
    const scheduledFor = verifyScheduledFor(slot, findChannel(channelId), project.status, project);
    const projects = state.projects.map(item => item.id === id
      ? { ...item, scheduledFor, updatedAt: new Date().toISOString() }
      : item);
    await persist({ ...state, projects });
    return state;
  });
  handle('project:status', async (event, id, input) => {
    const previous = state.projects.find(project => project.id === id);
    if (!previous) throw new Error('Không tìm thấy dự án.');
    if (previous.status !== input.expectedStatus) throw new Error('Trạng thái đã thay đổi. Hãy chọn lại.');
    if (previous.status === input.status) return state;
    const publication = publicationFields({ completedOn: previous.completedOn, ...input }, previous);
    if (previous.status === 'published' && (previous.postUrl || previous.publishedOn)) {
      const answer = await dialog.showMessageBox(windowOf(event), {
        type: 'warning',
        message: 'Đổi trạng thái của video đã đăng?',
        detail: 'Link và ngày đăng đã lưu sẽ được bỏ khỏi dự án.',
        buttons: ['Hủy', 'Đổi trạng thái'],
        defaultId: 0,
        cancelId: 0,
      });
      if (answer.response !== 1) return state;
    }
    const projects = state.projects.map(project => project.id === id
      ? { ...previous, ...publication, updatedAt: new Date().toISOString() }
      : project);
    await persist({ ...state, projects });
    return state;
  });
  handle('project:save', async (_event, input) => {
    const title = String(input.title ?? '').trim();
    if (!title || title.length > 120) throw new Error('Tên dự án cần từ 1 đến 120 ký tự.');
    const previous = state.projects.find(project => project.id === input.id);
    if (input.id && !previous) throw new Error('Không tìm thấy dự án.');
    if (!Object.hasOwn(contentTypes, input.type)) throw new Error('Loại nội dung không hợp lệ.');
    const account = normalizeAccount(input.account);
    const channelId = input.channelId ?? previous?.channelId ?? '';
    const channel = findChannel(channelId);
    if (channelId && (!channel || (channel.archived && channelId !== previous?.channelId))) {
      throw new Error('Hãy chọn một kênh đang hoạt động.');
    }
    const scheduledFor = verifyScheduledFor(input.scheduledFor ?? previous?.scheduledFor, channel, input.status, previous);
    const publication = publicationFields(input, previous);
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
          if (key === 'final') verifyUniqueFinal(filename, previous?.id);
        }
        files[key] = filename;
      }
    }
    const timestamp = new Date().toISOString();
    const project = {
      id: previous?.id ?? randomUUID(),
      title,
      ...publication,
      type: input.type,
      account,
      channelId,
      scheduledFor,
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
  startPostingReminders();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

// Preserve the existing profile and projects after renaming the app.
app.setPath('userData', path.join(app.getPath('appData'), 'Clipdesk'));
if (process.platform === 'win32') app.setAppUserModelId('com.supernetec01.cachvumanage');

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
