import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { ledgerIdFromSearch } from '@/components/arrival/StationLedgerPage';

const require = createRequire(import.meta.url);
const root = path.resolve(__dirname, '..');
const sdk = require('./fixtures/lets-entity.cjs');
const generator = require('../scripts/build-ledger.cjs');
const { check } = require('../scripts/check-ledger.cjs');

type Station = { id: string; source_id: string; label: string; aliases: string[]; lines: string[]; lat: number; lng: number; url: string };
const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));
let tmp: string;
let repo: string;
let exported: string;

function snapshot(dir: string): Record<string, string> {
  const result: Record<string, string> = {};
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else result[path.relative(dir, full)] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(dir);
  return result;
}
function write(p: string, value: unknown) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(value));
}

beforeAll(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'metro-ledger-'));
  repo = path.join(tmp, 'repo');
  exported = path.join(tmp, 'export');
  for (const file of ['public/data/master-subway.json', 'public/data/station-addresses.json', 'data/ledger-station-ids.json']) {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.copyFileSync(path.join(root, file), path.join(repo, file));
  }
  generator.generate({ root: repo, out: path.join(exported, 'ledger') });
  fs.writeFileSync(path.join(exported, 'index.html'), '<!doctype html><html></html>');
  for (const s of read(path.join(exported, 'ledger/geo/metro_station.json')).items as Station[]) {
    const dir = path.join(exported, 'station', s.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), '<main data-station-ledger="' + s.id + '"></main>');
  }
});
afterAll(() => { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); });

