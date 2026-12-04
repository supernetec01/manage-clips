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
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4M8 15h2m4 0h2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
const statuses = {
  all: { label: 'Tất cả dự án', icon: 'layers' },
  working: { label: 'Chưa xong', icon: 'clock' },
  queued: { label: 'Chờ đăng tải', icon: 'upload' },
  published: { label: 'Đã đăng tải', icon: 'check' },
};
const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });
const editor = byId('editor');
const channelEditor = byId('channel-editor');
const publishEditor = byId('publish-editor');
let editingChannel;
let publishingProject;
let state = { folder: '', projects: [], channels: [] };
let filter = 'all';
let draft;
let activeView = 'projects';
const views = {
  channels: { panel: 'channels-view', button: 'manage-channels', label: 'Kênh' },
  projects: { panel: 'project-view', button: 'all-projects', label: 'Dự án' },
  queue: { panel: 'queue-view', button: 'posting-queue', label: 'Hàng chờ đăng' },
  calendar: { panel: 'calendar-view', button: 'posting-calendar', label: 'Lịch đăng' },
  report: { panel: 'report-view', button: 'weekly-report', label: 'Báo cáo tuần' },
};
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

function channelFor(id) {
  return state.channels.find(channel => channel.id === id);
}

function channelLabel(channel) {
  return channel ? channel.name + (channel.archived ? ' (đã lưu trữ)' : '') : 'Chưa gán kênh';
}

function setChannelFilter(id) {
  const select = byId(id);
  const selected = select.selectedIndex < 0 ? '*' : select.value;
  select.replaceChildren(new Option('Tất cả kênh', '*'), new Option('Chưa gán kênh', ''),
    ...state.channels.map(channel => new Option(channelLabel(channel), channel.id)));
  select.value = selected === '*' || !selected || channelFor(selected) ? selected : '*';
  return select.value;
}

function effectiveAccount(project) {
  return channelFor(project.channelId)?.account || project.account || '';
}

