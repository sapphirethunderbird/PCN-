// =====================================================================
// クッキーを使わない計測ランタイム（クライアント）
// - QR の ?src= を保持し、全イベントに付与
// - アンケート/修正フォームのリンクに src を引き継ぐ
// - data-ev 属性を持つ要素のクリックを独自イベントとして記録
//
// provider は site.config.mjs で切替（none / cloudflare / plausible）。
// Plausible 選択時は window.plausible(name, {props}) に送信。
// どの provider でも、イベントは sessionStorage にも残し、
// 画面やデバッグで確認できる（集計は provider のダッシュボードで）。
// =====================================================================

type Cfg = { provider: 'none' | 'cloudflare' | 'plausible' };

const SRC_KEY = 'tsudoi.src';
const BUF_KEY = 'tsudoi.events';

function cfg(): Cfg {
  try {
    const el = document.getElementById('site-analytics');
    if (el?.textContent) return JSON.parse(el.textContent) as Cfg;
  } catch {}
  return { provider: 'none' };
}

/** QR の ?src= を取得して保存。初回アクセスを記録。 */
function captureSrc(): string {
  let src = '';
  try {
    const u = new URL(window.location.href);
    const q = u.searchParams.get('src');
    if (q) {
      src = q.slice(0, 40).replace(/[^a-zA-Z0-9_-]/g, '');
      sessionStorage.setItem(SRC_KEY, src);
    } else {
      src = sessionStorage.getItem(SRC_KEY) || '';
    }
  } catch {}
  return src || 'direct';
}

function currentSrc(): string {
  try {
    return sessionStorage.getItem(SRC_KEY) || 'direct';
  } catch {
    return 'direct';
  }
}

declare global {
  interface Window {
    plausible?: (event: string, opts?: { props?: Record<string, string> }) => void;
    tsudoiTrack?: (name: string, props?: Record<string, string>) => void;
  }
}

export function track(name: string, props: Record<string, string> = {}): void {
  const p = { src: currentSrc(), ...props };
  const provider = cfg().provider;

  if (provider === 'plausible' && typeof window.plausible === 'function') {
    window.plausible(name, { props: p });
  }
  // cloudflare は独自イベント非対応のため、ページビューのみ計測（タグ側）。

  // ローカルのデバッグ用バッファ（端末内のみ・集計用途ではない）
  try {
    const buf = JSON.parse(sessionStorage.getItem(BUF_KEY) || '[]');
    buf.push({ t: Date.now(), name, ...p });
    sessionStorage.setItem(BUF_KEY, JSON.stringify(buf.slice(-100)));
  } catch {}

  if (import.meta.env?.DEV) console.debug('[track]', name, p);
}

/** src を引き継ぐリンク（フォーム等）の href に付与 */
function carrySrcToLinks(src: string): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-carry-src]').forEach((a) => {
    try {
      const u = new URL(a.href);
      u.searchParams.set('src', src);
      a.href = u.toString();
    } catch {}
  });
}

function init(): void {
  const src = captureSrc();
  carrySrcToLinks(src);
  window.tsudoiTrack = track;

  // ページ種別の記録
  const page = document.body.getAttribute('data-page') || 'other';
  const gid = document.body.getAttribute('data-group') || '';
  track('pageview', gid ? { page, group: gid } : { page });

  // data-ev クリック委譲
  document.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement)?.closest<HTMLElement>('[data-ev]');
    if (!t) return;
    const name = t.getAttribute('data-ev') || 'click';
    const props: Record<string, string> = {};
    const g = t.getAttribute('data-group') || gid;
    if (g) props.group = g;
    const extra = t.getAttribute('data-ev-label');
    if (extra) props.label = extra;
    track(name, props);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
