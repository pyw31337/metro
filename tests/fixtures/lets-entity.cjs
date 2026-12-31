/* 렛츠 공용 엔티티 링커 — lets-entity.js (v1 · 2026-12-30)
   ────────────────────────────────────────────────────────────────────────
   서비스 간 개체(인물·기관·사건·이슈·법령·판례·상품·작품·곡·공연·종목·캠핑장·CCTV…)를
   캐노니컬 URL 로 이어 주는 공용 SDK. 템플릿의 단일 진실 소스는
   config/entity_registry.json 이고, 이 파일 안에 같은 내용이 내장되어 있다(네트워크 없는 url()).

     <script defer src="https://pyw31337.github.io/lets-sdk/sdk/lets-entity.js?v=20261230"></script>

   제공하는 것
     · LetsEntity.url(kind, id|{…}, opts?)    — 순수 URL 빌더 (네트워크 없음 · 잘못된 ID 면 null)
     · LetsEntity.normalize(kind, raw, opts?) — ID 정규화 (Q123·wd:Q123·wd-Q123 → wd-Q123, 6자리 종목 → .KS/.KQ …)
     · LetsEntity.resolve(kind, name)         — 이름→ID 해석 샤드(1개만 fetch · 세션 캐시). 동명이인이면 목록으로 폴백
     · LetsEntity.link(kind, {id,name})       — 안전한 <a class="lds-entity"> HTML 문자열
     · LetsEntity.bind(root?)                 — [data-lets-entity][data-id|data-name] 요소를 링크로 승격

   원칙: ID 가 있으면 즉시 캐노니컬 상세로, 이름만 있으면 폴백(검색·목록)으로.
         동명이인(2명 이상)은 절대 첫 후보로 꽂지 않고 목록/검색으로 보낸다.
   출력 텍스트는 항상 이스케이프하고, href 는 레지스트리 템플릿으로만 만든다(외부 입력을 그대로 href 에 쓰지 않음).
*/
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LetsEntity = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /* 내장 레지스트리 — config/entity_registry.json 과 바이트 단위로 같아야 한다(tests/test_entity_registry.py 검사). */
  var REGISTRY = /*LETS_ENTITY_REGISTRY_START*/{"schema":"lets.entity_registry.v1","updated_at":"2026-12-31","base":"https://pyw31337.github.io/","notes":["렛츠 서비스 간 엔티티 링크의 단일 진실 소스(SSOT). URL 템플릿 문자열은 이 파일에만 둔다.","sdk/lets-entity.js 안에도 같은 내용이 내장되어 있다(네트워크 없는 url()를 위해). 둘이 어긋나면 tests/test_entity_registry.py 가 실패한다.","모든 템플릿은 2026-12-30 라이브 GitHub Pages HTTP 200 실측으로 확인했다(scripts/check-entity-links.py 로 재검증).","이름 해석 샤드 규칙: NFKC 정규화 → 소문자 → 공백 정리 후 h = (h * 31 + codePoint) % 256 → 2자리 16진수."],"name_shard":{"rule":"NFKC -> lowercase -> collapse whitespace; h = (h * 31 + codePoint) % 256; 2-digit lowercase hex","buckets":256},"services":{"people":{"label":"렛츠피플","home":"people/"},"news":{"label":"렛츠뉴스","home":"news/"},"law":{"label":"렛츠로","home":"law/"},"insu":{"label":"렛츠인슈","home":"insu/"},"art":{"label":"렛츠아트","home":"art/"},"music":{"label":"렛츠뮤직","home":"music/"},"culture":{"label":"렛츠컬처","home":"culture/"},"asset":{"label":"렛츠에셋","home":"asset/"},"camp":{"label":"렛츠캠프","home":"camp/"},"cctv":{"label":"렛츠뷰","home":"cctv/"},"cart":{"label":"렛츠카트","home":"cart/"},"meat":{"label":"렛츠미트","home":"meat/"},"metro":{"label":"렛츠메트로","home":"metro/"},"hair":{"label":"렛츠헤어","home":"hair/"},"calendar":{"label":"렛츠캘린더","home":"calendar/"},"limery":{"label":"라임리","home":"limery/"},"pick":{"label":"렛츠픽","home":"pick/"},"lets":{"label":"렛츠 허브","home":"lets/"},"all":{"label":"PYW Hub","home":"all/"}},"deprecated":[{"pattern":"law/statutes.html?q=","reason":"statutes.js 는 q 를 읽지 않는다 — 6자리 법령ID(statute)로 링크한다"},{"pattern":"culture/p/","reason":"정적 상세 p/<id>/ 는 400건만 있다(나머지 404) — 기본은 culture/#p=<id>"},{"pattern":"cctv/?q=","reason":"렛츠뷰 앱은 q 를 읽지 않는다 — ?cctv=<id>"},{"pattern":"cart/?q=","reason":"렛츠카트 검색은 catalog/?q=<이름>"},{"pattern":"meat/?q=","reason":"렛츠미트 앱은 q 를 읽지 않는다 — 상세 URL 신설 전까지 서비스 홈"}],"kinds":{"person":{"owner":"people","label":"인물","template":"people/person.html?id={id}","id_pattern":"^wd-Q[1-9]\\d*$","normalize":[{"pattern":"^Q([1-9]\\d*)$","to":"wd-Q{1}"},{"pattern":"^wd[:-]Q?([1-9]\\d*)$","to":"wd-Q{1}"},{"pattern":"^(?:https?://)?(?:www\\.)?wikidata\\.org/wiki/Q([1-9]\\d*)/?$","to":"wd-Q{1}"}],"fallback":"people/people.html?q={name}","name_index":{"template":"people/data/search/exact/{shard}.json","format":"people_exact_v1"},"note":"캐노니컬 ID는 wd-Q(하이픈). Q123·wd:Q123·wd-Q123·위키데이터 URL 은 normalize 가 wd-Q123 으로 바꾼다. 이름만 있으면 피플 검색으로 폴백."},"org":{"owner":"people","label":"기관·단체","template":"people/org.html?id={id}","id_pattern":"^org-[0-9a-f]{12}$","fallback":"people/orgs.html?q={name}","name_index":{"template":"people/ledger/name-shards/org/{shard}.json","format":"ledger_shard_v1"}},"case":{"owner":"people","label":"사건 이력","template":"people/case.html?id={id}","id_pattern":"^[a-z0-9][a-z0-9-]*$","fallback":"people/crime.html","note":"피플 사건 원장의 slug(예 itaewon). 폴백은 사건·재판 목록.","name_index":{"template":"people/ledger/name-shards/case/{shard}.json","format":"ledger_shard_v1"}},"issue":{"owner":"news","label":"이슈","template":"news/?issue={id}","id_pattern":"^i[0-9a-f]{8}$","fallback":null,"name_index":{"template":"news/ledger/name-shards/issue/{shard}.json","format":"ledger_shard_v1"}},"news_entity":{"owner":"news","label":"뉴스 엔티티","template":"news/e/?k={name}","id_pattern":null,"input":"name","fallback":"news/","note":"이름으로 여는 뉴스 엔티티 페이지(e/?k=<이름>). v2/persons/?q= 는 구 경로라 쓰지 않는다."},"statute":{"owner":"law","label":"법령","template":"law/statutes.html?law={id}","id_pattern":"^\\d{6}$","pad":6,"fallback":null,"note":"6자리 국가법령정보센터 법령ID(예 001206). statutes.html?q= 는 지원하지 않는다(2026-12-30 실측). 법령명은 이름 해석 인덱스로 ID 를 먼저 얻는다.","name_index":{"template":"law/ledger/name-shards/statute/{shard}.json","format":"ledger_shard_v1"}},"precedent":{"owner":"law","label":"판례·결정","template":"law/cases.html?t={t}&id={id}&y={y}","id_pattern":"^\\d+$","defaults":{"t":"prec"},"param_patterns":{"t":"^(prec|detc|expc|decc)$","y":"^\\d{4}$"},"aliases":{"seq":"id","year":"y"},"fallback":"law/cases.html?q={name}","note":"id 는 법제처 precSeq(렛츠로 판례 id 와 같은 번호). y(결정 연도)가 없으면 상세가 열리지 않아 링크를 만들지 않는다.","name_index":{"template":"law/ledger/name-shards/precedent/{shard}.json","format":"ledger_shard_v1"}},"bill":{"owner":"law","label":"의안","template":"law/bills.html?no={id}","id_pattern":"^\\d+$","fallback":"law/bills.html?q={name}","name_index":{"template":"law/ledger/name-shards/bill/{shard}.json","format":"ledger_shard_v1"}},"insu_product":{"owner":"insu","label":"보험 상품","template":"insu/product/{id}.html","id_pattern":"^[0-9a-f]{14}$","fallback":"insu/","note":"캐노니컬은 product/<k>.html. product.html?k=·?id= 도 같은 화면이지만 링커는 상세 정적 주소를 쓴다.","name_index":{"template":"insu/ledger/name-shards/product/{shard}.json","format":"ledger_shard_v1"}},"insu_insurer":{"owner":"insu","label":"보험사","template":"insu/terms.html?insurer={name}","id_pattern":null,"input":"name","fallback":"insu/market.html","note":"보험사 식별은 회사명(예 삼성화재).","name_index":{"template":"insu/ledger/name-shards/insurer/{shard}.json","format":"ledger_shard_v1"}},"insu_scene":{"owner":"insu","label":"청구 시나리오","template":"insu/situations.html?scene={id}","id_pattern":"^[a-z0-9_]+$","fallback":"insu/situations.html","name_index":{"template":"insu/ledger/name-shards/scene/{shard}.json","format":"ledger_shard_v1"}},"artwork":{"owner":"art","label":"작품","template":"art/w/{id}.html","id_pattern":"^[a-z][a-z0-9]*_[A-Za-z0-9][A-Za-z0-9_-]*$","normalize":[{"pattern":"^Q(\\d+)$","to":"wd_Q{1}"},{"pattern":"^wd[:-]Q?(\\d+)$","to":"wd_Q{1}"},{"pattern":"^(?:https?://)?(?:www\\.)?wikidata\\.org/wiki/Q(\\d+)/?$","to":"wd_Q{1}"}],"fallback":"art/","note":"작품 ID 는 wd_Q… · met_… · emu_… · si_… 처럼 <출처>_<코드> 꼴(실측 14,000건 전수 통과).","name_index":{"template":"art/ledger/name-shards/artwork/{shard}.json","format":"ledger_shard_v1"}},"art_artist":{"owner":"art","label":"작가","template":"art/collection.html?type=artist&id={id}","id_pattern":"^a-[a-z0-9][a-z0-9-]*$","fallback":"art/collection.html?type=artist","name_index":{"template":"art/ledger/name-shards/artist/{shard}.json","format":"ledger_shard_v1"}},"art_museum":{"owner":"art","label":"미술관","template":"art/collection.html?type=museum&id={id}","id_pattern":"^[a-z0-9][a-z0-9_-]*$","fallback":"art/collection.html?type=museum"},"music_track":{"owner":"music","label":"곡","template":"music/player.html?id={id}","id_pattern":"^[A-Za-z0-9][A-Za-z0-9._-]*$","fallback":"music/","name_index":{"template":"music/ledger/name-shards/track/{shard}.json","format":"ledger_shard_v1"}},"music_playlist":{"owner":"music","label":"재생목록","template":"music/playlists.html?pl={id}","id_pattern":"^[a-z0-9][a-z0-9-]*$","fallback":"music/playlists.html"},"culture_item":{"owner":"culture","label":"공연·전시","template":"culture/#p={id}","detail_template":"culture/p/{id}/","detail_flag":"exported","detail_max_exported":400,"id_pattern":"^[A-Za-z0-9가-힣_~][A-Za-z0-9가-힣_~.-]*$","fallback":"culture/","note":"정적 상세 p/<id>/ 는 400건만 내보내진다(8,048건 중 5%, 2026-12-30 실측, 나머지 404). 기본은 SPA 모달 #p=<id>, exported:true 일 때만 p/<id>/. id 는 데이터의 원본 id(한글 가능, 퍼센트 인코딩 전).","name_index":{"template":"culture/ledger/name-shards/item/{shard}.json","format":"ledger_shard_v1"}},"stock":{"owner":"asset","label":"종목","template":"asset/#/s/{id}","id_pattern":"^[A-Za-z0-9][A-Za-z0-9._]{0,15}$","aliases":{"code":"id","ticker":"id"},"market_suffix":{"KOSPI":".KS","KOSDAQ":".KQ","코스피":".KS","코스닥":".KQ"},"default_suffix":".KS","fallback":"asset/","note":"6자리 국내 종목코드는 시장 접미(.KS/.KQ)가 붙어야 #/s/ 가 열린다(시장 미지정은 .KS). 미국 티커 · 새 코드(예 AAPL.O, 0126Z0)는 그대로 쓴다.","name_index":{"template":"asset/ledger/name-shards/stock/{shard}.json","format":"ledger_shard_v1"}},"apt":{"owner":"asset","label":"아파트 단지","template":"asset/#/apt/{gu}/{name}/{guName}","aliases":{"code":"gu","umd":"guName"},"param_patterns":{"gu":"^\\d{5}$"},"fallback":"asset/#/realty","note":"gu=구 시군구 코드 5자리(예 11530), name=단지명, guName=구·동명(예 구로동).","name_index":{"template":"asset/ledger/name-shards/apt/{shard}.json","format":"ledger_shard_v1"}},"camp_place":{"owner":"camp","label":"캠핑장","template":"camp/place/{id}/","id_pattern":"^\\d+$","fallback":"camp/","name_index":{"template":"camp/ledger/name-shards/place/{shard}.json","format":"ledger_shard_v1"}},"cctv_camera":{"owner":"cctv","label":"CCTV","template":"cctv/?cctv={id}","id_pattern":"^[A-Za-z0-9가-힣][A-Za-z0-9가-힣 _\\-\\[\\]().,/]{0,79}$","fallback":"cctv/","note":"렛츠뷰 앱은 ?q= 를 읽지 않는다(2026-12-30 실측). 카메라 id 는 ?cctv=<id> 로 연다. 일부 NTIC id 에는 대괄호·공백이 있다."},"cart_query":{"owner":"cart","label":"상품 검색","template":"cart/catalog/?q={name}","id_pattern":null,"input":"name","fallback":"cart/","note":"상품 상세 URL 은 아직 없다(시트 모달). 카탈로그 검색 catalog/?q=<이름>. 루트 ?q= 는 읽지 않는다."},"metro_station":{"owner":"metro","label":"지하철역","template":"metro/?station={id}","id_pattern":"^[A-Za-z0-9_-]+$","fallback":"metro/","name_index":{"template":"metro/ledger/name-shards/station/{shard}.json","format":"ledger_shard_v1"},"note":"렛츠메트로 지하철역 원장(v2)."},"cart_product":{"owner":"cart","label":"구매·핫딜 상품","template":"cart/detail.html?id={id}","id_pattern":"^[a-z0-9][a-z0-9_-]*$","fallback":"cart/catalog/?q={name}","name_index":{"template":"cart/ledger/name-shards/product/{shard}.json","format":"ledger_shard_v1"},"note":"렛츠카트 상품 상세 원장(v2)."},"meat_item":{"owner":"meat","label":"축산 부위·시세","template":"meat/detail.html?id={id}","id_pattern":"^[a-z0-9][a-z0-9_-]*$","fallback":"meat/","name_index":{"template":"meat/ledger/name-shards/item/{shard}.json","format":"ledger_shard_v1"},"note":"렛츠미트 축산 부위·소매 시세 원장(v2)."},"hair_salon":{"owner":"hair","label":"미용실","template":"hair/detail.html?id={id}","id_pattern":"^[a-z0-9][a-z0-9_-]*$","fallback":"hair/","name_index":{"template":"hair/ledger/name-shards/salon/{shard}.json","format":"ledger_shard_v1"},"note":"렛츠헤어 미용실 원장(v2)."}}}/*LETS_ENTITY_REGISTRY_END*/;

  var VERSION = '1.0.0';
  var KINDS = REGISTRY.kinds || {};
  var SERVICES = REGISTRY.services || {};
  var BASE = REGISTRY.base || 'https://pyw31337.github.io/';

  function has(obj, key) { return obj != null && Object.prototype.hasOwnProperty.call(obj, key); }
  function trimStr(v) { return v == null ? '' : String(v).replace(/^\s+|\s+$/g, ''); }
  function compile(pattern) { try { return new RegExp(pattern); } catch (e) { return null; } }
  function fullMatch(re, s) { var m = re.exec(s); return !!m && m[0] === s; }
  function enc(v) { return encodeURIComponent(String(v)); }

  /* 이름 비교용 정규화 — NFKC · 소문자 · 공백 정리 (people exact 샤드와 같은 규칙) */
  function searchText(value) {
    var s = value == null ? '' : String(value);
    if (typeof s.normalize === 'function') s = s.normalize('NFKC');
    s = s.toLowerCase();
    var t = s.replace(/^\s+|\s+$/g, '');
    return t === '' ? '' : t.replace(/\s+/g, ' ');
  }

  /* 이름→샤드: h = (h * 31 + codePoint) % 256 → 2자리 16진수 */
  function shardOf(value) {
    var s = searchText(value), h = 0;
    for (var i = 0; i < s.length;) {
      var cp = s.codePointAt(i);
      h = (h * 31 + cp) % 256;
      i += cp > 0xffff ? 2 : 1;
    }
    var hex = h.toString(16);
    return hex.length < 2 ? '0' + hex : hex;
  }

  /* ID 정규화 — 허용 패턴(normalize)으로 캐노니컬 ID를 만든 뒤 id_pattern 으로 검증한다. 실패하면 null. */
  function normalize(kind, raw, opts) {
    var k = KINDS[kind];
    if (!k || raw == null) return null;
    var s = trimStr(raw);
    if (!s) return null;
    var candidate = s;
    var rules = k.normalize || [];
    for (var i = 0; i < rules.length; i++) {
      var re = compile(rules[i].pattern);
      if (!re) continue;
      var m = re.exec(s);
      if (m && m[0] === s) {
        candidate = String(rules[i].to).replace(/\{(\d+)\}/g, function (_, n) {
          var g = m[Number(n)];
          return g == null ? '' : g;
        });
        break;
      }
    }
    if (kind === 'stock' && /^\d{6}$/.test(candidate)) {
      var mk = opts && opts.market != null ? String(opts.market) : '';
      var map = k.market_suffix || {};
      var suffix = map[mk] || map[mk.toUpperCase()] || k.default_suffix || '.KS';
      candidate = candidate + suffix;
    }
    if (k.pad && /^\d+$/.test(candidate) && candidate.length < k.pad) {
      while (candidate.length < k.pad) candidate = '0' + candidate;
    }
    if (k.id_pattern) {
      var idRe = compile(k.id_pattern);
      if (!idRe || !fullMatch(idRe, candidate)) return null;
    }
    return candidate;
  }

  /* 템플릿 하나를 채운다. 빠진 자리·패턴 위반이 있으면 null. */
  function buildUrl(kind, params) {
    var k = KINDS[kind];
    if (!k) return null;
    var tpl = k.template;
    if (k.detail_template && params[k.detail_flag || 'exported']) tpl = k.detail_template;
    if (!tpl) return null;
    var holders = [];
    tpl.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (_, name) { holders.push(name); return ''; });
    if (holders.indexOf('id') !== -1) {
      if (params.id === undefined || params.id === null) return null;
      var id = normalize(kind, params.id, params);
      if (id === null) return null;
      params.id = id;
    }
    for (var i = 0; i < holders.length; i++) {
      var p = holders[i], v = params[p];
      if (v === undefined || v === null || trimStr(v) === '') return null;
      if (k.param_patterns && k.param_patterns[p]) {
        var re = compile(k.param_patterns[p]);
        if (!re || !fullMatch(re, trimStr(v))) return null;
      }
    }
    var path = tpl.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, function (_, name) {
      return enc(trimStr(params[name]));
    });
    return BASE + path;
  }

  function fallbackFor(kind, name) {
    var k = KINDS[kind], nm = trimStr(name);
    if (!k || !nm || !k.fallback) return null;
    return BASE + (k.fallback.indexOf('{name}') !== -1 ? k.fallback.replace('{name}', enc(nm)) : k.fallback);
  }

  /* 순수 URL 빌더 — 네트워크를 쓰지 않는다.
     url('person', 'wd-Q18733656') / url('person', {name:'조희대'}) / url('precedent', {t:'prec', id:605061, y:2025})
     url('stock', {code:'005930', market:'KOSDAQ'}) / url('culture_item', 'perf_…', {exported:true}) */
  function url(kind, input, opts) {
    var k = KINDS[kind];
    if (!k) return null;
    var params = {};
    if (typeof input === 'string' || typeof input === 'number') {
      params[k.input || 'id'] = String(input);
    } else if (input && typeof input === 'object') {
      for (var key in input) if (has(input, key) && input[key] !== undefined) params[key] = input[key];
    }
    if (opts && typeof opts === 'object') {
      for (var ok in opts) if (has(opts, ok) && opts[ok] !== undefined) params[ok] = opts[ok];
    }
    var aliases = k.aliases || {};
    for (var a in aliases) {
      if (has(aliases, a) && params[a] !== undefined && params[aliases[a]] === undefined) params[aliases[a]] = params[a];
    }
    var defaults = k.defaults || {};
    for (var d in defaults) {
      if (has(defaults, d) && (params[d] === undefined || params[d] === '')) params[d] = defaults[d];
    }
    var built = buildUrl(kind, params);
    if (built) return built;
    return fallbackFor(kind, params.name);
  }

  /* ------------------------------------------------------------ 이름 해석 (샤드 1개 fetch + 캐시) */
  var memCache = {};
  var pending = {};

  function cacheKey(kind, shard) {
    return 'lets.entity.v1.' + kind + '.' + shard + '.' + (REGISTRY.updated_at || '0');
  }
  function cacheGet(key) {
    if (has(memCache, key)) return memCache[key];
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        var raw = sessionStorage.getItem(key);
        if (raw) { var val = JSON.parse(raw); memCache[key] = val; return val; }
      }
    } catch (e) { /* 저장소 꺼짐 */ }
    return null;
  }
  function cacheSet(key, val) {
    memCache[key] = val;
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) sessionStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* 용량 초과·사생활 모드 */ }
  }
  function fetchJson(fetcher, target) {
    return Promise.resolve().then(function () { return fetcher(target); }).then(function (res) {
      if (res && typeof res.json === 'function') {
        if (res.ok === false) throw new Error('HTTP ' + res.status);
        return res.json();
      }
      return res;
    });
  }
  function loadShard(kind, shard, opts) {
    var k = KINDS[kind];
    var tpl = k && k.name_index && k.name_index.template;
    if (!tpl) return Promise.resolve(null);
    var key = cacheKey(kind, shard);
    var cached = cacheGet(key);
    if (cached) return Promise.resolve(cached);
    var shardUrl = BASE + tpl.replace('{shard}', shard);
    var fetcher = (opts && opts.fetch) || (typeof fetch === 'function' ? function (u) { return fetch(u, { credentials: 'omit' }); } : null);
    if (!fetcher) return Promise.resolve(null);
    if (!pending[shardUrl]) {
      pending[shardUrl] = fetchJson(fetcher, shardUrl).then(function (data) {
        cacheSet(key, data);
        delete pending[shardUrl];
        return data;
      }, function (err) {
        delete pending[shardUrl];
        throw err;
      });
    }
    return pending[shardUrl];
  }

  function candidatesFrom(kind, table, text) {
    var k = KINDS[kind];
    var rows = (table && has(table, text) && table[text]) || [];
    var format = k.name_index && k.name_index.format;
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (format === 'people_exact_v1' && Array.isArray(row)) {
        out.push({
          id: row[0], name: row[1] || '',
          description: [row[4], row[6]].filter(Boolean).join(' · '),
          role: row[4] || '',
          rank: typeof row[7] === 'number' ? row[7] : 0
        });
      } else if (row && typeof row === 'object') {
        var item = { id: row.id, name: row.name || row.label || '', description: row.description || row.hint || '', role: row.role || '', rank: typeof row.rank === 'number' ? row.rank : 0 };
        if (row.t != null) item.t = row.t;
        if (row.y != null) item.y = row.y;
        if (row.gu != null) item.gu = row.gu;
        if (row.guName != null) item.guName = row.guName;
        out.push(item);
      }
    }
    out.sort(function (a, b) { return (b.rank || 0) - (a.rank || 0); });
    for (var j = 0; j < out.length; j++) delete out[j].rank;
    return out;
  }

  /* 이름→ID 해석. 결과: { kind, query, found, ambiguous, indexed, id, url, candidates }
     1명이면 상세 URL, 2명 이상(동명이인)이면 ambiguous:true 와 폴백(목록·검색) URL. */
  function resolve(kind, name, opts) {
    var k = KINDS[kind], q = trimStr(name);
    if (!k || !q) return Promise.resolve({ kind: kind, query: q, found: false, ambiguous: false, indexed: false, id: null, url: null, candidates: [] });
    if (!k.name_index) {
      return Promise.resolve({ kind: kind, query: q, found: false, ambiguous: false, indexed: false, id: null, url: fallbackFor(kind, q), candidates: [] });
    }
    var text = searchText(q);
    var shard = shardOf(q);
    return loadShard(kind, shard, opts).then(function (table) {
      var cands = candidatesFrom(kind, table, text);
      if (cands.length === 1) {
        var c0 = cands[0];
        var id = c0.id != null ? normalize(kind, c0.id, opts || {}) : null;
        var urlInput = id ? Object.assign({}, c0, { id: id }) : c0;
        var canonical = url(kind, urlInput);
        return { kind: kind, query: q, found: true, ambiguous: false, indexed: true, id: id, url: canonical || fallbackFor(kind, q), candidates: cands };
      }
      return {
        kind: kind, query: q, found: cands.length > 0, ambiguous: cands.length > 1, indexed: true,
        id: null, url: fallbackFor(kind, q), candidates: cands
      };
    }).catch(function (err) {
      return {
        kind: kind, query: q, found: false, ambiguous: false, indexed: true, id: null,
        url: fallbackFor(kind, q), candidates: [], error: String((err && err.message) || err)
      };
    });
  }

  /* ------------------------------------------------------------ HTML/돔 헬퍼 */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function ownerLabel(kind) {
    var k = KINDS[kind], svc = k && SERVICES[k.owner];
    return svc && svc.label ? svc.label : '';
  }

  /* link('person', { id:'wd-Q18733656', name:'조희대' }) → <a class="lds-entity" …>조희대</a>
     링크를 만들 수 없으면 이스케이프한 텍스트만 돌려준다(링크 없는 글자는 그냥 글자로). */
  function link(kind, input, opts) {
    var k = KINDS[kind];
    var inp = input;
    if (typeof input === 'string' || typeof input === 'number') {
      inp = {};
      inp[k ? (k.input || 'id') : 'id'] = String(input);
    }
    if (!inp || typeof inp !== 'object') return '';
    var text = inp.label != null ? String(inp.label)
      : (inp.name != null && String(inp.name) !== '' ? String(inp.name) : (inp.id != null ? String(inp.id) : ''));
    var target = url(kind, inp, opts);
    if (!target || !k) return esc(text);
    var svc = ownerLabel(kind);
    var title = svc ? svc + '에서 보기 (새 탭)' : '새 탭에서 보기';
    return '<a class="lds-entity" data-entity="' + esc(kind) + '" href="' + esc(target) +
      '" target="_blank" rel="noopener" title="' + esc(title) +
      '" aria-label="' + esc(text + ' — ' + title) + '">' + esc(text) + '</a>';
  }

  /* [data-lets-entity="person"][data-id="wd-Q…"] 또는 [data-name="조희대"] 요소를 링크로 승격한다.
     이미 href 가 있는 <a> 는 건드리지 않는다. SPA 는 뷰를 다시 그린 뒤 재호출한다. */
  function bind(root, opts) {
    var doc = (root && root.ownerDocument) || (typeof document !== 'undefined' ? document : null);
    var scope = root || doc;
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
    var nodes = scope.querySelectorAll('[data-lets-entity]');
    var bound = 0;
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || typeof el.getAttribute !== 'function') continue;
      if (el.getAttribute('data-lets-bound') === '1') continue;
      var kind = el.getAttribute('data-lets-entity');
      var id = el.getAttribute('data-id') || '';
      var name = el.getAttribute('data-name') || '';
      if (!kind || (!id && !name)) continue;
      var target = id ? url(kind, { id: id, name: name || undefined }) : url(kind, { name: name });
      if (!target) continue;
      var tag = String(el.tagName || '').toUpperCase();
      if (tag === 'A') {
        var href = el.getAttribute('href');
        if (href && href !== '#' && href !== 'javascript:void(0)') continue;
        el.setAttribute('href', target);
        var cls = el.getAttribute('class');
        el.setAttribute('class', (cls ? cls + ' ' : '') + 'lds-entity');
        if (!el.getAttribute('target')) el.setAttribute('target', '_blank');
        if (!el.getAttribute('rel')) el.setAttribute('rel', 'noopener');
        var svc1 = ownerLabel(kind);
        if (svc1 && !el.getAttribute('title')) el.setAttribute('title', svc1 + '에서 보기 (새 탭)');
        el.setAttribute('data-lets-bound', '1');
        bound++;
      } else if (el.parentNode && doc && typeof doc.createElement === 'function') {
        var a = doc.createElement('a');
        a.setAttribute('class', 'lds-entity');
        a.setAttribute('href', target);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener');
        a.setAttribute('data-entity', kind);
        a.setAttribute('data-lets-bound', '1');
        var svc = ownerLabel(kind);
        if (svc) a.setAttribute('title', svc + '에서 보기 (새 탭)');
        while (el.firstChild) a.appendChild(el.firstChild);
        if (!a.firstChild && el.textContent) a.textContent = el.textContent;
        el.parentNode.replaceChild(a, el);
        bound++;
      }
    }
    return bound;
  }

  return {
    version: VERSION,
    registry: REGISTRY,
    base: BASE,
    kinds: KINDS,
    services: SERVICES,
    url: url,
    normalize: normalize,
    resolve: resolve,
    link: link,
    bind: bind,
    searchText: searchText,
    shardOf: shardOf
  };
});
