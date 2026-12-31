# 렛츠메트로 역 원장

npm run build와 Pages 배포 워크플로는 public/data/master-subway.json에서 원장을 생성하고 정적 빌드를 검증합니다.

- 생성: npm run ledger:build
- 정적 빌드 검증: npm run ledger:check
- 인덱스: /metro/ledger/index.json
- 이름 샤드: /metro/ledger/name-shards/station/{00~ff}.json — SDK 및 레지스트리가 읽는 경로
- 동일 사본: /metro/ledger/name-shards/metro_station/{00~ff}.json
- 주변 역 조회: /metro/ledger/geo/metro_station.json — WGS84 lat, lng
- 캐노니컬 상세 주소: https://pyw31337.github.io/metro/?station={id}

data/ledger-station-ids.json은 영구 ID 매핑입니다. 기존 매핑을 삭제하거나 다른 역에 재사용하지 마세요.
역명이 바뀌면 새 역명을 기존 ID에 연결하고 이전 매핑도 보존합니다.
동명이거나 별칭이 겹치는 이름은 모든 후보를 보존하므로 SDK가 임의의 역으로 연결하지 않습니다.

tests/fixtures/lets-entity.cjs는 테스트용 lets/sdk/lets-entity.js 사본입니다.
