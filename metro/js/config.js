/**
 * js/config.js
 * API Keys and Global Configurations
 * ⚠️ 보안: 공개 저장소이므로 실제 키를 커밋하지 않는다. 로컬에서 실행할 때만 값을 채우고 커밋하지 말 것.
 * 운영(GitHub Pages)은 이 폴더를 배포하지 않는다. 운영 키는 Actions secrets·Cloudflare Worker secret 에만 둔다.
 */
const CONFIG = {
    // 카카오맵 JavaScript 키
    KAKAO_MAP_KEY: '',
    
    // 서울 데이터 광장 인증키
    SEOUL_API_KEY: '',
    
    // 공공데이터포털 일반 인증키 (버스/화장실 공통 사용)
    // 인코딩된 상태 그대로 저장하여 API 호출 시 사용
    PUBLIC_DATA_KEY: ''
};

// 전역 객체로 노출
window.METRO_CONFIG = CONFIG;
