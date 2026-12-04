const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculatePostingTimes, validatePostingSchedule, isPostingSlot,
  postingDefaults, postingNow, shiftPostingDay, postingWeekday, postingCapacity, keepsPostingDay, shouldRemind,
} = require('../src/posting-schedule.js');

test('distributes slots evenly, including a single planned post', () => {
  assert.deepEqual(calculatePostingTimes(3, '09:00', '19:00'), ['09:00', '14:00', '19:00']);
  assert.deepEqual(calculatePostingTimes(4, '09:00', '09:10'), ['09:00', '09:03', '09:07', '09:10']);
  assert.deepEqual(calculatePostingTimes(1, '09:00', '09:00'), ['09:00']);
});

test('rejects impossible intervals and noninteger targets', () => {
  for (const args of [[3, '19:00', '09:00'], [3, '09:00', '09:01'], [1.5, '09:00', '19:00'], [1, '24:00', '24:00']]) {
    assert.throws(() => calculatePostingTimes(...args));
  }
});

test('validates and sorts independently edited times and weekdays', () => {
  const schedule = validatePostingSchedule({
    ...postingDefaults, days: [7, 1, 7], custom: true, times: ['19:00', '09:00', '13:05'],
  });
  assert.deepEqual(schedule.times, ['09:00', '13:05', '19:00']);
  assert.deepEqual(schedule.days, [1, 7]);
  assert.throws(() => validatePostingSchedule({ ...postingDefaults, days: [] }));
  assert.throws(() => validatePostingSchedule({ ...postingDefaults, custom: true, times: ['09:00', '09:00', '19:00'] }));
  assert.throws(() => validatePostingSchedule({ ...postingDefaults, custom: true, times: ['08:00', '13:05', '19:00'] }));
});

test('accepts generated slots only for configured days and hours', () => {
  const schedule = validatePostingSchedule(postingDefaults);
  assert.equal(isPostingSlot(schedule, '2026-12-07T14:00'), true);
  assert.equal(isPostingSlot(schedule, '2026-12-07T14:01'), false);
  assert.equal(isPostingSlot(schedule, '2026-12-13T09:00'), false);
  assert.equal(isPostingSlot(schedule, '2027-02-30T09:00'), false);
});

test('uses the Vietnam calendar at UTC midnight, across a year and a leap day', () => {
  assert.equal(postingNow(new Date('2026-12-31T17:00:00Z')), '2027-01-01T00:00');
  assert.equal(shiftPostingDay('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftPostingDay('2028-02-28', 1), '2028-02-29');
  assert.equal(postingWeekday('2026-12-13'), 7);
});

test('retained bookings count toward the daily target after schedule rules change', () => {
  const schedule = validatePostingSchedule({ ...postingDefaults, count: 1 });
  const project = { channelId: 'a', scheduledFor: '2026-12-07T14:00' };
  assert.equal(isPostingSlot(schedule, project.scheduledFor), false);
  assert.equal(postingCapacity(schedule, [project], 'a', '2026-12-07'), 0);
  assert.equal(postingCapacity(schedule, [project], 'b', '2026-12-07'), 1);
  assert.equal(postingCapacity(schedule, [project], 'a', '2026-12-08'), 1);
  assert.equal(keepsPostingDay(project, 'a', '2026-12-07'), true);
});

test('limits reminders to the selected window or the scheduled minute', () => {
  const slot = '2026-12-07T09:00';
  const time = Date.parse('2026-12-07T02:00:00Z');
  assert.equal(shouldRemind(slot, 15, time - 900_000), true);
  assert.equal(shouldRemind(slot, 15, time - 900_001), false);
  assert.equal(shouldRemind(slot, 15, time + 60_000), false);
  assert.equal(shouldRemind(slot, -1, time), false);
  assert.equal(shouldRemind(slot, 0, time - 1), false);
  assert.equal(shouldRemind(slot, 0, time + 59_999), true);
  assert.equal(shouldRemind(slot, 0, time + 60_000), false);
});
