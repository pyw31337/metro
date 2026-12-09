import Link from 'next/link';

/**
 * 정적 내보내기(output: 'export')에서 없는 주소로 들어왔을 때 보여 주는 화면.
 * 홈 셸을 그대로 복사하지 않고, 렛츠메트로 첫 화면으로 돌아가는 길만 남긴다.
 */
export default function NotFound() {
    return (
        <main
            style={{
                display: 'grid',
                placeItems: 'center',
                minHeight: '100dvh',
                margin: 0,
                padding: '24px 20px calc(24px + env(safe-area-inset-bottom))',
                background: 'var(--background, #f6f6f4)',
                color: 'var(--foreground, #18181b)',
                wordBreak: 'keep-all',
                textAlign: 'center',
            }}
        >
            <div style={{ width: '100%', maxWidth: 440 }}>
                <Link
                    href="/"
                    style={{ display: 'inline-block', margin: '0 0 28px', color: '#2563eb', fontSize: 14, fontWeight: 700, letterSpacing: '.02em', textDecoration: 'none' }}
                >
                    렛츠메트로
                </Link>
                <p style={{ margin: 0, color: '#b4470a', fontSize: 12, fontWeight: 800, letterSpacing: '.18em' }}>404 · NOT FOUND</p>
                <h1 style={{ margin: '8px 0 10px', fontSize: 'clamp(22px, 6vw, 28px)', lineHeight: 1.35, letterSpacing: '-.04em' }}>
                    페이지를 찾을 수 없습니다
                </h1>
                <p style={{ margin: 0, color: '#5b6b7e', fontSize: 15, lineHeight: 1.6 }}>
                    주소가 바뀌었거나 없어진 화면입니다.<br />첫 화면에서 실시간 지도와 도착 정보를 확인해 주세요.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 28 }}>
                    <Link
                        href="/"
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 46, padding: '0 20px', borderRadius: 999, background: '#2563eb', color: '#fff', fontSize: 15, fontWeight: 700, textDecoration: 'none' }}
                    >
                        실시간 지도 보기
                    </Link>
                    <a
                        href="https://pyw31337.github.io/all/"
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 46, padding: '0 20px', borderRadius: 999, border: '1px solid #d5dde5', color: '#18181b', fontSize: 15, fontWeight: 700, textDecoration: 'none' }}
                    >
                        다른 서비스 보기
                    </a>
                </div>
            </div>
        </main>
    );
}
