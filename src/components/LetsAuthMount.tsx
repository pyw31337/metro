'use client';

import { useEffect } from 'react';

type LetsAuthApi = { mount: (selector: string) => void };

/**
 * 렛츠 통합 로그인 바(검색·알림·마이페이지)를 머리말에 붙인다.
 *
 * lets-auth.js 는 DOMContentLoaded 즈음 스스로 머리말을 찾아 붙이는데, Next.js 앱에서는
 * 그 시점이 하이드레이션 전이라 서버 HTML 과 달라져 React 오류(#418)가 난다.
 * 그래서 이 앱은 <html data-lets-nobar> 로 자동 부착을 끄고, 하이드레이션 뒤에
 * 머리말 안의 빈 슬롯(.metro-header-actions [data-lets-account])에 직접 채운다.
 */
export default function LetsAuthMount() {
    useEffect(() => {
        let tries = 0;
        let timer = 0;

        const fill = () => {
            const api = (window as unknown as { LetsAuth?: LetsAuthApi }).LetsAuth;
            const slot = document.querySelector('.metro-header-actions [data-lets-account]');
            if (!api || !slot) return false;
            api.mount('.metro-header-actions');
            return !!slot.querySelector('.lauth-btn');
        };

        if (fill()) return;
        timer = window.setInterval(() => {
            if (fill() || ++tries > 40) window.clearInterval(timer);
        }, 250);

        return () => window.clearInterval(timer);
    }, []);

    return null;
}