function render() {
  const stats = byId('stats');
  const filters = byId('filters');
  const focusedStatus = document.activeElement?.dataset.status;
  const focusInStats = stats.contains(document.activeElement);
  stats.replaceChildren();
  filters.replaceChildren();
  const typeFilter = byId('type-filter').value;
  const channelFilter = setChannelFilter('channel-filter');
  const projects = state.projects.filter(project =>
    (typeFilter === 'all' || project.type === typeFilter)
    && (channelFilter === '*' || project.channelId === channelFilter),
  );
  for (const [key, status] of Object.entries(statuses)) {
    const count = key === 'all' ? projects.length : projects.filter(p => p.status === key).length;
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
  const matches = projects.filter(project =>
    (filter === 'all' || project.status === filter)
    && [project.title, project.caption, project.content, project.account, project.product, project.productName,
      project.productReference, project.postUrl, channelFor(project.channelId)?.name, effectiveAccount(project), ...Object.values(project.files).flat()]
      .some(value => value?.toLocaleLowerCase('vi').includes(query)),
  );
  const finalVideos = new Map();
  for (const project of state.projects) {
    const key = finalVideoKey(project.files.final);
    if (!key) continue;
    if (!finalVideos.has(key)) finalVideos.set(key, []);
    finalVideos.get(key).push(project);
  }
  byId('projects').replaceChildren(...matches.map(project => projectRow(project, finalVideos)));
  byId('result-count').textContent = String(matches.length);
  byId('footer-count').textContent = matches.length + ' / ' + state.projects.length + ' dự án';
  const empty = byId('empty');
  empty.hidden = matches.length > 0;
  const firstProject = !state.projects.length && !query && filter === 'all' && typeFilter === 'all' && channelFilter === '*';
  byId('empty-title').textContent = firstProject ? 'Chưa có dự án nào' : 'Không tìm thấy dự án';
  byId('empty-description').textContent = firstProject
    ? 'Thêm dự án đầu tiên để tập hợp tệp nguồn và theo dõi tiến độ.'
    : 'Đổi bộ lọc hoặc thử từ khóa khác.';
  byId('empty-action').textContent = firstProject ? 'Thêm dự án' : 'Xóa bộ lọc';
  byId('empty-action').onclick = firstProject ? () => openEditor() : resetFilters;
  if (activeView === 'report') renderReport();
  if (activeView === 'queue') renderQueue();
  if (activeView === 'channels') renderChannels();
  if (activeView === 'calendar') renderCalendar();
}

function projectTitleCell(project) {
  const projectCell = element('td');
  const projectButton = button(project.title, 'project-title', () => openEditor(project));
  projectButton.title = project.title;
  projectCell.append(projectButton, element('span', 'project-type ' + project.type, contentTypes[project.type].label));
  const channel = element('span', 'project-channel', channelLabel(channelFor(project.channelId)));
  channel.title = channel.textContent;
  projectCell.append(channel);
  const scheduled = project.scheduledFor;
  projectCell.append(element('span', 'project-planned ' + (scheduled ? 'scheduled' : 'unscheduled'),
    scheduled ? 'Đã lên lịch · ' + scheduledLabel(scheduled) : 'Chưa lên lịch'));
  return projectCell;
}

function copyCaptionButton(project, compact = false) {
  const copy = button('', 'file-link caption-link', () => attempt(async () => {
    await navigator.clipboard.writeText(project.caption);
    showMessage('Đã sao chép caption.');
  }), 'copy');
  copy.append(element('span', '', compact ? 'Sao chép' : project.caption));
  copy.title = 'Sao chép caption';
  copy.setAttribute('aria-label', 'Sao chép caption của ' + project.title);
  return copy;
}

function projectRow(project, finalVideos) {
  const row = element('tr');
  row.append(projectTitleCell(project));
  const statusCell = element('td');
  const status = element('select', 'badge status-select ' + project.status);
  status.dataset.projectId = project.id;
  status.setAttribute('aria-label', 'Trạng thái của ' + project.title);
  for (const key of ['working', 'queued', 'published']) status.append(new Option(statuses[key].label, key));
  status.value = project.status;
  status.addEventListener('change', () => {
    const selected = status.value;
    status.value = project.status;
    if (selected === 'published') {
      confirmPosting(project);
    } else {
      attempt(async () => {
        const keepFocus = document.activeElement === status;
        await changeProjectStatus(project, selected);
        if (keepFocus) {
          const next = [...document.querySelectorAll('.status-select')].find(item => item.dataset.projectId === project.id);
          (next || byId('filters').querySelector('[aria-pressed="true"]'))?.focus();
        }
      }, status);
    }
  });
  statusCell.append(status);
  if (project.status === 'published' && project.postUrl) {
    const post = button('Xem bài TikTok', 'file-link published-link', () => attempt(() => api.openPost(project.id)), 'external');
    post.setAttribute('aria-label', 'Xem bài TikTok của ' + project.title);
    statusCell.append(post);
  }
  row.append(statusCell);

  for (const [key, field] of Object.entries(fileFields)) {
    const cell = element('td');
    const files = project.files[key];
    if (contentTypes[project.type].files.includes(key) && (field.multiple ? files.length : files)) {
      if (field.multiple && files.length > 1) {
        cell.append(button(files.length + ' tệp', 'file-link', () => openEditor(project, key), 'layers'));
      } else {
        cell.append(fileLocationButton(project.id, key, field.multiple ? files[0] : files));
        if (key === 'final') {
          const conflicts = finalVideos.get(finalVideoKey(files)).filter(other => other.id !== project.id);
          if (conflicts.length) {
            const names = conflicts.map(other => other.title);
            const warning = element('span', 'duplicate-final', 'Trùng với: ' + names.join(', '));
            warning.title = warning.textContent;
            cell.append(warning);
          }
        }
      }
    } else {
      cell.append(element('span', 'missing', '—'));
    }
    row.append(cell);
  }

  const textCell = element('td');
  if (project.caption?.trim()) textCell.append(copyCaptionButton(project));
  if (project.type === 'affiliate' && (project.productName || project.product)) {
    const product = element('span', 'project-product', project.productName || project.product);
    product.title = [project.productName, project.product, project.productReference].filter(Boolean).join(' · ');
    textCell.append(product);
  }
  if (!textCell.hasChildNodes()) textCell.append(element('span', 'missing', '—'));
  row.append(textCell);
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
  byId('type-filter').value = 'all';
  byId('channel-filter').value = '*';
  applyFilter('all');
}

async function chooseFolder() {
  state = await api.chooseFolder();
  render();
}

function openEditor(project, focusField, options = {}) {
  const selectedType = byId('type-filter').value;
  draft = project
    ? { ...project, files: { ...project.files } }
    : { files: { source: [] }, status: 'working', type: selectedType === 'all' ? 'translation' : selectedType };
  byId('editor-title').textContent = project ? 'Chỉnh sửa dự án' : 'Dự án mới';
  byId('project-title').value = draft.title ?? '';
  byId('project-status').value = draft.status;
  byId('project-type').value = draft.type;
  const selectedChannel = options.channelId || byId('channel-filter').value;
  const channel = channelFor(selectedChannel);
  const channelId = project ? project.channelId : channel && !channel.archived ? channel.id : '';
  const channelSelect = byId('project-channel');
  channelSelect.replaceChildren(new Option('Chưa gán kênh', ''),
    ...state.channels.filter(item => !item.archived || item.id === channelId)
      .map(item => new Option(channelLabel(item), item.id)));
  channelSelect.value = channelFor(channelId) ? channelId : '';
  updateProjectAccountLabel();
  byId('project-caption').value = draft.caption ?? '';
  byId('project-account').value = draft.account ? '@' + draft.account : '';
  byId('project-post-url').value = draft.postUrl ?? '';
  byId('project-content').value = draft.content ?? '';
  byId('project-product').value = draft.product ?? '';
  byId('project-product-name').value = draft.productName ?? '';
  byId('project-product-reference').value = draft.productReference ?? '';
  byId('completed-on').value = draft.completedOn ?? '';
  byId('published-on').value = draft.publishedOn ?? '';
  byId('completed-on').max = localDate();
  byId('published-on').max = localDate();
  renderDateFields();
  initializeProjectBooking(project?.scheduledFor || options.scheduledFor);
  byId('form-error').hidden = true;
  renderTypeFields();
  editor.showModal();
  if (focusField) byId('file-fields').querySelector('[data-field="' + focusField + '"]').focus();
  if (options.focusSchedule) byId('project-schedule').scrollIntoView({ block: 'nearest' });
}

function updateProjectAccountLabel() {
  const account = channelFor(byId('project-channel').value)?.account;
  byId('project-account-label').textContent = account
    ? 'Tài khoản dự phòng (kênh dùng @' + account + ')'
    : 'Tài khoản TikTok dự kiến';
}

function renderTypeFields() {
  byId('content-field').hidden = draft.type !== 'store';
  byId('product-field').hidden = draft.type !== 'affiliate';
  renderFileFields();
}

function renderDateFields() {
  const status = byId('project-status').value;
  byId('completed-field').hidden = status === 'working';
  byId('published-field').hidden = status !== 'published';
  byId('post-link-field').hidden = status !== 'published';
  byId('project-post-url').disabled = status !== 'published';
}

function fileLocationButton(id, key, filepath) {
  const link = button('', 'file-link', () => attempt(() => api.revealFile(id, key, filepath)), fileFields[key].icon);
  link.append(element('span', '', basename(filepath)));
  link.title = 'Mở vị trí · ' + filepath;
  return link;
}

function renderFileFields() {
  const container = byId('file-fields');
  const saved = state.projects.find(project => project.id === draft.id);
  container.replaceChildren();
  for (const key of contentTypes[draft.type].files) {
    const field = fileFields[key];
    const label = draft.type === 'store' && key === 'source' ? 'Source gốc' : field.label;
    const filepath = draft.files[key];
    const files = field.multiple ? filepath : filepath ? [filepath] : [];
    const row = element('div', 'file-field');
    const glyph = element('span', 'field-icon');
    glyph.innerHTML = icon(field.icon);
    const details = element('div', 'file-details');
    const formats = field.extensions.slice(0, 3).map(ext => '.' + ext).join(', ') + (field.extensions.length > 3 ? '…' : '');
    const description = files.length ? files.length + ' tệp đã gắn' : formats;
    details.append(element('strong', '', label), element('span', '', description));
    const chooseLabel = field.multiple ? 'Thêm tệp' : filepath ? 'Đổi tệp' : 'Chọn tệp';
    const focusButton = () => container.querySelector('[data-field="' + key + '"]').focus();
    const pick = button(chooseLabel, 'button secondary compact', () => attempt(async () => {
      byId('form-error').hidden = true;
      const currentDraft = draft;
      const selected = await api.chooseFile(key, currentDraft.id);
      if (selected && editor.open && draft === currentDraft) {
        draft.files[key] = field.multiple ? [...new Set([...draft.files[key], ...selected])] : selected;
        renderFileFields();
        focusButton();
      }
    }, pick));
    pick.dataset.field = key;
    pick.setAttribute('aria-label', chooseLabel + ' · ' + label);
    row.append(glyph, details, pick);
    container.append(row);
    if (!files.length) continue;

    const list = element('ul', 'source-list');
    for (const file of files) {
      const item = element('li');
      const alreadySaved = field.multiple ? saved?.files[key].includes(file) : saved?.files[key] === file;
      const display = alreadySaved ? fileLocationButton(saved.id, key, file) : element('span', 'filename', basename(file));
      display.title = file;
      const remove = button('', 'icon-button', () => {
        draft.files[key] = field.multiple ? draft.files[key].filter(value => value !== file) : '';
        byId('form-error').hidden = true;
        renderFileFields();
        focusButton();
      }, 'x');
      remove.setAttribute('aria-label', 'Bỏ liên kết ' + basename(file));
      item.append(display, remove);
      list.append(item);
    }
    container.append(list);
  }
}

function showView(view) {
  activeView = view;
  for (const [key, entry] of Object.entries(views)) {
    byId(entry.panel).hidden = key !== view;
    byId(entry.button).classList.toggle('active', key === view);
    byId(entry.button).setAttribute('aria-current', key === view ? 'page' : 'false');
  }
  byId('view-label').textContent = views[view].label;
  if (view === 'report') renderReport();
  if (view === 'queue') renderQueue();
  if (view === 'channels') renderChannels();
  if (view === 'calendar') renderCalendar();
  window.scrollTo(0, 0);
}

function renderChannels() {
  byId('channel-count').textContent = String(state.channels.length);
  byId('channels-empty').hidden = state.channels.length > 0;
  byId('channel-list').replaceChildren(...state.channels.map(channel => {
    const row = element('tr');
    const name = element('td');
    const projects = state.projects.filter(project => project.channelId === channel.id).length;
    name.append(button(channel.name, 'project-title', () => openChannelEditor(channel)));
    const projectCell = element('td');
    const viewProjects = button(String(projects) + ' dự án', 'file-link', () => {
      byId('search').value = '';
      byId('type-filter').value = 'all';
      byId('channel-filter').value = channel.id;
      showView('projects');
      applyFilter('all');
    });
    projectCell.append(viewProjects);
    const status = element('td');
    status.append(element('span', 'badge ' + (channel.archived ? 'working' : 'published'),
      channel.archived ? 'Đã lưu trữ' : 'Đang hoạt động'));
    const actions = element('div', 'queue-actions');
    actions.append(button('Sửa', 'button secondary compact', () => openChannelEditor(channel)));
    const archive = button(channel.archived ? 'Khôi phục' : 'Lưu trữ', 'button secondary compact', () => attempt(async () => {
      state = await api.archiveChannel(channel.id, !channel.archived);
      render();
    }, archive));
    actions.append(archive);
    if (!projects) {
      const remove = button('Xóa', 'button secondary compact danger-button', () => attempt(async () => {
        state = await api.deleteChannel(channel.id);
        render();
      }, remove));
      actions.append(remove);
    }
    const actionCell = element('td');
    actionCell.append(actions);
    row.append(name, element('td', '', channel.account ? '@' + channel.account : 'Chưa chọn'),
      projectCell, status, actionCell);
    return row;
  }));
}

function openChannelEditor(channel) {
  editingChannel = channel;
  byId('channel-title').textContent = channel ? 'Sửa kênh' : 'Thêm kênh';
  byId('channel-name').value = channel?.name ?? '';
  byId('channel-account').value = channel?.account ? '@' + channel.account : '';
  byId('channel-match').checked = false;
  byId('channel-error').hidden = true;
  updateChannelMatch();
  channelEditor.showModal();
}

function updateChannelMatch() {
  byId('channel-match-label').hidden = Boolean(editingChannel?.archived);
  byId('channel-match').disabled = Boolean(editingChannel?.archived) || !byId('channel-account').value.trim();
}

async function saveChannel(event) {
  event.preventDefault();
  const save = byId('channel-save');
  const error = byId('channel-error');
  save.disabled = true;
  error.hidden = true;
  try {
    const match = byId('channel-match');
    state = await api.saveChannel({
      id: editingChannel?.id,
      name: byId('channel-name').value,
      account: byId('channel-account').value,
      matchAccount: match.checked && !match.disabled,
    });
    channelEditor.close();
    render();
    showMessage('Đã lưu kênh.');
  } catch (failure) {
    error.textContent = errorMessage(failure);
    error.hidden = false;
  } finally {
    save.disabled = false;
  }
}

function confirmPosting(project) {
  publishingProject = project;
  byId('publish-project').textContent = project.title;
  byId('publish-link').value = '';
  byId('publish-date').value = localDate();
  byId('publish-completed').value = project.completedOn || (project.status === 'working' ? localDate() : '');
  byId('publish-date').max = localDate();
  byId('publish-completed').max = localDate();
  byId('publish-error').hidden = true;
  publishEditor.showModal();
}

async function changeProjectStatus(project, status, details = {}) {
  state = await api.changeStatus(project.id, { ...details, status, expectedStatus: project.status });
  render();
  if (state.projects.find(item => item.id === project.id)?.status === status) {
    showMessage('Đã cập nhật trạng thái.');
  }
}

async function savePublishedStatus(event) {
  event.preventDefault();
  const save = byId('publish-save');
  const alert = byId('publish-error');
  save.disabled = true;
  alert.hidden = true;
  try {
    await changeProjectStatus(publishingProject, 'published', {
      postUrl: byId('publish-link').value,
      completedOn: byId('publish-completed').value,
      publishedOn: byId('publish-date').value,
    });
    publishEditor.close();
  } catch (error) {
    alert.textContent = errorMessage(error);
    alert.hidden = false;
  } finally {
    save.disabled = false;
  }
}

function queueRow(project) {
  const row = element('tr');
  const handle = effectiveAccount(project);
  const account = element('td', '', handle ? '@' + handle : 'Chưa chọn');
  const final = element('td');
  final.append(project.files.final
    ? fileLocationButton(project.id, 'final', project.files.final)
    : element('span', 'missing', 'Chưa gắn video'));
  const caption = element('td');
  caption.append(project.caption?.trim()
    ? copyCaptionButton(project, true)
    : element('span', 'missing', 'Chưa có caption'));
  const action = element('td');
  const controls = element('div', 'queue-actions');
  const studio = button('Mở Studio', 'button secondary compact', () =>
    attempt(() => api.openStudio(project.id), studio), 'external');
  studio.disabled = !project.files.final;
  if (studio.disabled) studio.title = 'Cần gắn video hoàn thiện';
  controls.append(studio, button('Xác nhận đã đăng', 'button primary compact', () => confirmPosting(project)));
  action.append(controls);
  row.append(projectTitleCell(project), account, final, caption, action);
  return row;
}

function renderQueue() {
  const channelId = setChannelFilter('queue-channel');
  const queue = state.projects.filter(project =>
    project.status === 'queued' && (channelId === '*' || project.channelId === channelId),
  ).sort((a, b) => (a.scheduledFor || 'z').localeCompare(b.scheduledFor || 'z'));
  const filter = byId('queue-account');
  const account = filter.selectedIndex < 0 ? '*' : filter.value;
  const accounts = [...new Set(queue.map(effectiveAccount))].sort((a, b) => a.localeCompare(b, 'vi'));
  filter.replaceChildren(new Option('Tất cả tài khoản', '*'), ...accounts.map(value =>
    new Option(value ? '@' + value : 'Chưa chọn tài khoản', value),
  ));
  filter.value = accounts.includes(account) ? account : '*';
  const matches = filter.value === '*' ? queue : queue.filter(project => effectiveAccount(project) === filter.value);
  byId('queue-count').textContent = String(matches.length);
  byId('queue-projects').replaceChildren(...matches.map(queueRow));
  byId('queue-empty').hidden = matches.length > 0;
  byId('queue-empty-detail').textContent = channelId === '*'
    ? 'Chuyển dự án sang Chờ đăng tải để đưa vào hàng chờ.'
    : 'Chọn một kênh khác hoặc chuyển dự án của kênh này sang Chờ đăng tải.';
}

function displayDay(value) {
  return value ? dateFormat.format(new Date(value + 'T12:00:00')) : '—';
}

function renderReport() {
  const { start, end } = calendarWeek(byId('report-date').value || localDate());
  byId('week-range').textContent = displayDay(start) + ' – ' + displayDay(end) + ' · Thứ Hai đến Chủ nhật';
  const inWeek = date => Boolean(date && date >= start && date <= end);
  const weekly = state.projects.filter(project => inWeek(project.completedOn) || inWeek(project.publishedOn));
  const summaryRow = (label, projects) => {
    const row = element('tr');
    const heading = element('th', '', label);
    heading.scope = 'row';
    row.append(heading,
      element('td', '', String(projects.filter(project => inWeek(project.completedOn)).length)),
      element('td', '', String(projects.filter(project => inWeek(project.publishedOn)).length)),
    );
    return row;
  };
  byId('report-summary').replaceChildren(...Object.entries(contentTypes).map(([key, type]) =>
    summaryRow(type.label, weekly.filter(project => project.type === key)),
  ));
  byId('report-channels').replaceChildren(
    ...state.channels.map(channel => summaryRow(channelLabel(channel),
      weekly.filter(project => project.channelId === channel.id))),
    summaryRow('Chưa gán kênh', weekly.filter(project => !project.channelId)),
  );
  byId('weekly-completed').textContent = weekly.filter(project => inWeek(project.completedOn)).length;
  byId('weekly-published').textContent = weekly.filter(project => inWeek(project.publishedOn)).length;

  const missingDates = state.projects.filter(project =>
    (project.status !== 'working' && !project.completedOn) || (project.status === 'published' && !project.publishedOn),
  ).length;
  byId('report-note').hidden = missingDates === 0;
  byId('report-note').textContent = missingDates + ' dự án còn thiếu ngày. Bổ sung ngày trong dự án để tính vào cột tương ứng.';
  byId('report-empty').hidden = weekly.length > 0;
  byId('report-details').replaceChildren(...weekly.map(project => {
    const row = element('tr');
    const title = element('td');
    title.append(button(project.title, 'project-title', () => openEditor(project)));
    row.append(title, element('td', '', channelLabel(channelFor(project.channelId))),
      element('td', '', contentTypes[project.type].label),
      element('td', '', displayDay(project.completedOn)), element('td', '', displayDay(project.publishedOn)));
    return row;
  }));
}

async function saveProject(event) {
  event.preventDefault();
  const save = byId('save-project');
  const errorLabel = byId('form-error');
  save.disabled = true;
  errorLabel.hidden = true;
  try {
    const editing = Boolean(draft.id);
    const scheduledFor = postingSlotFrom('project-book-day', 'project-book-time');
    state = await api.saveProject({
      ...draft,
      title: byId('project-title').value,
      status: byId('project-status').value,
      caption: byId('project-caption').value,
      content: byId('project-content').value,
      product: byId('project-product').value,
      productName: byId('project-product-name').value,
      productReference: byId('project-product-reference').value,
      account: byId('project-account').value,
      channelId: byId('project-channel').value,
      scheduledFor,
      postUrl: byId('project-post-url').value,
      completedOn: byId('completed-on').value,
      publishedOn: byId('published-on').value,
    });
    if (activeView === 'calendar' && scheduledFor) calendarDay = scheduledFor.slice(0, 10);
    editor.close();
    render();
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
for (const [key, type] of Object.entries(contentTypes)) {
  byId('type-filter').append(new Option(type.label, key));
  byId('project-type').append(new Option(type.label, key));
}
byId('project-type').addEventListener('change', event => {
  draft.type = event.currentTarget.value;
  renderTypeFields();
});
function updatePostingDates() {
  const status = byId('project-status').value;
  if (status !== 'working' && (!draft.id || draft.status === 'working') && !byId('completed-on').value) {
    byId('completed-on').value = localDate();
  }
  if (status === 'published' && draft.status !== 'published' && !byId('published-on').value) {
    byId('published-on').value = localDate();
  }
  renderDateFields();
  updateProjectBooking();
}
byId('project-status').addEventListener('change', updatePostingDates);
byId('type-filter').addEventListener('change', render);
for (const [view, entry] of Object.entries(views)) {
  byId(entry.button).addEventListener('click', () => showView(view));
}
byId('queue-account').addEventListener('change', renderQueue);
byId('queue-channel').addEventListener('change', renderQueue);
byId('channel-filter').addEventListener('change', render);
byId('project-channel').addEventListener('change', () => {
  updateProjectAccountLabel();
  updateProjectBooking();
});
byId('new-channel').addEventListener('click', () => openChannelEditor());
byId('channel-close').addEventListener('click', () => channelEditor.close());
byId('channel-cancel').addEventListener('click', () => channelEditor.close());
byId('channel-account').addEventListener('input', updateChannelMatch);
byId('channel-form').addEventListener('submit', saveChannel);
byId('report-date').value = localDate();
byId('report-date').addEventListener('change', renderReport);
byId('current-week').addEventListener('click', () => {
  byId('report-date').value = localDate();
  renderReport();
});
byId('new-project').addEventListener('click', () => openEditor());
byId('search').addEventListener('input', render);
byId('choose-folder').addEventListener('click', event => attempt(chooseFolder, event.currentTarget));
byId('manage-folder').addEventListener('click', () => {
  if (activeView !== 'projects') showView('projects');
  byId('choose-folder').scrollIntoView({ block: 'nearest' });
  byId('choose-folder').focus();
});
byId('open-folder').addEventListener('click', event => attempt(() => api.openFolder(), event.currentTarget));
byId('close-editor').addEventListener('click', () => editor.close());
byId('cancel-editor').addEventListener('click', () => editor.close());
byId('project-form').addEventListener('submit', saveProject);
byId('publish-close').addEventListener('click', () => publishEditor.close());
byId('publish-cancel').addEventListener('click', () => publishEditor.close());
byId('publish-form').addEventListener('submit', savePublishedStatus);
initializePostingCalendar();

attempt(async () => {
  state = await api.load();
  render();
});
