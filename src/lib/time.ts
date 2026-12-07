// Asia/Tokyo を前提にした日時のパースと表示。
// CSV の日時は "YYYY-MM-DD HH:mm"（日本時間の壁時計）で記録する。

const TZ = 'Asia/Tokyo';

/** "YYYY-MM-DD HH:mm"（日本時間）を正しい瞬間(Date)に変換 */
export function parseTokyo(value: string): Date {
  const v = (value || '').trim();
  if (!v) return new Date('Invalid');
  // 日付のみ（時刻なし）も許容
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return new Date('Invalid');
  const [, y, mo, d, hh = '00', mm = '00'] = m;
  // +09:00 固定（日本に夏時間はない）
  return new Date(`${y}-${mo}-${d}T${hh}:${mm}:00+09:00`);
}

export function isValidDate(d: Date): boolean {
  return d instanceof Date && !Number.isNaN(d.getTime());
}

const weekday = ['日', '月', '火', '水', '木', '金', '土'];

/** 曜日インデックス（0=日）を東京基準で返す */
export function tokyoDay(d: Date): number {
  const s = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(d);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(s);
}

/** 東京時間の年/月/日を取り出す */
export function tokyoYMD(d: Date): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

/** "YYYY-MM-DD"（東京）。カレンダーのキーに使用 */
export function tokyoDateKey(d: Date): string {
  const { y, m, d: dd } = tokyoYMD(d);
  return `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

/** 「12月12日(土)」 */
export function fmtDate(d: Date): string {
  const { m, d: dd } = tokyoYMD(d);
  return `${m}月${dd}日(${weekday[tokyoDay(d)]})`;
}

/** 「2026年12月12日(土)」 */
export function fmtDateFull(d: Date): string {
  const { y } = tokyoYMD(d);
  return `${y}年${fmtDate(d)}`;
}

/** 「14:00」 */
export function fmtTime(d: Date): string {
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

/** 「12月12日(土) 14:00〜16:00」 */
export function fmtRange(start: Date, end: Date): string {
  const base = `${fmtDate(start)} ${fmtTime(start)}`;
  if (isValidDate(end)) return `${base}〜${fmtTime(end)}`;
  return base;
}

/** Googleカレンダー用 UTC basic format: YYYYMMDDTHHMMSSZ */
function toGCalUTC(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** 「Googleカレンダーに登録」リンク（予定を事前入力） */
export function googleCalendarUrl(opts: {
  title: string;
  start: Date;
  end: Date;
  location?: string;
  details?: string;
}): string {
  const start = toGCalUTC(opts.start);
  const end = isValidDate(opts.end)
    ? toGCalUTC(opts.end)
    : toGCalUTC(new Date(opts.start.getTime() + 60 * 60 * 1000));
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: opts.title,
    dates: `${start}/${end}`,
    ctz: TZ,
  });
  if (opts.location) p.set('location', opts.location);
  if (opts.details) p.set('details', opts.details);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** ISO 8601 with +09:00（JSON-LD 用） */
export function isoTokyo(d: Date): string {
  // 例: 2026-12-12T14:00:00+09:00
  const { y, m, d: dd } = tokyoYMD(d);
  const hh = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t: string) => hh.find((p) => p.type === t)?.value ?? '00';
  return `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}T${g('hour')}:${g('minute')}:${g('second')}+09:00`;
}
