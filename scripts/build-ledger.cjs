#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS build script */
'use strict';

// 렛츠 전 서비스 원장 연계 규격: all/docs/ledger-link-contract.md
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const BUCKETS = 256;
const SITE = 'https://pyw31337.github.io/metro/';
const LEDGER_ID = /^st-[0-9a-f]{16}$/;
const HASH_RULE = 'NFKC -> lowercase -> collapse whitespace; h = (h * 31 + codePoint) % 256; 2-digit lowercase hex';

function compare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function searchText(value) {
  const s = String(value == null ? '' : value).normalize('NFKC').toLowerCase().trim();
  return s === '' ? '' : s.replace(/\s+/g, ' ');
}
function shardOf(value) {
  let h = 0;
  for (const ch of searchText(value)) h = (h * 31 + ch.codePointAt(0)) % BUCKETS;
  return h.toString(16).padStart(2, '0');
}
function deriveId(sourceId) {
  return 'st-' + crypto.createHash('sha256').update('metro_station\0' + String(sourceId).normalize('NFKC'), 'utf8').digest('hex').slice(0, 16);
}
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
function sortedObject(map) {
  return Object.fromEntries(Array.from(map instanceof Map ? map.entries() : Object.entries(map)).sort(([a], [b]) => compare(a, b)));
}
function json(value, pretty = false) { return JSON.stringify(value, null, pretty ? 2 : 0) + '\n'; }
function lineName(line) { return String(line).replace(/^0+(\d+호선)$/, '$1'); }

function aliasesFor(name) {
  const aliases = new Map();
  const bare = name.replace(/\(.*?\)/g, '').trim();
  for (const n of [name, bare]) {
    if (!n) continue;
    for (const alias of [n, n.endsWith('역') ? n : n + '역']) {
      const key = searchText(alias);
      if (key && key !== searchText(name) && !aliases.has(key)) aliases.set(key, alias);
    }
  }
  return Array.from(aliases.values()).sort(compare);
}

function kst(date) {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 19) + '+09:00';
}

