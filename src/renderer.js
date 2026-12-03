const api = window.cachVuManage;
const byId = id => document.getElementById(id);

const icons = {
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  external: '<path d="M13 5h6v6m0-6-8 8M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  audio: '<path d="M3 11v2m4-5v8m5-12v16m5-12v8m4-5v2"/>',
  subtitle: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 12h3m4 0h3M7 15h10"/>',
  edit: '<path d="m14 6 4 4M5 19l4-1 10-10a2.8 2.8 0 0 0-4-4L5 14l-1 5Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
const statuses = {
  all: { label: 'Tất cả dự án', icon: 'layers' },
  working: { label: 'Chưa xong', icon: 'clock' },
  queued: { label: 'Chờ đăng tải', icon: 'upload' },
  published: { label: 'Đã đăng tải', icon: 'check' },
};
const fields = {
  source: { label: 'Video gốc', icon: 'film', formats: '.mp4, .mov, .mkv…' },
  audio: { label: 'Âm thanh gốc', icon: 'audio', formats: '.mp3, .wav, .m4a…' },
  subtitle: { label: 'Bản dịch tiếng Việt', icon: 'subtitle', formats: '.srt' },
  final: { label: 'Video hoàn thiện', icon: 'film', formats: '.mp4, .mov, .mkv…' },
};
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const editor = byId('editor');
let state = { folder: '', projects: [] };
let filter = 'all';
let draft;
let toastTimer;

function icon(name) {
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function button(label, className, action, glyph) {
  const node = element('button', className);
  node.type = 'button';
  if (glyph) node.innerHTML = icon(glyph);
  if (label) node.append(document.createTextNode(label));
  node.addEventListener('click', action);
  return node;
}

function basename(file) {
  return file.split(/[/\\]/).at(-1);
}

function showMessage(message, isError = false) {
  clearTimeout(toastTimer);
  const toast = byId('toast');
  toast.classList.toggle('error', isError);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3900);
}

function errorMessage(error) {
  return error.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '');
}

async function attempt(work, control) {
  if (control) control.disabled = true;
  try {
    await work();
  } catch (error) {
    if (editor.open) {
      byId('form-error').textContent = errorMessage(error);
      byId('form-error').hidden = false;
    } else {
      showMessage(errorMessage(error), true);
    }
  } finally {
    if (control) control.disabled = false;
  }
}

function applyFilter(key) {
  filter = key;
  render();
}

function render() {
  const stats = byId('stats');
  const filters = byId('filters');
  const focusedStatus = document.activeElement?.dataset.status;
  const focusInStats = stats.contains(document.activeElement);
  stats.replaceChildren();
  filters.replaceChildren();
  for (const [key, status] of Object.entries(statuses)) {
    const count = key === 'all' ? state.projects.length : state.projects.filter(p => p.status === key).length;
    const card = button('', 'stat ' + key, () => applyFilter(key));
    card.innerHTML = '<span class="stat-icon">' + icon(status.icon) + '</span>';
    const summary = element('span', 'stat-summary');
    summary.append(element('span', 'stat-label', status.label), element('strong', '', String(count)));
    card.append(summary);
    card.dataset.status = key;
    card.setAttribute('aria-pressed', String(filter === key));
    stats.append(card);

    const tab = button(key === 'all' ? 'Tất cả' : status.label, 'filter', () => applyFilter(key));
    tab.dataset.status = key;
    tab.setAttribute('aria-pressed', String(filter === key));
    filters.append(tab);
  }
  if (focusedStatus) {
    const group = focusInStats ? stats : filters;
    [...group.children].find(item => item.dataset.status === focusedStatus)?.focus();
  }

  const folderPath = byId('folder-path');
  folderPath.textContent = state.folder || 'Chưa chọn thư mục';
  folderPath.title = state.folder;
  byId('open-folder').hidden = !state.folder;
  byId('choose-folder').textContent = state.folder ? 'Đổi thư mục' : 'Chọn thư mục';

  const query = byId('search').value.trim().toLocaleLowerCase('vi');
  const matches = state.projects.filter(project =>
    (filter === 'all' || project.status === filter)
    && [project.title, project.caption, ...Object.values(project.files)]
      .some(value => value.toLocaleLowerCase('vi').includes(query)),
  );
  byId('projects').replaceChildren(...matches.map(projectRow));
  byId('result-count').textContent = String(state.projects.length);
  byId('footer-count').textContent = matches.length + ' / ' + state.projects.length + ' dự án';
  const empty = byId('empty');
  empty.hidden = matches.length > 0;
  const firstProject = !state.projects.length && !query && filter === 'all';
  byId('empty-title').textContent = firstProject ? 'Chưa có dự án nào' : 'Không tìm thấy dự án';
  byId('empty-description').textContent = firstProject
    ? 'Thêm dự án đầu tiên để tập hợp tệp nguồn và theo dõi tiến độ.'
    : 'Đổi bộ lọc hoặc thử từ khóa khác.';
  byId('empty-action').textContent = firstProject ? 'Thêm dự án' : 'Xóa bộ lọc';
  byId('empty-action').onclick = firstProject ? () => openEditor() : resetFilters;
}

