"use client";

import { useEffect, useState } from 'react';
import StationArrivalPanel from './StationArrivalPanel';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export interface LedgerStation {
  id: string;
  label: string;
  lines: string[];
  lat: number;
  lng: number;
  address: string;
}

export function ledgerIdFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get('station');
  return value !== null && value.startsWith('st-') ? value : null;
}

export default function StationLedgerPage({ id, initialStation }: { id: string; initialStation?: LedgerStation }) {
  const [result, setResult] = useState<{ id: string; station: LedgerStation | null; error: boolean } | null>(
    initialStation ? { id, station: initialStation, error: false } : null
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // 주소 표시줄에는 서비스 간 공통으로 쓰는 캐노니컬 URL을 유지한다.
    if (initialStation) {
      const params = new URLSearchParams(window.location.search);
      params.set('station', id);
      window.history.replaceState(window.history.state, '', BASE + '/?' + params.toString() + window.location.hash);
      return;
    }
    const controller = new AbortController();
    fetch(BASE + '/ledger/geo/metro_station.json', { signal: controller.signal, cache: 'no-cache' })
      .then(async response => {
        if (!response.ok) throw new Error('ledger ' + response.status);
        const data = await response.json();
        if (!Array.isArray(data.items)) throw new Error('invalid ledger');
        const station = (data.items as LedgerStation[]).find(s => s.id === id) ?? null;
        setResult({ id, station, error: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ id, station: null, error: true });
      });
    return () => controller.abort();
  }, [id, attempt, initialStation]);

  const current = result?.id === id ? result : null;
  const station = current?.station ?? null;

  useEffect(() => {
    if (!station) return;
    const label = station.label.endsWith('역') ? station.label : station.label + '역';
    document.title = label + ' 도착 안내 · 렛츠메트로';
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const created = !link;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    const previous = link.href;
    link.href = 'https://pyw31337.github.io/metro/?station=' + encodeURIComponent(station.id);
    return () => {
      if (created) link?.remove();
      else if (link) link.href = previous;
    };
  }, [station]);

  return (
    <main data-station-ledger={id} className="relative h-[100dvh] w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <nav aria-label="렛츠메트로 메뉴" className="fixed inset-x-0 top-0 z-[2500] flex items-center justify-between gap-3 bg-[var(--background)] px-4 pt-[env(safe-area-inset-top)]">
        <a href={BASE + '/'} className="metro-ledger-link flex min-h-12 items-center text-[15px] font-bold">렛츠메트로</a>
        <a href="https://pyw31337.github.io/lets/" className="metro-ledger-link flex min-h-12 items-center text-[14px]">렛츠 허브</a>
      </nav>
      {station ? (
        <StationArrivalPanel
          key={station.id}
          initialLedgerStation={station}
          onShowMap={() => {
            const params = new URLSearchParams({ station: station.label, view: 'map', design: 'classic' });
            window.location.assign(BASE + '/?' + params.toString());
          }}
          onSelectAnother={(name) => {
            // 다른 역을 선택하면 이전 역의 고정 URL을 남기지 않는다.
            const params = new URLSearchParams({ station: name });
            window.history.replaceState({}, '', BASE + '/?' + params.toString());
            fetch(BASE + '/ledger/geo/metro_station.json')
              .then(r => r.ok ? r.json() : null)
              .then((data: { items?: LedgerStation[] } | null) => {
                const matches = (data?.items ?? []).filter(s => {
                  const norm = (v: string) => v.replace(/\(.*?\)/g, '').replace(/역$/, '').trim();
                  return norm(s.label) === name;
                });
                if (new URLSearchParams(window.location.search).get('station') !== name) return;
                if (matches.length === 1) {
                  window.history.replaceState({}, '', BASE + '/?station=' + encodeURIComponent(matches[0].id));
                }
                const canonical = document.querySelector('link[rel="canonical"]');
                if (canonical) {
                  if (matches.length === 1) canonical.setAttribute('href', 'https://pyw31337.github.io/metro/?station=' + encodeURIComponent(matches[0].id));
                  else canonical.remove();
                }
                document.title = (name.endsWith('역') ? name : name + '역') + ' 도착 안내 · 렛츠메트로';
              })
              .catch(() => {});
          }}
        />
      ) : (
        <div className="mx-auto max-w-[640px] px-4 pt-24">
          {!current ? <p role="status">역 정보를 불러오는 중이에요.</p> : (
            <div role="alert">
              <h1 className="text-[22px] font-bold">{current.error ? '역 정보를 불러오지 못했어요' : '해당 역을 찾을 수 없어요'}</h1>
              <p className="mt-2 text-[15px]">링크가 올바른지 확인하거나 렛츠메트로에서 역을 검색해 주세요.</p>
              <div className="mt-6 flex flex-wrap gap-4">
                {current.error && <button type="button" className="metro-ledger-link min-h-11 underline" onClick={() => { setResult(null); setAttempt(a => a + 1); }}>다시 시도</button>}
                <a href={BASE + '/'} className="metro-ledger-link inline-flex min-h-11 items-center underline">렛츠메트로에서 역 찾기</a>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
