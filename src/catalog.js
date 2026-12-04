const videoExtensions = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v'];
const fileFields = {
  source: { label: 'Video gốc', icon: 'film', extensions: videoExtensions, multiple: true },
  audio: { label: 'Âm thanh', icon: 'audio', extensions: ['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'aiff'] },
  subtitle: { label: 'Bản dịch tiếng Việt', icon: 'subtitle', extensions: ['srt'] },
  final: { label: 'Video hoàn thiện', icon: 'film', extensions: videoExtensions },
};

const contentTypes = {
  translation: { label: 'Dịch phim', files: ['source', 'audio', 'subtitle', 'final'] },
  store: { label: 'TikTok Store', files: ['source', 'audio', 'final'] },
  affiliate: { label: 'TikTok Affiliate', files: ['final'] },
};

function typeOf(project) {
  return Object.hasOwn(contentTypes, project.type) ? project.type : 'translation';
}

function finalVideoKey(filename) {
  if (!filename) return '';
  if (!/^(?:[a-z]:[\\/]|[\\/]{2})/i.test(filename)) return filename;
  return filename.replaceAll('\\', '/').replace(/^\/\/\?\/UNC\//i, '//')
    .replace(/^\/\/\?\//, '').toLowerCase();
}

function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

function calendarWeek(day) {
  // Use local noon so calendar arithmetic stays on the intended day around DST changes.
  const start = new Date(day + 'T12:00:00');
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start: localDate(start), end: localDate(end) };
}

if (typeof module !== 'undefined') {
  module.exports = { fileFields, contentTypes, typeOf, finalVideoKey, localDate, calendarWeek };
}
