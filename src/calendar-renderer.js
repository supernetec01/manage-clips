const weekdays = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
let calendarDay = postingNow().slice(0, 10);
let settingsChannelId;
let bookingChannelId;

function calendarChannel() {
  return channelFor(byId('calendar-channel').value);
}

function scheduledLabel(value) {
  return value ? displayDay(value.slice(0, 10)) + ' · ' + value.slice(11) : '';
}

function channelBookings(channelId) {
  return new Map(state.projects.filter(project => project.channelId === channelId && project.scheduledFor)
    .map(project => [project.scheduledFor, project]));
}

function dayTimes(channel, day) {
  return channel?.schedule?.days.includes(postingWeekday(day)) ? channel.schedule.times : [];
}

function findNextSlot(channel, firstDay) {
  if (!channel?.schedule || channel.archived) return '';
  const now = postingNow();
  const booked = channelBookings(channel.id);
  let day = firstDay < now.slice(0, 10) ? now.slice(0, 10) : firstDay;
  // Every block of seven days has a slot, so each unavailable block consumes a booking.
  for (let i = 0; i < (booked.size + 2) * 7; i++) {
    const time = postingCapacity(channel.schedule, state.projects, channel.id, day)
      ? dayTimes(channel, day).find(time => day + 'T' + time > now && !booked.has(day + 'T' + time))
      : '';
    if (time) return day + 'T' + time;
    day = shiftPostingDay(day, 1);
  }
  return '';
}

function fillPostingSlots(select, channel, day, projectId, selected, allowStored = '') {
  const configured = dayTimes(channel, day);
  const times = [...configured];
  if (allowStored && !times.includes(allowStored)) times.push(allowStored);
  const booked = channel ? channelBookings(channel.id) : new Map();
  const project = state.projects.find(item => item.id === projectId);
  const atCapacity = !keepsPostingDay(project, channel?.id, day)
    && !postingCapacity(channel?.schedule, state.projects, channel?.id, day);
  const now = postingNow();
  select.replaceChildren(new Option('Chưa chọn giờ', ''));
  for (const time of times.sort()) {
    const slot = day + 'T' + time;
    const existing = booked.get(slot);
    const occupied = existing && existing.id !== projectId;
    const past = slot <= now;
    const invalid = Boolean(occupied || past || !channel || channel.archived || !configured.includes(time) || atCapacity);
    const option = new Option(time + (occupied ? ' · Đã gán' : past ? ' · Đã qua' : atCapacity ? ' · Đủ mục tiêu' : ''), time);
    // Preserve a pending edit so a channel/date change cannot silently clear a booking.
    if (time === allowStored && invalid && existing?.id !== projectId) option.text += ' · Cần chọn lại';
    option.disabled = invalid && time !== allowStored;
    select.append(option);
  }
  select.value = [...select.options].some(option => option.value === selected && !option.disabled) ? selected : '';
}

function updateProjectBooking(selected = byId('project-book-time').value) {
  const channel = channelFor(byId('project-channel').value);
  const day = byId('project-book-day');
  const time = byId('project-book-time');
  const published = byId('project-status').value === 'published';
  const existing = draft?.scheduledFor || '';
  const current = day.value && selected ? selected : '';
  fillPostingSlots(time, channel, day.value, draft?.id, current, current);
  const editable = Boolean(channel?.schedule && !channel.archived) || Boolean(existing);
  day.disabled = published || !editable;
  time.disabled = published || !editable;
  byId('suggest-project-slot').disabled = published || !channel?.schedule || channel.archived;
  byId('clear-project-slot').hidden = !time.value;
  byId('project-schedule-hint').textContent = published
    ? 'Giữ giờ dự kiến để đối chiếu với ngày đăng thực tế.'
    : channel?.schedule && !channel.archived
      ? 'Giờ Việt Nam (UTC+7). Chọn ngày rồi chọn một khung trống.'
      : 'Chọn kênh đang hoạt động đã cài khung giờ để lên lịch.';
}

function initializeProjectBooking(value = '') {
  byId('project-book-day').value = value ? value.slice(0, 10) : postingNow().slice(0, 10);
  updateProjectBooking(value.slice(11));
}

