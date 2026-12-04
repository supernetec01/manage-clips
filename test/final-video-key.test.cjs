const test = require('node:test');
const assert = require('node:assert/strict');
const { finalVideoKey } = require('../src/catalog.js');

test('recognizes Windows video paths across letter case and separator styles', () => {
  assert.equal(finalVideoKey('D:\\Sản phẩm\\Củ hoa ly Mseed\\Video\\KB05.mp4'),
    finalVideoKey('d:/sản phẩm/Củ hoa ly Mseed/video/KB05.MP4'));
  assert.equal(finalVideoKey('\\\\?\\UNC\\NAS\\Video\\Clip.mp4'),
    finalVideoKey('\\\\nas\\video\\clip.mp4'));
  assert.notEqual(finalVideoKey('D:/Cây/Clip.mp4'), finalVideoKey('E:/Cây/Clip.mp4'));
  assert.notEqual(finalVideoKey('/home/user/clip.mp4'), finalVideoKey('/home/user/Clip.mp4'));
});
