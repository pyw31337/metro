import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import stations from '../../../../public/data/master-subway.json';
import addresses from '../../../../public/data/station-addresses.json';
import ids from '../../../../data/ledger-station-ids.json';
import StationLedgerPage, { type LedgerStation } from '@/components/arrival/StationLedgerPage';

export const dynamicParams = false;

const registry = ids as Record<string, string>;
const addressMap = addresses as Record<string, Record<string, string>>;

function getStation(id: string): LedgerStation | null {
  const s = stations.find(item => registry[item.id] === id);
  if (!s) return null;
  const a = addressMap[s.name];
  return {
    id,
    label: s.name,
    lines: s.lines,
    lat: s.lat,
    lng: s.lng,
    address: a ? Array.from(new Set([
        a.city,
        a.borough || (a.road && /^\d+$/.test(a.road.trim()) ? a.suburb : ''),
        a.road && /^\d+$/.test(a.road.trim()) ? '' : a.road,
      ].filter(Boolean))).join(' ') : '',
  };
}

export function generateStaticParams() {
  return stations.map(s => ({ id: registry[s.id] }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const s = getStation((await params).id);
  if (!s) return {};
  const label = s.label.endsWith('역') ? s.label : s.label + '역';
  return {
    title: label + ' 도착 안내 · 렛츠메트로',
    alternates: { canonical: 'https://pyw31337.github.io/metro/?station=' + encodeURIComponent(s.id) },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const s = getStation((await params).id);
  if (!s) notFound();
  return <StationLedgerPage id={s.id} initialStation={s} />;
}