function postingSlotFrom(dayId, timeId) {
  const day = byId(dayId).value;
  const time = byId(timeId).value;
  return day && time ? day + 'T' + time : '';
}

function renderCalendar() {
  const channelSelect = byId('calendar-channel');
  const previous = channelSelect.value;
  channelSelect.replaceChildren(...state.channels.map(channel => new Option(channelLabel(channel), channel.id)));
  channelSelect.value = channelFor(previous)?.id
    || state.channels.find(channel => !channel.archived)?.id || state.channels[0]?.id || '';
  const channel = calendarChannel();
  const schedule = channel?.schedule;
  const first = shiftPostingDay(calendarDay, 1 - postingWeekday(calendarDay));
  const last = shiftPostingDay(first, 6);
  const now = postingNow();
  const bookings = channelBookings(channel?.id);
  let available = 0;
  let booked = 0;
  const hasCalendar = Boolean(schedule || bookings.size);
  byId('calendar-settings').disabled = !channel || channel.archived;
  byId('new-booking').disabled = !schedule || channel.archived;
  byId('calendar-week').textContent = displayDay(first) + ' – ' + displayDay(last);
  byId('calendar-goal').textContent = schedule ? schedule.count + ' video' : '—';
  byId('calendar-empty').hidden = hasCalendar;
  byId('calendar-empty-title').textContent = channel ? 'Kênh chưa có khung giờ' : 'Chưa có kênh';
  byId('calendar-empty-detail').textContent = channel
    ? 'Bấm Cài khung giờ để chọn mục tiêu và ngày đăng cho kênh.'
    : 'Thêm kênh trong màn hình Kênh để bắt đầu lên lịch.';
  byId('calendar-days').hidden = !hasCalendar;

  const bookingDays = new Map();
  for (const slot of bookings.keys()) {
    const day = slot.slice(0, 10);
    if (day < first || day > last) continue;
    if (!bookingDays.has(day)) bookingDays.set(day, []);
    bookingDays.get(day).push(slot.slice(11));
  }
  const calendar = byId('calendar-days');
  const focusedSlot = calendar.contains(document.activeElement) ? document.activeElement.dataset.slot : '';
  const scrollLeft = calendar.parentElement.scrollLeft;
  calendar.replaceChildren(...Array.from({ length: 7 }, (_, index) => {
    const day = shiftPostingDay(first, index);
    const capacity = postingCapacity(schedule, state.projects, channel?.id, day);
    let futureOpen = 0;
    const times = [...new Set([...dayTimes(channel, day), ...(bookingDays.get(day) || [])])].sort();
    const column = element('section', 'calendar-day' + (times.length ? '' : ' off'));
    const heading = element('h3', '', weekdays[index]);
    heading.append(element('span', '', displayDay(day)));
    column.append(heading);
    if (!times.length) column.append(element('p', 'calendar-off', 'Nghỉ đăng'));
    for (const time of times) {
      const slot = day + 'T' + time;
      const project = bookings.get(slot);
      const past = slot < now;
      if (project) {
        booked++;
        const overdue = past && project.status !== 'published';
        const status = overdue ? 'Quá giờ đăng' : statuses[project.status].label;
        const item = button('', 'calendar-slot booked',
          () => openEditor(project, '', { focusSchedule: true }));
        item.dataset.slot = slot;
        item.append(element('strong', '', time), element('span', '', project.title),
          element('small', overdue ? 'overdue-label' : '', status));
        item.title = project.title;
        column.append(item);
      } else if (slot > now && !channel?.archived && capacity) {
        futureOpen++;
        const item = button('', 'calendar-slot free', () => openBooking(slot));
        item.dataset.slot = slot;
        item.append(element('strong', '', time), element('span', '', '+ Gán video'));
        item.setAttribute('aria-label', 'Gán video · ' + scheduledLabel(slot));
        column.append(item);
      } else {
        const item = element('div', 'calendar-slot expired');
        const status = channel?.archived ? 'Kênh đã lưu trữ' : slot <= now ? 'Đã qua' : 'Đủ mục tiêu';
        item.append(element('strong', '', time), element('small', '', status));
        column.append(item);
      }
    }
    available += Math.min(capacity, futureOpen);
    return column;
  }));
  calendar.parentElement.scrollLeft = scrollLeft;
  if (focusedSlot) [...calendar.querySelectorAll('button')].find(item => item.dataset.slot === focusedSlot)?.focus();
  byId('calendar-booked').textContent = booked + ' video';
  byId('calendar-free').textContent = available + ' video';
}