function generate(options = {}) {
  const root = options.root || ROOT;
  const source = readJson(path.join(root, 'public/data/master-subway.json'));
  const addresses = readJson(path.join(root, 'public/data/station-addresses.json'));
  const registryPath = path.join(root, 'data/ledger-station-ids.json');
  const out = options.out || path.join(root, 'public/ledger');
  if (!Array.isArray(source) || source.length === 0) throw new Error('master-subway.json must be a non-empty array');

  // 이미 발급한 ID는 보존한다. 역명이 바뀌면 새 역명에 기존 ID를 연결한다.
  const assignments = new Map(Object.entries(fs.existsSync(registryPath) ? readJson(registryPath) : {}));
  const ids = new Set();
  const sourceIds = new Set();
  const knownIds = new Set(assignments.values());

  const stations = source.map(s => {
    if (!s || typeof s.id !== 'string' || !s.id || typeof s.name !== 'string' || !searchText(s.name)) {
      throw new Error('Station requires id and name');
    }
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng) || Math.abs(s.lat) > 90 || Math.abs(s.lng) > 180) {
      throw new Error('Invalid coordinates: ' + s.name);
    }
    if (!Array.isArray(s.lines) || !s.lines.every(l => typeof l === 'string')) throw new Error('Invalid lines: ' + s.name);
    if (sourceIds.has(s.id)) throw new Error('Duplicate source station id: ' + s.id);
    sourceIds.add(s.id);

    let id = assignments.get(s.id);
    if (!id) {
      id = deriveId(s.id);
      if (knownIds.has(id)) throw new Error('New station collides with an existing ledger id: ' + s.id);
    }
    if (!LEDGER_ID.test(id)) throw new Error('Invalid ledger id: ' + id);
    if (ids.has(id)) throw new Error('Duplicate ledger id: ' + id);
    ids.add(id);
    knownIds.add(id);
    assignments.set(s.id, id);

    const lines = Array.from(new Set(s.lines));
    const a = addresses[s.name];
    const road = a && a.road ? (/^\d+$/.test(a.road.trim()) ? '' : a.road) : '';
    const address = a ? Array.from(new Set([a.city, a.borough || (road !== a.road ? a.suburb : ''), road].filter(v => typeof v === 'string' && v.trim()))).join(' ') : '';
    const region = a && (a.borough || a.city);
    return {
      id,
      kind: 'metro_station',
      source_id: s.id,
      label: s.name,
      aliases: aliasesFor(s.name),
      hint: Array.from(new Set([...lines.map(lineName), ...(region ? [region] : [])])).join(' · '),
      lines,
      lat: s.lat,
      lng: s.lng,
      address,
      url: SITE + '?station=' + encodeURIComponent(id),
    };
  }).sort((a, b) => compare(a.id, b.id));

  const shards = Array.from({ length: BUCKETS }, () => new Map());
  for (const station of stations) {
    for (const name of [station.label, ...station.aliases]) {
      const key = searchText(name);
      const bucket = shards[parseInt(shardOf(key), 16)];
      if (!bucket.has(key)) bucket.set(key, []);
      const rows = bucket.get(key);
      if (!rows.some(r => r.id === station.id)) rows.push(station);
    }
  }

  const files = new Map();
  let indexed = 0;
  shards.forEach((bucket, i) => {
    const hh = i.toString(16).padStart(2, '0');
    for (const rows of bucket.values()) rows.sort((a, b) => compare(a.id, b.id));
    indexed += bucket.size;
    const content = json(sortedObject(bucket));
    // SDK/SSOT 레지스트리는 station/ 을 읽는다. metro_station/ 은 문서의 일반 경로용 동일 사본.
    files.set('name-shards/station/' + hh + '.json', content);
    files.set('name-shards/metro_station/' + hh + '.json', content);
  });

  const geoPath = 'ledger/geo/metro_station.json';
  files.set('geo/metro_station.json', json({
    schema: 'lets.ledger_geo.v1',
    owner: 'metro',
    kind: 'metro_station',
    coordinate_system: 'WGS84',
    count: stations.length,
    items: stations,
  }));

  const makeIndex = updated_at => ({
    schema: 'lets.ledger_index.v1',
    owner: 'metro',
    updated_at,
    hash_rule: HASH_RULE,
    kinds: {
      metro_station: {
        count: stations.length,
        indexed_keys: indexed,
        shard_template: 'ledger/name-shards/station/{shard}.json',
        alternate_shard_templates: ['ledger/name-shards/metro_station/{shard}.json'],
        buckets: BUCKETS,
        id_pattern: '^st-[0-9a-f]{16}$',
        landing_template: 'metro/?station={id}',
        fallback_url: 'metro/',
        geo: {
          path: geoPath,
          schema: 'lets.ledger_geo.v1',
          coordinate_system: 'WGS84',
          latitude_field: 'lat',
          longitude_field: 'lng',
          distance: 'haversine',
          default_radius_m: 800,
        },
      },
    },
  });

  // 내용이 같으면 기존 갱신 시각을 유지해 재빌드 결과를 동일하게 만든다.
  let updatedAt = null;
  const previousPath = path.join(out, 'index.json');
  if (fs.existsSync(previousPath)) {
    try {
      const previous = readJson(previousPath);
      if (typeof previous.updated_at === 'string' &&
          fs.readFileSync(previousPath, 'utf8') === json(makeIndex(previous.updated_at), true) &&
          Array.from(files).every(([name, content]) => fs.existsSync(path.join(out, name)) && fs.readFileSync(path.join(out, name), 'utf8') === content)) {
        updatedAt = previous.updated_at;
      }
    } catch { /* regenerate */ }
  }
  if (!updatedAt) updatedAt = kst(options.now ? new Date(options.now) : new Date());
  files.set('index.json', json(makeIndex(updatedAt), true));

  for (const [name, content] of files) {
    const target = path.join(out, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== content) fs.writeFileSync(target, content);
  }
  const registryText = json(sortedObject(assignments), true);
  fs.mkdirSync(path.dirname(registryPath), { recursive: true });
  if (!fs.existsSync(registryPath) || fs.readFileSync(registryPath, 'utf8') !== registryText) fs.writeFileSync(registryPath, registryText);
  return { count: stations.length, buckets: BUCKETS, indexed };
}

module.exports = { generate, searchText, shardOf, deriveId, aliasesFor, LEDGER_ID, BUCKETS, SITE };

if (require.main === module) {
  const result = generate();
  console.log('ledger: ' + result.count + ' stations, ' + result.buckets + ' buckets, ' + result.indexed + ' indexed names');
}
