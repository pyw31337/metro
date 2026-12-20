"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import dynamic from "next/dynamic";
import { Accessibility, ArrowRight, Info, LocateFixed, MapPin, RefreshCw, Search, Toilet } from "lucide-react";
import { getStationCivicAmenity, StationAmenity } from "@/data/civic-mobility-extras";

const MapLibreBackground = dynamic(() => import("./MapLibreBackground"), { ssr: false });
type Props = { mapProps: Record<string, unknown>; onLocate?: () => void; onRefresh?: () => void };

export default function MetroHomeV0({ mapProps, onLocate, onRefresh }: Props) {
  const [selectedStation, setSelectedStation] = useState<string>(() => {
    const s = mapProps.selectedStationName;
    return typeof s === "string" && s ? s : "강남";
  });
  const [startInput, setStartInput] = useState("현재 위치");
  const [destinationInput, setDestinationInput] = useState("");
  const inspectorRef = useRef<HTMLElement | null>(null);
  const routeSearchBtnRef = useRef<HTMLButtonElement | null>(null);
  const routeDoneRef = useRef<any>(null);
  /* LDS v5.9 §32 공용 SDK(마이크로인터랙션) — 애니메이션은 SDK 만 부른다. */
  const ldsMotion = () => (typeof window !== "undefined" ? ((window as any).LDSMotion || (window as any).LdsMotion) : null);
  /* §32-7 당기면 늘어나기 — 모바일 정보 패널을 공용 풀 바인딩에 맡긴다. */
  useEffect(() => {
    const el = inspectorRef.current;
    if (!el) return;
    const bind = () => {
      const motion = ldsMotion();
      if (!motion || !motion.bindPull || (el as any).__ldsPullBound) return !!motion;
      el.classList.add("lds-pull__content");
      el.setAttribute("data-lds-pull", "64");
      motion.bindPull(el, { threshold: 64, content: el });
      return true;
    };
    if (bind()) return;
    /* 공용 SDK 가 아직 없으면 로드될 때까지 잠시 다시 시도한다. */
    let tries = 0;
    const timer = setInterval(() => { if (bind() || ++tries > 80) clearInterval(timer); }, 80);
    return () => clearInterval(timer);
  }, []);
  const expandTo = (src: HTMLElement | null, run: () => void, targetSel: string) => {
    const motion = ldsMotion();
    if (motion && motion.expandInPlace && src) {
      motion.expandInPlace(src, () => new Promise<void>((resolve) => {
        run();
        const t0 = Date.now();
        const tick = () => {
          if (typeof document !== "undefined" && document.querySelector(targetSel)) return resolve();
          if (Date.now() - t0 > 1500) return resolve();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }), { target: targetSel });
    } else run();
  };
  const handleLocateClick = (e: MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget, motion = ldsMotion();   // §32-8/9 버튼 안 로딩 + 체크
    if (motion && motion.setButtonLoading) motion.setButtonLoading(btn, true);
    try { onLocate?.(); } catch { /* noop */ }
    setTimeout(() => {
      if (!motion) return;
      if (motion.setButtonLoading) motion.setButtonLoading(btn, false);
      if (motion.setButtonDone) motion.setButtonDone(btn, { resetAfter: 1400 });
    }, 420);
  };
  const handleRefreshClick = (e: MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget, motion = ldsMotion();   // §32-8/9 버튼 안 로딩 + 체크
    if (motion && motion.setButtonLoading) motion.setButtonLoading(btn, true);
    try { onRefresh?.(); } catch { /* noop */ }
    setTimeout(() => {
      if (!motion) return;
      if (motion.setButtonLoading) motion.setButtonLoading(btn, false);
      if (motion.setButtonDone) motion.setButtonDone(btn, { resetAfter: 1400 });
    }, 420);
  };
  /* 경로 입력 자동완성 — 브라우저 datalist 대신 LDS 목록(520px 이하에서도 보이는 팝오버) */
  const [activeField, setActiveField] = useState<"start" | "dest" | null>(null);
  const QUICK_HUBS = ["강남", "여의도", "서울역", "홍대입구", "고속터미널", "잠실", "판교", "광화문"];
  const stationOptions = Array.isArray(mapProps.stations) ? (mapProps.stations as any[]).slice(0, 400) : [];
  const stationNames = useMemo(
    () => stationOptions.map((s: any) => String(s?.name || "")).filter(Boolean),
    [stationOptions],
  );
  const suggestFor = (q: string) => {
    const v = q.trim().replace(/역$/, "");
    if (!v) return stationNames.slice(0, 8);
    const starts = stationNames.filter((n) => n.startsWith(v));
    const has = stationNames.filter((n) => !n.startsWith(v) && n.includes(v));
    return [...starts, ...has].slice(0, 8);
  };
  const nearestStation = mapProps.nearestStation as { name?: string; lines?: string[] } | null;
  const stationArrivals = Array.isArray(mapProps.stationArrivals) ? (mapProps.stationArrivals as any[]) : [];
  const arrivalLoading = Boolean(mapProps.arrivalLoading);
  const isLiveArrival = Boolean(mapProps.isLiveArrival);
  const congestionLoading = Boolean(mapProps.congestionLoading);
  const congestion = mapProps.congestion as { congestionLevel?: string; ppltnMax?: number; ppltnMin?: number; msg?: string } | null;
  const crowdingPercent = congestion?.ppltnMax && congestion?.ppltnMin
    ? Math.max(8, Math.min(96, Math.round((congestion.ppltnMax / (congestion.ppltnMax + congestion.ppltnMin)) * 100)))
    : null;
  const crowdingLabel = congestion?.congestionLevel || "데이터 없음";
  const delayMessage = typeof mapProps.delayReason === "string" ? mapProps.delayReason : "현재 지연 없음";
  const pathResult = mapProps.pathResult as { totalWeight?: number; segments?: any[] } | null;
  const routeSummary = pathResult?.segments?.length ? `${Math.round(Number(pathResult.totalWeight || 0))}분 · ${pathResult.segments.length - 1}회 환승` : null;
  const nearbyStationName = nearestStation?.name || stationArrivals[0]?.statnNm || "강남역";
  const nearbyStationLine = nearestStation?.lines?.[0] || stationArrivals[0]?.lineName || "2호선";
  const currentFocalStation = selectedStation || nearbyStationName;
  const amenity: StationAmenity | null = getStationCivicAmenity(currentFocalStation) || getStationCivicAmenity("강남");
  const facilities = mapProps.stationFacilities as { elevator?: any[]; restroom?: any[]; escalator?: any[] } | null;
  const apiIssue = mapProps.apiIssue as string | null;
  const weather = mapProps.weather as { temperature?: number | null; label?: string; wind?: number | null; loading?: boolean; updatedAt?: number | null } | null;
  const dataStatus = mapProps.dataStatus as Record<string, { state?: string; updatedAt?: number | string | null }> | null;
  const DATASET_STATUS = [{ label: "지하철", item: dataStatus?.subway }, { label: "혼잡도", item: dataStatus?.congestion }, { label: "버스", item: dataStatus?.bus }, { label: "시설", item: dataStatus?.facilities }, { label: "날씨", item: dataStatus?.weather }];
  const busArrivals = Array.isArray(mapProps.busArrivals) ? mapProps.busArrivals as any[] : [];
  const busArrivalLoading = Boolean(mapProps.busArrivalLoading);
  const busStopName = typeof mapProps.busStopName === "string" ? mapProps.busStopName : null;
  const elevatorCount = facilities?.elevator?.length || 0;
  const restroomLabel = amenity?.toilet ? `${amenity.toilet.inGate ? "개찰구 안" : ""}${amenity.toilet.inGate && amenity.toilet.outGate ? "·" : ""}${amenity.toilet.outGate ? "밖" : ""}` : "확인 중";

  /* ≤820px 홈은 지도 아래 정보 패널까지 세로로 스크롤해야 한다.
     globals.css 의 html/body { overflow:hidden; height:100% } 를 풀어 주는 클래스(metro-v0-scroll). */
  useEffect(() => {
    document.documentElement.classList.add("metro-v0-scroll");
    document.body.classList.add("metro-v0-scroll");
    return () => {
      document.documentElement.classList.remove("metro-v0-scroll");
      document.body.classList.remove("metro-v0-scroll");
    };
  }, []);

  /* 지도·검색에서 고른 역(?station= 포함)이 바뀌면 인스펙터도 그 역을 따른다 */
  useEffect(() => {
    const s = mapProps.selectedStationName;
    if (typeof s === "string" && s) setSelectedStation(s);
  }, [mapProps.selectedStationName]);

  useEffect(() => {
    if (typeof mapProps.startStation === "string" && mapProps.startStation) setStartInput(mapProps.startStation);
    if (typeof mapProps.endStation === "string" && mapProps.endStation) setDestinationInput(mapProps.endStation);
  }, [mapProps.startStation, mapProps.endStation]);

  const resumeRoute = (start: string, destination: string) => {
    setStartInput(start); setDestinationInput(destination);
    setActiveField(null);
    (mapProps.onSetStart as ((v: string) => void) | undefined)?.(start);
    (mapProps.onSetEnd as ((v: string) => void) | undefined)?.(destination);
    (mapProps.onSearch as ((s: string, e: string) => void) | undefined)?.(start, destination);
  };
  const submitRoute = (src: HTMLElement | null) => {
    const dest = destinationInput.trim();
    const motion = ldsMotion();
    if (!dest) {
      // §32-4 흔들어 알리기 — 도착역이 비어 있으면 입력칸을 흔든다.
      const el = typeof document !== "undefined" ? document.getElementById("metro-route-dest") : null;
      if (motion && motion.shake && el) motion.shake(el.closest(".route-field") || el);
      el?.focus();
      return;
    }
    if (src && motion && motion.setButtonLoading) motion.setButtonLoading(src, true);
    // §32-2 그 자리에서 펼치기 — 검색 버튼 자리에서 경로 요약 카드가 이어서 펼쳐진다.
    expandTo(src, () => {
      resumeRoute(startInput.trim() || "현재 위치", dest);
      setTimeout(() => {
        const btn = routeSearchBtnRef.current;
        if (btn && motion && motion.setButtonLoading) motion.setButtonLoading(btn, false);
      }, 6000);
    }, ".route-summary");
  };
  /* 경로 결과가 도착하면 검색 버튼의 로딩을 끝내고 체크로 마무리한다(§32-8/9). */
  useEffect(() => {
    const btn = routeSearchBtnRef.current, motion = ldsMotion();
    if (!pathResult || pathResult === routeDoneRef.current) return;
    routeDoneRef.current = pathResult;
    if (!btn || !motion) return;
    if (motion.setButtonLoading) motion.setButtonLoading(btn, false);
    if (motion.setButtonDone) motion.setButtonDone(btn, { resetAfter: 1600 });
  }, [pathResult]);

  const pickStation = (field: "start" | "dest", name: string) => {
    if (field === "start") setStartInput(name);
    else setDestinationInput(name);
    setActiveField(null);
  };

  const suggestList = (field: "start" | "dest", value: string) => {
    if (activeField !== field) return null;
    const items = suggestFor(value);
    if (!items.length) return null;
    return (
      <div className="route-suggest" role="listbox" aria-label={field === "start" ? "출발역 제안" : "도착역 제안"}>
        {items.map((name) => (
          <button
            key={name}
            type="button"
            role="option"
            aria-selected={value === name}
            onMouseDown={(e) => { e.preventDefault(); pickStation(field, name); }}
            onClick={() => pickStation(field, name)}
          >{name}</button>
        ))}
      </div>
    );
  };

  return (
    <main className="metro-v0 metro-command-center" aria-label="Let's Metro 실시간 지도">
      <a className="skip-link" href="#metro-v0-inspector">정보 패널로 건너뛰기</a>
      <header className="metro-command-header">
        <div className="metro-wordmark"><span className="live-dot" /><strong>Let&apos;s Metro</strong><span>서울 교통 인텔리전스</span></div>
        <div className="metro-header-search" role="search"><Search size={17} /><input value={destinationInput} onChange={(e) => setDestinationInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submitRoute(e.currentTarget); }} placeholder="역·노선·장소 검색" aria-label="역·노선·장소 검색" /></div>
        <div className="metro-header-actions"><button type="button" className="header-icon-button" aria-label="현재 위치" onClick={handleLocateClick}><LocateFixed size={17} /></button><button type="button" className="header-icon-button" aria-label="새로고침" onClick={handleRefreshClick}><RefreshCw size={16} /></button>{/* 렛츠 통합 로그인 — 하이드레이션 뒤 LetsAuthMount 가 채운다 */}<div data-lets-account="" /></div>
      </header>
      <div className="metro-command-layout">
        <section className="metro-command-map" aria-label="실시간 수도권 지도">
          <MapLibreBackground {...mapProps as any} isDarkMode={Boolean(mapProps.isDarkMode)} />
          <div className="metro-v0-map-wash" aria-hidden="true" />
          <div className="map-focus-tools"><button type="button" aria-label="확대" onClick={() => (mapProps.onZoomIn as (() => void) | undefined)?.()}>+</button><button type="button" aria-label="축소" onClick={() => (mapProps.onZoomOut as (() => void) | undefined)?.()}>−</button><button type="button" aria-label="내 위치" onClick={onLocate}><LocateFixed size={16} /></button></div>
          <div className="map-live-status" role="status"><span className="status-dot" /> {isLiveArrival ? "실시간 도착" : apiIssue ? "일부 정보 지연" : "시간표 기준"}</div>
          <div className="map-legend"><span><i className="legend-line blue" /> 지하철</span><span><i className="legend-line cyan" /> 버스 흐름</span><span><i className="legend-dot" /> 선택 역</span></div>
          <div className="map-station-shortcuts" aria-label="주요 역"><span>주요 역</span>{QUICK_HUBS.map((hub) => <button key={hub} type="button" className={currentFocalStation === hub ? "is-active" : ""} onClick={() => { setSelectedStation(hub); setDestinationInput(`${hub}역`); (mapProps.onSelectStation as ((v: string) => void) | undefined)?.(hub); }}>{hub}</button>)}</div>
        </section>
        <aside ref={inspectorRef} className="metro-command-inspector" id="metro-v0-inspector" aria-label={`${currentFocalStation} 실시간 정보`}>
          <div className="inspector-heading"><div><span className="line-marker" /><span className="inspector-line">{nearbyStationLine}</span><h1>{amenity?.stationName || nearbyStationName}</h1></div><span className="inspector-status"><i /> {isLiveArrival && !apiIssue ? "정상 운영" : apiIssue ? "일부 정보 지연" : "운영 확인 중"}</span></div>
          <section className="inspector-section inspector-crowding"><div className="section-label">혼잡도 <button type="button" className="info-tooltip" data-tip="최근 실시간 도착 데이터를 기준으로 한 혼잡도입니다." title="최근 실시간 데이터 기준" aria-label="혼잡도 정보"><Info size={14} /></button>{congestionLoading && <span className="section-state">업데이트 중</span>}</div><div className="crowding-value"><span data-lds-roll="">{crowdingPercent != null ? `${crowdingPercent}%` : "—"}</span> <span className={crowdingPercent == null ? "is-muted" : ""}><i /> {crowdingLabel}</span></div><div className="crowding-rule"><span style={{ width: crowdingPercent != null ? `${crowdingPercent}%` : "0%" }} /></div></section>
          <section className="inspector-section"><div className="section-label">열차 도착 <span className={`section-state ${isLiveArrival ? "is-live" : ""}`}>{arrivalLoading ? "업데이트 중" : isLiveArrival ? "실시간" : "시간표 추정"}</span></div><div className="arrival-list">{arrivalLoading && !stationArrivals.length ? <div className="lds-skeleton-group" aria-busy="true" aria-label="도착 정보 불러오는 중"><span className="lds-skeleton lds-skeleton--text" aria-hidden="true" /><span className="lds-skeleton lds-skeleton--text" aria-hidden="true" /><span className="lds-skeleton lds-skeleton--text" aria-hidden="true" /></div> : (stationArrivals.length ? stationArrivals.slice(0, 3) : [{ trainLineNm: nearbyStationLine, arvlMsg2: "도착 정보 없음" }]).map((arrival: any, idx: number) => <div className="arrival-row" key={`${arrival.trainLineNm || nearbyStationLine}-${idx}`}><span className={`arrival-dot ${idx === 2 ? "warning" : ""}`} /><strong>{arrival.trainLineNm || nearbyStationLine}</strong><span>{arrival.arvlMsg2 || arrival.arvlMsg3 || "도착 정보 확인 중"}{!isLiveArrival && stationArrivals.length ? <em className="arrival-est" title="실시간 수신이 안 될 때 시간표·배차간격으로 계산한 값입니다"> · 추정</em> : null}</span></div>)}</div></section>
          <section className="inspector-section"><div className="section-label">운행 상태</div><div className={`delay-row ${delayMessage === "현재 지연 없음" ? "is-normal" : ""}`}><span className="delay-dot" /> {isLiveArrival ? (apiIssue ? "실시간 도착 · 일부 정보 지연" : delayMessage) : apiIssue ? "실시간 정보 지연 · 시간표 기준으로 표시" : delayMessage}</div></section>
          <section className="inspector-section inspector-facilities"><div className="section-label">편의시설</div><div className="facility-row"><Accessibility size={17} /><span>엘리베이터</span><strong><span data-lds-roll="">{elevatorCount ? `${elevatorCount}대` : "확인 중"}</span></strong></div><div className="facility-row"><Toilet size={17} /><span>화장실</span><strong>{restroomLabel}</strong></div><div className="facility-row"><MapPin size={17} /><span>가까운 출구</span><strong>{amenity?.toilet?.out_gate_desc ? amenity.toilet.out_gate_desc.split(" ")[0] : "지도에서 선택"}</strong></div></section>
          <section className="inspector-section inspector-weather"><div className="section-label">현재 날씨</div><div className="weather-row"><strong><span data-lds-roll="">{weather?.temperature != null ? `${weather.temperature}°C` : "확인 중"}</span></strong><span>{weather?.label || "위치 권한 대기"}</span>{weather?.wind != null && <small>바람 {weather.wind}m/s</small>}</div></section>
          <section className="inspector-section inspector-bus"><div className="section-label">버스 도착 {busStopName && <span className="section-state">{busStopName}</span>}</div>{busArrivalLoading && !busArrivals.length ? <div className="lds-skeleton-group" aria-busy="true" aria-label="버스 도착 정보 불러오는 중"><span className="lds-skeleton lds-skeleton--text" aria-hidden="true" /><span className="lds-skeleton lds-skeleton--text" aria-hidden="true" /></div> : busArrivals.length ? <div className="bus-arrival-list">{busArrivals.slice(0, 3).map((bus: any, idx: number) => <div className="bus-arrival-row" key={`${bus.routeNo}-${idx}`}><strong>{bus.routeNo || "버스"}</strong><span>{bus.arrivalTime > 0 ? `${Math.ceil(bus.arrivalTime / 60)}분 후` : "곧 도착"}</span><small>{bus.remainStops ? `${bus.remainStops}정류장 전` : ""}{bus.isLowFloor ? " · 저상" : ""}</small></div>)}</div> : <div className="empty-inline">주변 정류장을 선택하면 실시간 도착을 표시합니다</div>}</section>
          <section className="inspector-section inspector-route"><div className="section-label">경로 검색</div><div className="route-strategy" role="group" aria-label="경로 우선순위"><button type="button" className={mapProps.selectedStrategy === "time" ? "is-active" : ""} onClick={() => (mapProps.onStrategyChange as ((s: string) => void) | undefined)?.("time")}>빠른 길</button><button type="button" className={mapProps.selectedStrategy === "transfer" ? "is-active" : ""} onClick={() => (mapProps.onStrategyChange as ((s: string) => void) | undefined)?.("transfer")}>환승 적게</button></div>
            <div className="route-inline">
              <div className="route-field" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActiveField((f) => (f === "start" ? null : f)); }}>
                <input id="metro-route-start" value={startInput} onChange={(e) => setStartInput(e.target.value)} onFocus={() => setActiveField("start")} onKeyDown={(e) => { if (e.key === "Enter") { setActiveField(null); submitRoute(e.currentTarget); } }} placeholder="출발" aria-label="출발" autoComplete="off" role="combobox" aria-expanded={activeField === "start"} aria-controls="metro-route-start-list" />
                {suggestList("start", startInput)}
              </div>
              <ArrowRight size={16} />
              <div className="route-field" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActiveField((f) => (f === "dest" ? null : f)); }}>
                <input id="metro-route-dest" value={destinationInput} onChange={(e) => setDestinationInput(e.target.value)} onFocus={() => setActiveField("dest")} onKeyDown={(e) => { if (e.key === "Enter") { setActiveField(null); submitRoute(e.currentTarget); } }} placeholder="도착" aria-label="도착" autoComplete="off" role="combobox" aria-expanded={activeField === "dest"} aria-controls="metro-route-dest-list" />
                {suggestList("dest", destinationInput)}
              </div>
              <button ref={routeSearchBtnRef} type="button" onClick={(e) => submitRoute(e.currentTarget)}>검색</button>
            </div>
            {routeSummary && <div className="route-summary"><strong>{routeSummary}</strong><span>현재 선택 경로</span></div>}</section>
          <div className="data-status-strip" role="status" aria-label="데이터 연결 상태"><button type="button" className="info-tooltip data-status-tip" aria-label="데이터 연결 상태" data-tip={DATASET_STATUS.map(({ label, item }) => `${label} ${item?.state === "ok" ? "정상" : item?.state === "unavailable" ? "없음" : "지연"}`).join(" · ")}><Info size={14} /></button></div>
        </aside>
      </div>
    </main>
  );
}
