#!/usr/bin/env python3
"""렛츠메트로 공용 검색 색인(/metro/search-index.json) 생성.

lets-auth.js 공용 검색 시트는 각 서비스 루트의 search-index.json 을 읽는다
({ label, count, items: [{ t, u, d, k }] }). 메트로에는 그 파일이 없어서
모바일 머리말 검색이 "검색 색인을 불러오지 못했습니다" 오류를 냈다(2026-12-19 UI 감사).

데이터 출처는 src/data/subway-lines.ts 의 SUBWAY_LINES 한 곳뿐이다.
역 이름은 모든 노선에서 중복을 합치고, 노선 목록을 설명에 적는다.
결과 주소는 ./?station=<역이름> — home 의 ?station= 딥링크가 그 역을 기준 역으로 연다.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "data" / "subway-lines.ts"
OUT = ROOT / "public" / "search-index.json"

LINE_RE = re.compile(r'\{\s*"id":\s*"([^"]+)",\s*"name":\s*"([^"]+)",\s*"color":\s*"(#[0-9A-Fa-f]{3,8})",\s*"stations":\s*\[')
STATION_RE = re.compile(r'\{\s*"name":\s*"([^"]+)",\s*"lat":\s*([-\d.]+),\s*"lng":\s*([-\d.]+)')
# 노선 경계: 각 노선 객체 시작 위치 사이를 자른다.

def main() -> None:
    text = SRC.read_text(encoding="utf-8")
    lines = []
    for m in LINE_RE.finditer(text):
        lines.append((m.start(), m.group(1), m.group(2)))
    lines.sort()
    stations: dict[str, dict] = {}
    line_count = 0
    for i, (pos, lid, lname) in enumerate(lines):
        end = lines[i + 1][0] if i + 1 < len(lines) else len(text)
        # 노선 배열이 끝나는 곳까지만 본다
        chunk = text[pos:end]
        cut = chunk.find("\n        ]")
        if cut > 0:
            chunk = chunk[:cut]
        line_count += 1
        for sm in STATION_RE.finditer(chunk):
            name = sm.group(1).strip()
            if not name:
                continue
            st = stations.setdefault(name, {"name": name, "lines": []})
            if lname not in st["lines"]:
                st["lines"].append(lname)

    items = []
    for st in sorted(stations.values(), key=lambda s: s["name"]):
        name = st["name"]
        ls = st["lines"]
        title = name if name.endswith("역") else name + "역"
        items.append({
            "t": title,
            "u": "./?station=" + name,
            "d": " · ".join(ls) if ls else "지하철역",
            "k": " ".join([name, title] + ls + ["역", "지하철"]),
        })

    payload = {
        "app": "metro",
        "label": "역",
        "updated": "2026-12-19",
        "count": len(items),
        "items": items,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT} — {len(items)} stations / {line_count} lines ({OUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
