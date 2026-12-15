import test from 'node:test';
import assert from 'node:assert/strict';
import { artworkContentBounds, stripArtworkBounds } from '../src/decks/artwork.js';

function art(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4);
  return { data, width, height };
}
test('hero artwork removes uniform white borders while retaining the full illustration', () => {
  assert.deepEqual(artworkContentBounds(art(40, 40, (x, y) => x < 2 || x >= 38 || y < 2 || y >= 38
    ? [255,255,255,255] : [30,110,80,255])), {left:2,top:2,width:36,height:36});
});
test('portrait art with broad white side margins is cropped before cover sizing', () => {
  assert.deepEqual(artworkContentBounds(art(40,40,(x,y)=>x<6 || x>=34 || y<2 || y>=38
    ? [255,255,255,255] : [30,110,80,255])), {left:6,top:2,width:28,height:36});
});
test('bright details and broad white scenery are not mistaken for a narrow image border', () => {
  for (const fixture of [art(40, 40, (x,y) => y < 20 ? [255,255,255,255] : [30,110,80,255]),
    art(40,40,(x,y) => x===0 && y!==20 ? [255,255,255,255] : [30,110,80,255])]) {
    assert.deepEqual(artworkContentBounds(fixture),{left:0,top:0,width:40,height:40});
  }
});
test('full artwork follows compressed white pixels past a solid margin on all sides', () => {
  const image = art(100, 100, (x,y) => {
    const d = Math.min(x,y,99-x,99-y);
    return d < 12 ? [255,255,255,255] : d < 16 ? [228,230,232,255] : [30,110,80,255];
  });
  assert.deepEqual(artworkContentBounds(image), {left:16,top:16,width:68,height:68});
  const fringe = art(256, 256, x => x >= 218 && x < 250 ? [255,255,255,255] : [30,110,80,255]);
  assert.equal(artworkContentBounds(fringe).width, 218);
});
test('strip mats can end beyond the search zone without extending the search into scenery', () => {
  const bounds = (start, end) => artworkContentBounds(art(256, 59, (x, y) =>
    x >= start && x < end && y > 1 ? [251,250,249,255] : [30,110,80,255]), true);
  assert.deepEqual(bounds(16, 84), {left:84,top:0,width:172,height:59});
  assert.deepEqual(bounds(172, 240), {left:0,top:0,width:172,height:59});
  assert.equal(bounds(52, 55).left, 55);
  assert.equal(bounds(70, 90).left, 0);
  assert.equal(bounds(16, 130).left, 0);
});
test('curated horizontal art remains intact; fallback minions focus higher than weapons and spells', () => {
  assert.deepEqual(stripArtworkBounds(256,59,'MINION'),{left:0,top:0,width:256,height:59});
  const head=stripArtworkBounds(256,256,'MINION');
  const weapon=stripArtworkBounds(256,256,'WEAPON');
  assert.ok(head.top < weapon.top);
  assert.equal(head.width,256); assert.equal(head.height,60);
  assert.deepEqual(stripArtworkBounds(256,256,'SPELL'),weapon);
});

