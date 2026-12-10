'use client';

import { useEffect } from 'react';

/**
 * ⓘ 말풍선 — 데스크톱 title 툴팁은 손가락 화면에서 열리지 않고, 화면 아래·고정 바 근처에서는
 * 가려 보이지 않는다. 그래서 [data-tip] 요소를 눌렀을 때 body에 position:fixed 말풍선을
 * 직접 그린다. z-index를 아주 높게 두고, 아래 공간이 모자라면 위로 뒤집으며, 좌우 끝에서
 * 화면 안으로 밀어 넣어 잘리지 않게 한다.
 */
export default function Tooltips() {
  useEffect(() => {
    const Z = 2147483000, MARGIN = 10, GAP = 9;
    const bubble = document.createElement('div');
    bubble.className = 'lds-tip-bubble';
    bubble.setAttribute('role', 'tooltip');
    document.body.appendChild(bubble);
    let openFor: HTMLElement | null = null;

    const hide = () => {
      bubble.classList.remove('on');
      if (openFor) { openFor.setAttribute('aria-expanded', 'false'); openFor = null; }
    };

    const place = (el: HTMLElement) => {
      const tip = el.getAttribute('data-tip') || '';
      if (!tip) return hide();
      bubble.textContent = tip;
      bubble.classList.add('on');
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth, vh = window.innerHeight;
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
      const below = r.top < bh + GAP + MARGIN;
      let top = below ? r.bottom + GAP : r.top - GAP - bh;
      let left = r.left + r.width / 2 - bw / 2;
      left = Math.max(MARGIN, Math.min(left, vw - bw - MARGIN));
      if (top + bh > vh - MARGIN) top = Math.max(MARGIN, vh - MARGIN - bh);
      if (top < MARGIN) top = MARGIN;
      bubble.style.left = `${Math.round(left)}px`;
      bubble.style.top = `${Math.round(top)}px`;
      openFor = el;
      el.setAttribute('aria-expanded', 'true');
    };

    const target = (e: Event) =>
      (e.target instanceof Element ? e.target.closest('[data-tip]') : null) as HTMLElement | null;

    const onClick = (e: MouseEvent) => {
      const t = target(e);
      if (!t) { if (openFor) { openFor.classList.remove('open'); hide(); } return; }
      e.preventDefault();
      const wasOpen = t.classList.contains('open');
      if (openFor) openFor.classList.remove('open');
      if (wasOpen) { hide(); return; }
      t.classList.add('open');
      place(t);
    };
    const onOver = (e: MouseEvent) => { const t = target(e); if (t) place(t); };
    const onOut = (e: MouseEvent) => { const t = target(e); if (t && !t.classList.contains('open')) hide(); };
    const onFocusIn = (e: FocusEvent) => { const t = target(e); if (t) place(t); };
    const onFocusOut = (e: FocusEvent) => { const t = target(e); if (t && !t.classList.contains('open')) hide(); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openFor) { const t = openFor; t.classList.remove('open'); hide(); t.focus(); }
    };
    const onScroll = () => { if (openFor) place(openFor); };

    document.addEventListener('click', onClick, true);
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
      bubble.remove();
    };
  }, []);
  return null;
}
