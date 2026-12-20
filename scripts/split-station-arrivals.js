#!/usr/bin/env node
/**
 * station-arrivals-index.json(5.8MB raw / 866KB gzip)을 역별 조각으로 나눈다.
 *
 * 첫 화면은 한 역의 다음 열차만 필요하므로, 전체 색인 대신
 *   data/arrivals/index.json  — 역명 → [{f: 조각 파일, k: 원래 키}]
 *   data/arrivals/<sha1>.json — 그 역-노선의 평일/토/일 시각표
 * 만 받는다. 색인 전체는 조각을 못 받았을 때의 폴백으로 남긴다(2026-12-13).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA = path.join(__dirname, '..', 'public', 'data');
const SRC = path.join(DATA, 'station-arrivals-index.json');
const OUT = path.join(DATA, 'arrivals');

const norm = (raw) => raw.replace(/\(.*?\)/g, '').replace(/역$/, '').trim();

function main() {
  const index = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  const stations = {};
  let shards = 0;
  for (const [key, dayData] of Object.entries(index)) {
    const parts = key.split('__');
    if (parts.length < 2) continue;
    const name = norm(parts[0]);
    const file = crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json';
    fs.writeFileSync(path.join(OUT, file), JSON.stringify({ [key]: dayData }));
    (stations[name] = stations[name] || []).push({ f: file, k: key });
    shards += 1;
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ v: 1, stations }));
  const size = fs.statSync(path.join(OUT, 'index.json')).size;
  console.log(`arrivals shards: ${shards}, stations: ${Object.keys(stations).length}, index ${(size / 1024).toFixed(1)}KB`);
}

main();