describe('metro station ledger', () => {
  it('publishes the contract index and every source station with its coordinates', () => {
    const source = read(path.join(root, 'public/data/master-subway.json')) as { id: string; name: string; lat: number; lng: number; lines: string[] }[];
    const index = read(path.join(exported, 'ledger/index.json'));
    const geo = read(path.join(exported, 'ledger/geo/metro_station.json'));
    expect(index.schema).toBe('lets.ledger_index.v1');
    expect(index.owner).toBe('metro');
    expect(index.kinds.metro_station.count).toBe(source.length);
    expect(index.kinds.metro_station.buckets).toBe(256);
    expect(geo.items).toHaveLength(source.length);
    const bySource = new Map<string, Station>(geo.items.map((s: Station) => [s.source_id, s]));
    for (const s of source) {
      expect(bySource.get(s.id)).toMatchObject({ label: s.name, lat: s.lat, lng: s.lng, lines: s.lines });
    }
    expect(check(exported)).toEqual({ count: source.length, buckets: 256 });
  });

  it('matches the SDK normalization and hash for every name and alias', () => {
    const kind = sdk.kinds.metro_station;
    const index = read(path.join(exported, 'ledger/index.json'));
    expect('metro/' + index.kinds.metro_station.shard_template).toBe(kind.name_index.template);
    const ledger = path.join(exported, 'ledger');
    const dir = path.join(ledger, 'name-shards/station');
    expect(fs.readdirSync(dir).sort()).toEqual(Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0') + '.json'));
    for (const file of fs.readdirSync(dir)) {
      const entries = Object.entries(read(path.join(dir, file))) as [string, Station[]][];
      expect(entries.map(([k]) => k)).toEqual(entries.map(([k]) => k).sort());
      for (const [key, rows] of entries) {
        expect(sdk.searchText(key)).toBe(key);
        expect(sdk.shardOf(key) + '.json').toBe(file);
        expect(rows.map(r => r.id)).toEqual(rows.map(r => r.id).sort());
      }
    }
    for (const name of ['', '  ＧＴＸ   Ａ  ', '강남역', '4·19민주묘지', '🚉  테스트', '\u00a0서울\n역']) {
      expect(generator.searchText(name)).toBe(sdk.searchText(name));
      expect(generator.shardOf(name)).toBe(sdk.shardOf(name));
    }
  });

  it('resolves every published name through the SDK and preserves ambiguous candidates', async () => {
    const ledger = path.join(root, 'public/ledger');
    const fetcher = async (url: string) => {
      const pathname = new URL(url).pathname;
      if (!pathname.startsWith('/metro/')) return { ok: false, status: 404, json: async () => null };
      const file = path.join(root, 'public', pathname.slice('/metro/'.length));
      if (!fs.existsSync(file)) return { ok: false, status: 404, json: async () => null };
      return { ok: true, status: 200, json: async () => read(file) };
    };
    const geo = read(path.join(ledger, 'geo/metro_station.json'));
    for (const s of geo.items as Station[]) {
      const result = await sdk.resolve('metro_station', s.label, { fetch: fetcher });
      expect(result.candidates.map((c: { id: string }) => c.id)).toContain(s.id);
      if (result.candidates.length === 1) expect(result.url).toBe(s.url);
      else {
        expect(result.ambiguous).toBe(true);
        expect(result.url).toBe('https://pyw31337.github.io/metro/');
      }
      expect(sdk.url('metro_station', s.id)).toBe(s.url);
      expect(ledgerIdFromSearch(new URL(s.url).search)).toBe(s.id);
    }
    const ambiguous = await sdk.resolve('metro_station', '신촌', { fetch: fetcher });
    expect(ambiguous.ambiguous).toBe(true);
    const missing = await sdk.resolve('metro_station', '존재하지않는역이름', { fetch: fetcher });
    expect(missing.found).toBe(false);
    expect(ledgerIdFromSearch('?station=' + encodeURIComponent('강남'))).toBeNull();
    expect(ledgerIdFromSearch('')).toBeNull();
  });

  it('keeps unique IDs identical to the committed registry and generated files', () => {
    const registry = read(path.join(root, 'data/ledger-station-ids.json')) as Record<string, string>;
    const geo = read(path.join(exported, 'ledger/geo/metro_station.json'));
    const items = geo.items as Station[];
    expect(new Set(items.map(s => s.id)).size).toBe(items.length);
    expect(items.map(s => s.id)).toEqual(items.map(s => s.id).sort());
    for (const s of items) expect(s.id).toBe(registry[s.source_id]);

    const published = read(path.join(root, 'public/ledger/geo/metro_station.json'));
    expect(published).toEqual(geo);
    // 커밋된 발행 파일도 동일한 내용이어야 한다.
    const current = snapshot(path.join(root, 'public/ledger'));
    const generated = snapshot(path.join(exported, 'ledger'));
    delete current['index.json'];
    delete generated['index.json'];
    expect(current).toEqual(generated);
    expect(read(path.join(root, 'public/ledger/index.json')).kinds).toEqual(read(path.join(exported, 'ledger/index.json')).kinds);
  });

  it('is deterministic regardless of source order and preserves IDs after data edits or renames', () => {
    const out = path.join(exported, 'ledger');
    const before = snapshot(out);
    const sourceFile = path.join(repo, 'public/data/master-subway.json');
    const original = read(sourceFile);
    write(sourceFile, [...original].reverse());
    generator.generate({ root: repo, out, now: '2027-01-01T00:00:00Z' });
    expect(snapshot(out)).toEqual(before);

    const changed = structuredClone(original);
    changed[0].lat += 0.0001;
    write(sourceFile, changed);
    generator.generate({ root: repo, out, now: '2027-01-01T00:00:00Z' });
    const changedGeo = read(path.join(out, 'geo/metro_station.json')).items as Station[];
    expect(changedGeo.find(s => s.source_id === changed[0].id)?.id).toBe(
      (JSON.parse(before['geo/metro_station.json']).items as Station[]).find(s => s.source_id === original[0].id)?.id
    );

    const registryFile = path.join(repo, 'data/ledger-station-ids.json');
    const registry = read(registryFile);
    const oldName = original[0].id;
    const oldId = registry[oldName];
    const renamed = '테스트개명역';
    registry[renamed] = oldId;
    write(registryFile, registry);
    const renamedSource = structuredClone(original);
    renamedSource[0].id = renamed;
    renamedSource[0].name = renamed;
    write(sourceFile, renamedSource);
    generator.generate({ root: repo, out });
    expect((read(path.join(out, 'geo/metro_station.json')).items as Station[]).find(s => s.source_id === renamed)?.id).toBe(oldId);

    delete registry[renamed];
    write(registryFile, registry);
    write(sourceFile, original);
    generator.generate({ root: repo, out });
  });

  it('fails when an export is missing the detail page', () => {
    const index = path.join(exported, 'index.html');
    fs.renameSync(index, index + '.bak');
    try { expect(() => check(exported)).toThrow(/Missing static file/); }
    finally { fs.renameSync(index + '.bak', index); }
  });

  it('checks the actual static export when a build exists', () => {
    const out = process.env.METRO_LEDGER_EXPORT || path.join(root, 'out');
    if (process.env.METRO_LEDGER_EXPORT) {
      expect(check(out).count).toBe(read(path.join(root, 'public/data/master-subway.json')).length);
    } else if (fs.existsSync(path.join(out, 'ledger/index.json'))) {
      expect(check(out).count).toBeGreaterThan(0);
    }
    // npm run build always checks the newly created export and fails if validation fails.
    expect(read(path.join(root, 'package.json')).scripts.build).toContain('scripts/check-ledger.cjs out');
  });
});
