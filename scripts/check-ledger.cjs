#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS build script */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

function check(directory) {
  const root = path.resolve(directory);
  const read = relative => JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
  const exists = relative => {
    const full = path.resolve(root, relative);
    assert(full.startsWith(root + path.sep), 'Path escapes export: ' + relative);
    assert(fs.existsSync(full) && fs.statSync(full).isFile(), 'Missing static file: ' + relative);
  };
  const normalize = v => String(v).normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
  const hash = v => {
    let h = 0;
    for (const c of normalize(v)) h = (h * 31 + c.codePointAt(0)) % 256;
    return h.toString(16).padStart(2, '0');
  };

  const index = read('ledger/index.json');
  assert.equal(index.schema, 'lets.ledger_index.v1');
  assert.equal(index.owner, 'metro');
  assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/.test(index.updated_at));
  assert(Number.isFinite(Date.parse(index.updated_at)));
  const kind = index.kinds.metro_station;
  assert(kind, 'metro_station missing');
  assert.equal(kind.buckets, 256);
  assert.equal(kind.landing_template, 'metro/?station={id}');
  assert.equal(kind.shard_template, 'ledger/name-shards/station/{shard}.json');

  const geo = read(kind.geo.path);
  assert.equal(geo.coordinate_system, 'WGS84');
  assert.equal(geo.items.length, kind.count);
  const byId = new Map();
  const sourceIds = new Set();

  const validateUrl = value => {
    const u = new URL(value);
    assert.equal(u.origin, 'https://pyw31337.github.io');
    assert(u.pathname.startsWith('/metro/'), 'URL outside /metro/: ' + value);
    const rel = decodeURIComponent(u.pathname.slice('/metro/'.length));
    exists(rel.endsWith('/') || rel === '' ? rel + 'index.html' : rel);
    return u;
  };

  for (const s of geo.items) {
    assert(typeof s.id === 'string' && /^[A-Za-z0-9_-]+$/.test(s.id));
    assert(!byId.has(s.id), 'Duplicate id: ' + s.id);
    assert(!sourceIds.has(s.source_id), 'Duplicate source id: ' + s.source_id);
    assert.equal(typeof s.label, 'string');
    assert(s.label.length > 0);
    assert(Array.isArray(s.aliases));
    assert(Array.isArray(s.lines));
    assert(Number.isFinite(s.lat) && Math.abs(s.lat) <= 90);
    assert(Number.isFinite(s.lng) && Math.abs(s.lng) <= 180);
    const u = validateUrl(s.url);
    assert.equal(u.searchParams.get('station'), s.id);
    const detailPath = 'station/' + s.id + '/index.html';
    exists(detailPath);
    assert(fs.readFileSync(path.join(root, detailPath), 'utf8').includes('data-station-ledger="' + s.id + '"'), 'Wrong station detail page: ' + s.id);
    byId.set(s.id, s);
    sourceIds.add(s.source_id);
  }
  validateUrl('https://pyw31337.github.io/' + kind.fallback_url);

  const templates = [kind.shard_template, ...kind.alternate_shard_templates];
  const expectedFiles = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0') + '.json');
  const primary = new Map();
  for (const name of expectedFiles) {
    const hh = name.slice(0, 2);
    const file = kind.shard_template.replace('{shard}', hh);
    const table = read(file);
    assert(table && typeof table === 'object' && !Array.isArray(table));
    for (const [key, rows] of Object.entries(table)) {
      assert.equal(key, normalize(key));
      assert.equal(hash(key), hh, 'Wrong bucket for ' + key);
      assert(Array.isArray(rows) && rows.length > 0);
      assert.equal(new Set(rows.map(r => r.id)).size, rows.length, 'Duplicate candidate: ' + key);
      for (const row of rows) assert.deepEqual(row, byId.get(row.id), 'Shard/geo mismatch: ' + row.id);
      primary.set(key, rows);
    }
    for (const alternate of templates.slice(1)) {
      assert.deepEqual(read(alternate.replace('{shard}', hh)), table);
    }
  }
  for (const template of templates) {
    const dir = path.join(root, path.dirname(template));
    assert.deepEqual(fs.readdirSync(dir).sort(), expectedFiles);
  }
  assert.equal(primary.size, kind.indexed_keys);
  for (const s of byId.values()) {
    for (const name of [s.label, ...s.aliases]) {
      assert((primary.get(normalize(name)) || []).some(r => r.id === s.id), 'Missing name: ' + name);
    }
  }
  return { count: byId.size, buckets: 256 };
}

module.exports = { check };
if (require.main === module) {
  const result = check(process.argv[2] || 'out');
  console.log('ledger check: ' + result.count + ' station URLs, ' + result.buckets + ' buckets OK');
}