function setupScheduleEditor() {
  const channel = calendarChannel();
  if (!channel || channel.archived) return;
  settingsChannelId = channel.id;
  const settings = channel.schedule || postingDefaults;
  byId('schedule-title').textContent = 'Cài khung giờ · ' + channel.name;
  byId('schedule-count').value = settings.count;
  byId('schedule-start').value = settings.start;
  byId('schedule-end').value = settings.end;
  byId('schedule-reminder').value = settings.reminder;
  byId('schedule-custom').checked = Boolean(settings.custom);
  byId('schedule-times').replaceChildren();
  byId('schedule-weekdays').replaceChildren(...weekdays.map((day, index) => {
    const label = element('label', 'weekday-check');
    const input = element('input');
    input.type = 'checkbox';
    input.value = index + 1;
    input.checked = settings.days.includes(index + 1);
    input.setAttribute('aria-label', day);
    label.append(input, element('span', '', index === 6 ? 'CN' : 'T' + (index + 2)));
    return label;
  }));
  byId('schedule-error').hidden = true;
  showTimePreview(settings.times || []);
  byId('schedule-editor').showModal();
}

function settingsFormData() {
  return {
    count: byId('schedule-count').valueAsNumber,
    start: byId('schedule-start').value,
    end: byId('schedule-end').value,
    days: [...byId('schedule-weekdays').querySelectorAll('input:checked')].map(input => Number(input.value)),
    custom: byId('schedule-custom').checked,
    times: [...byId('schedule-times').querySelectorAll('input')].map(input => input.value),
    reminder: Number(byId('schedule-reminder').value),
  };
}

function showTimePreview(previous = settingsFormData().times) {
  const config = settingsFormData();
  const times = byId('schedule-times');
  const hint = byId('schedule-preview-hint');
  const preview = byId('schedule-preview-times');
  times.hidden = !config.custom;
  try {
    const suggested = calculatePostingTimes(config.count, config.start, config.end);
    hint.textContent = 'Chia đều trong khoảng đã chọn.';
    preview.replaceChildren(...suggested.slice(0, 12).map(time => element('span', '', time)));
    if (suggested.length > 12) preview.append(element('span', '', '+' + (suggested.length - 12) + ' khung'));
    if (config.custom) {
      times.replaceChildren(...suggested.map((time, index) => {
        const label = element('label', '', 'Khung ' + (index + 1));
        const input = element('input');
        input.type = 'time';
        input.required = true;
        input.value = previous[index] || time;
        label.append(input);
        return label;
      }));
    }
  } catch (error) {
    hint.textContent = error.message;
    preview.replaceChildren();
  }
  for (const input of times.querySelectorAll('input')) input.disabled = !config.custom;
}

async function saveCalendarForm({ event, dialog, save, error, work, success }) {
  event.preventDefault();
  const control = byId(save);
  const alert = byId(error);
  control.disabled = true;
  alert.hidden = true;
  try {
    state = await work();
    byId(dialog).close();
    render();
    showMessage(success);
  } catch (failure) {
    alert.textContent = errorMessage(failure);
    alert.hidden = false;
  } finally {
    control.disabled = false;
  }
}

function openBooking(slot = '') {
  const channel = calendarChannel();
  if (!channel?.schedule || channel.archived) return;
  bookingChannelId = channel.id;
  slot ||= findNextSlot(channel, calendarDay);
  byId('booking-channel').value = channel.name;
  const projectSelect = byId('booking-project');
  const projects = state.projects.filter(project =>
    project.channelId === channel.id && project.status !== 'published' && !project.scheduledFor,
  );
  projectSelect.replaceChildren(new Option(projects.length ? 'Chọn dự án' : 'Không có dự án chưa lên lịch', ''), ...projects.map(project =>
    new Option(project.title, project.id),
  ));
  projectSelect.disabled = !projects.length;
  projectSelect.required = true;
  byId('booking-day').value = slot ? slot.slice(0, 10) : calendarDay;
  byId('booking-day').min = postingNow().slice(0, 10);
  byId('booking-error').hidden = true;
  updateBooking(slot.slice(11));
  byId('booking-editor').showModal();
}