function projectRow(project) {
  const row = element('tr');
  const projectCell = element('td');
  const projectButton = button(project.title, 'project-title', () => openEditor(project));
  projectButton.title = project.title;
  projectCell.append(projectButton, element('span', 'project-date', dateFormat.format(new Date(project.updatedAt))));
  row.append(projectCell);

  const statusCell = element('td');
  const badge = element('span', 'badge ' + project.status, statuses[project.status].label);
  badge.prepend(element('span', 'badge-dot'));
  statusCell.append(badge);
  row.append(statusCell);

  for (const [key, field] of Object.entries(fields)) {
    const cell = element('td');
    const file = project.files[key];
    if (file) {
      const link = button('', 'file-link', () => attempt(() => api.revealFile(project.id, key)), field.icon);
      link.append(element('span', '', basename(file)));
      link.title = 'Mở vị trí · ' + file;
      cell.append(link);
    } else {
      cell.append(element('span', 'missing', '—'));
    }
    row.append(cell);
  }

  const captionCell = element('td');
  if (project.caption.trim()) {
    const caption = button('', 'file-link caption-link', () => attempt(async () => {
      await navigator.clipboard.writeText(project.caption);
      showMessage('Đã sao chép caption.');
    }), 'copy');
    caption.append(element('span', '', project.caption));
    caption.title = 'Sao chép caption';
    caption.setAttribute('aria-label', 'Sao chép caption của ' + project.title);
    captionCell.append(caption);
  } else {
    captionCell.append(element('span', 'missing', '—'));
  }
  row.append(captionCell);
  const action = element('td');
  const edit = button('', 'icon-button', () => openEditor(project), 'edit');
  edit.title = 'Chỉnh sửa dự án';
  edit.setAttribute('aria-label', 'Chỉnh sửa ' + project.title);
  action.append(edit);
  row.append(action);
  return row;
}

function resetFilters() {
  byId('search').value = '';
  applyFilter('all');
}

async function chooseFolder() {
  state = await api.chooseFolder();
  render();
}

function openEditor(project) {
  draft = project ? { ...project, files: { ...project.files } } : { files: {}, status: 'working' };
  byId('editor-title').textContent = project ? 'Chỉnh sửa dự án' : 'Dự án mới';
  byId('project-title').value = draft.title ?? '';
  byId('project-status').value = draft.status;
  byId('project-caption').value = draft.caption ?? '';
  byId('form-error').hidden = true;
  renderFileFields();
  editor.showModal();
}

function renderFileFields() {
  const container = byId('file-fields');
  const folder = state.folder || draft.folder;
  const hint = byId('file-hint');
  hint.textContent = folder
    ? 'Chọn tệp trong ' + (basename(folder) || folder) + ' hoặc thư mục con. Bạn có thể bổ sung sau.'
    : 'Nếu chưa có thư mục chung, ứng dụng sẽ dùng thư mục chứa tệp đầu tiên khi bạn lưu dự án.';
  hint.title = folder || '';
  container.replaceChildren();
  for (const [key, field] of Object.entries(fields)) {
    const row = element('div', 'file-field');
    const glyph = element('span', 'field-icon');
    glyph.innerHTML = icon(field.icon);
    const details = element('div', 'file-details');
    const relative = draft.files[key];
    const filename = element('span', '', relative ? basename(relative) : field.formats);
    filename.title = relative || '';
    details.append(element('strong', '', field.label), filename);
    const pick = button(relative ? 'Đổi tệp' : 'Chọn tệp', 'button secondary compact', () => attempt(async () => {
      byId('form-error').hidden = true;
      const file = await api.chooseFile(key, folder);
      if (file !== null) {
        draft.folder = file.folder;
        draft.files[key] = file.relative;
        renderFileFields();
        container.querySelector('[data-field="' + key + '"]').focus();
      }
    }, pick));
    pick.dataset.field = key;
    pick.setAttribute('aria-label', (relative ? 'Đổi ' : 'Chọn ') + field.label);
    row.append(glyph, details, pick);
    if (relative) {
      const remove = button('', 'icon-button', () => {
        delete draft.files[key];
        if (!Object.values(draft.files).some(Boolean)) delete draft.folder;
        byId('form-error').hidden = true;
        renderFileFields();
        container.querySelector('[data-field="' + key + '"]').focus();
      }, 'x');
      remove.setAttribute('aria-label', 'Bỏ liên kết ' + field.label);
      row.append(remove);
    }
    container.append(row);
  }
}

async function saveProject(event) {
  event.preventDefault();
  const save = byId('save-project');
  const errorLabel = byId('form-error');
  save.disabled = true;
  errorLabel.hidden = true;
  try {
    const editing = Boolean(draft.id);
    state = await api.saveProject({
      ...draft,
      title: byId('project-title').value,
      status: byId('project-status').value,
      caption: byId('project-caption').value,
    });
    editor.close();
    resetFilters();
    showMessage(editing ? 'Đã lưu thay đổi.' : 'Đã thêm dự án.');
  } catch (error) {
    errorLabel.textContent = errorMessage(error);
    errorLabel.hidden = false;
  } finally {
    save.disabled = false;
  }
}

for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = icon(node.dataset.icon);
for (const status of ['working', 'queued', 'published']) {
  byId('project-status').append(new Option(statuses[status].label, status));
}
byId('all-projects').addEventListener('click', resetFilters);
byId('new-project').addEventListener('click', () => openEditor());
byId('search').addEventListener('input', render);
byId('choose-folder').addEventListener('click', event => attempt(chooseFolder, event.currentTarget));
byId('manage-folder').addEventListener('click', () => {
  byId('choose-folder').scrollIntoView({ block: 'nearest' });
  byId('choose-folder').focus();
});
byId('open-folder').addEventListener('click', event => attempt(() => api.openFolder(), event.currentTarget));
byId('close-editor').addEventListener('click', () => editor.close());
byId('cancel-editor').addEventListener('click', () => editor.close());
byId('project-form').addEventListener('submit', saveProject);

attempt(async () => {
  state = await api.load();
  render();
});
