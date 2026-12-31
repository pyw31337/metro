'use client';

import { useEffect } from 'react';

type LetsAuthApi = { mount: (selector: string) => void };

const SDK_SRC = 'https://pyw31337.github.io/lets-sdk/sdk/lets-auth.js?v=20261220a';

/**
 * 렛츠 통합 로그인 바(검색·알림·마이페이지)를 머리말에 붙인다.
 *
 * Next.js 앱에서는 SDK 를 <head> 에서 바로 불러오면 하이드레이션 전에 <head>·<html> 에
 * 노드를 더해 서버 HTML 과 달라지고 React 오류(#418)가 난다.
 * 그래서 이 앱은 <html data-lets-nobar> 로 자동 부착을 끄고, 하이드레이션이 끝난 뒤에
 * SDK 를 직접 불러와 머리말 안의 빈 슬롯([data-lets-account])에 채운다.
 */
export default function LetsAuthMount() {
    useEffect(() => {
        let tries = 0;
        let timer = 0;
        let stopped = false;

        const fill = () => {
            const api = (window as unknown as { LetsAuth?: LetsAuthApi }).LetsAuth;
            const slot = document.querySelector('.metro-header-actions [data-lets-account]');
            if (!api || !slot) return false;
            api.mount('.metro-header-actions');
            return !!slot.querySelector('.lauth-btn');
        };

        const start = () => {
            if (stopped || fill()) return;
            timer = window.setInterval(() => {
                if (stopped || fill() || ++tries > 40) window.clearInterval(timer);
            }, 250);
        };

        if ((window as unknown as { LetsAuth?: unknown }).LetsAuth) {
            start();
        } else {
            const el = document.createElement('script');
            el.src = SDK_SRC;
            el.defer = true;
            el.addEventListener('load', start);
            document.head.appendChild(el);
        }

        return () => {
            stopped = true;
            window.clearInterval(timer);
        };
    }, []);

    return null;
}