function updateBooking(selected = byId('booking-time').value) {
  const channel = channelFor(bookingChannelId);
  const project = byId('booking-project');
  const day = byId('booking-day').value;
  const time = byId('booking-time');
  fillPostingSlots(time, channel, day, project.value, selected);
  const available = [...time.options].some(option => option.value && !option.disabled);
  byId('booking-save').disabled = !project.value || !time.value;
  byId('booking-hint').textContent = project.disabled
    ? 'Kênh này đã hết dự án chưa lên lịch. Bạn có thể tạo dự án mới.'
    : available
      ? 'Chọn một dự án chưa lên lịch của kênh này. Giờ Việt Nam (UTC+7).'
      : 'Ngày này không còn khung trống. Hãy chọn ngày khác.';
}

function initializePostingCalendar() {
  byId('calendar-channel').addEventListener('change', renderCalendar);
  byId('previous-calendar-week').addEventListener('click', () => {
    calendarDay = shiftPostingDay(calendarDay, -7);
    renderCalendar();
  });
  byId('next-calendar-week').addEventListener('click', () => {
    calendarDay = shiftPostingDay(calendarDay, 7);
    renderCalendar();
  });
  byId('this-calendar-week').addEventListener('click', () => {
    calendarDay = postingNow().slice(0, 10);
    renderCalendar();
  });
  byId('calendar-settings').addEventListener('click', setupScheduleEditor);
  byId('new-booking').addEventListener('click', () => openBooking());
  for (const id of ['schedule-count', 'schedule-start', 'schedule-end', 'schedule-custom']) {
    byId(id).addEventListener('input', () => {
      byId('schedule-error').hidden = true;
      showTimePreview();
    });
  }
  byId('project-book-day').addEventListener('change', () => updateProjectBooking());
  byId('project-book-time').addEventListener('change', () => {
    byId('clear-project-slot').hidden = !byId('project-book-time').value;
  });
  byId('clear-project-slot').addEventListener('click', () => updateProjectBooking(''));
  byId('suggest-project-slot').addEventListener('click', () => {
    const day = byId('project-book-day');
    const slot = findNextSlot(channelFor(byId('project-channel').value), day.value || postingNow().slice(0, 10));
    if (slot) initializeProjectBooking(slot);
  });
  byId('booking-project').addEventListener('change', () => updateBooking());
  byId('booking-day').addEventListener('change', () => updateBooking());
  byId('booking-time').addEventListener('change', () => updateBooking());
  for (const [dialog, close, cancel] of [
    ['schedule-editor', 'schedule-close', 'schedule-cancel'],
    ['booking-editor', 'booking-close', 'booking-cancel'],
  ]) {
    byId(close).addEventListener('click', () => byId(dialog).close());
    byId(cancel).addEventListener('click', () => byId(dialog).close());
  }
  byId('schedule-form').addEventListener('submit', event => saveCalendarForm({
    event, dialog: 'schedule-editor', save: 'schedule-save', error: 'schedule-error',
    work: () => api.saveSchedule(settingsChannelId, settingsFormData()), success: 'Đã lưu khung giờ.',
  }));
  byId('booking-form').addEventListener('submit', event => saveCalendarForm({
    event, dialog: 'booking-editor', save: 'booking-save', error: 'booking-error',
    work: async () => {
      const slot = postingSlotFrom('booking-day', 'booking-time');
      const next = await api.scheduleProject(byId('booking-project').value, bookingChannelId, slot);
      calendarDay = slot.slice(0, 10);
      return next;
    },
    success: 'Đã cập nhật lịch đăng.',
  }));
  byId('booking-new-project').addEventListener('click', () => {
    const scheduledFor = postingSlotFrom('booking-day', 'booking-time');
    byId('booking-editor').close();
    openEditor(null, '', { channelId: bookingChannelId, scheduledFor, focusSchedule: true });
  });
  setInterval(() => {
    if (activeView === 'calendar' && !document.querySelector('dialog[open]')) renderCalendar();
  }, 60_000);
}
