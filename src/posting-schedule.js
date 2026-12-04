const postingZone = '+07:00';
const postingOffset = 7 * 60 * 60 * 1000;
const postingDefaults = { count: 3, start: '09:00', end: '19:00', days: [1, 2, 3, 4, 5], reminder: 15 };

function postingNow(date = new Date()) {
  return new Date(date.getTime() + postingOffset).toISOString().slice(0, 16);
}

function shiftPostingDay(day, offset) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function postingWeekday(day) {
  return new Date(day + 'T12:00:00Z').getUTCDay() || 7;
}

function postingMinute(time) {
  if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function postingTime(minutes) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

function calculatePostingTimes(count, start, end) {
  const first = postingMinute(start);
  const last = postingMinute(end);
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(first) || !Number.isInteger(last)
    || last < first || count > last - first + 1) {
    throw new Error('Hãy chọn số video và khoảng giờ đủ để mỗi video có một phút riêng.');
  }
  if (count === 1) return [start];
  return Array.from({ length: count }, (_, index) => postingTime(
    first + Math.round(index * (last - first) / (count - 1)),
  ));
}

function validatePostingSchedule(input) {
  const count = Number(input.count);
  const { start, end } = input;
  const suggested = calculatePostingTimes(count, start, end);
  if (!Array.isArray(input.days) || !input.days.length
    || input.days.some(day => !Number.isInteger(day) || day < 1 || day > 7)) {
    throw new Error('Hãy chọn ít nhất một ngày đăng trong tuần.');
  }
  const days = [...new Set(input.days)].sort((a, b) => a - b);
  const reminder = Number(input.reminder);
  if (!Number.isInteger(reminder) || reminder < -1 || reminder >= 24 * 60) {
    throw new Error('Thời gian nhắc không hợp lệ.');
  }
  const custom = Boolean(input.custom);
  const times = custom ? input.times : suggested;
  if (!Array.isArray(times) || times.length !== count || new Set(times).size !== count
    || times.some(time => !Number.isInteger(postingMinute(time)) || time < start || time > end)) {
    throw new Error('Nhập đủ các giờ khác nhau trong khoảng đã chọn.');
  }
  return { count, start, end, days, times: [...times].sort(), custom, reminder };
}

function isPostingSlot(schedule, scheduledFor) {
  if (!schedule || typeof scheduledFor !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(scheduledFor)) {
    return false;
  }
  const [day, time] = scheduledFor.split('T');
  const parsed = new Date(day + 'T12:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
    && schedule.days.includes(postingWeekday(day)) && schedule.times.includes(time);
}

function postingCapacity(schedule, projects, channelId, day) {
  if (!schedule) return 0;
  const count = projects.filter(project =>
    project.channelId === channelId && project.scheduledFor?.slice(0, 10) === day,
  ).length;
  return Math.max(0, schedule.count - count);
}

function keepsPostingDay(project, channelId, day) {
  return Boolean(project && project.channelId === channelId && project.scheduledFor?.slice(0, 10) === day);
}

function shouldRemind(scheduledFor, reminder, now = Date.now()) {
  if (!scheduledFor || reminder < 0) return false;
  const remaining = Date.parse(scheduledFor + postingZone) - now;
  return reminder === 0 ? remaining <= 0 && remaining > -60_000 : remaining >= 0 && remaining <= reminder * 60_000;
}

if (typeof module !== 'undefined') {
  module.exports = {
    postingDefaults, postingNow, shiftPostingDay, postingWeekday, calculatePostingTimes,
    validatePostingSchedule, isPostingSlot, postingCapacity, keepsPostingDay, shouldRemind,
  };
}
