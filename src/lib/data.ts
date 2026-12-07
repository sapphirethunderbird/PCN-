import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { SITE } from '../../site.config.mjs';
import type {
  Group,
  Venue,
  RawEvent,
  EventWithRefs,
  GroupWithEvents,
  ListingPermission,
  ActiveStatus,
} from './types';
import { parseTokyo, isValidDate } from './time';

// ---- CSV 読み込み -----------------------------------------------------

function readCsv<T = Record<string, string>>(file: string): T[] {
  const url = new URL(`../../data/${file}`, import.meta.url);
  const text = readFileSync(url, 'utf-8');
  const res = Papa.parse<T>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });
  return res.data.filter((r: any) => r && Object.keys(r).length > 0);
}

const bool = (v: string | undefined) => String(v ?? '').trim().toLowerCase() === 'true';
const list = (v: string | undefined) =>
  String(v ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').trim());
  return Number.isFinite(n) ? n : null;
};

// ---- 生データ（1回だけ読む） -----------------------------------------

let _cache: {
  groups: Group[];
  venues: Venue[];
  events: RawEvent[];
} | null = null;

function raw() {
  if (_cache) return _cache;

  const groups: Group[] = readCsv('groups.csv').map((r: any) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    target: r.target,
    atmosphere_tags: list(r.atmosphere_tags),
    first_timer_note: r.first_timer_note ?? '',
    kids_ok: bool(r.kids_ok),
    contact: r.contact ?? '',
    links: list(r.links),
    listing_permission: (r.listing_permission || '未確認') as ListingPermission,
    active_status: (r.active_status || '不明') as ActiveStatus,
    verified_at: (r.verified_at || '').trim(),
  }));

  const venues: Venue[] = readCsv('venues.csv').map((r: any) => ({
    id: r.id,
    name: r.name,
    address: r.address ?? '',
    lat: num(r.lat),
    lng: num(r.lng),
    access_note: r.access_note ?? '',
  }));

  const events: RawEvent[] = readCsv('events.csv').map((r: any) => ({
    id: r.id,
    group_id: r.group_id,
    venue_id: r.venue_id,
    starts_at: (r.starts_at || '').trim(),
    ends_at: (r.ends_at || '').trim(),
    fee: r.fee ?? '',
    needs_reservation: bool(r.needs_reservation),
    note: r.note ?? '',
    source_url: r.source_url ?? '',
    updated_by_group: bool(r.updated_by_group),
  }));

  _cache = { groups, venues, events };
  return _cache;
}

// ---- ルール -----------------------------------------------------------

/** 掲載可否ルール: 掲載不可・活動終了は常に非表示。許可設定により未確認も非表示。 */
export function isGroupVisible(g: Group): boolean {
  if (g.listing_permission === '掲載不可') return false;
  if (g.active_status === '活動終了') return false;
  if (SITE.showPermittedOnly && g.listing_permission !== '許可済み') return false;
  return true;
}

/** verified_at が staleDays より古いか */
export function isStale(verified_at: string, now = new Date()): boolean {
  const d = parseTokyo(verified_at);
  if (!isValidDate(d)) return true; // 不明なら古い扱い（注意喚起）
  const ageDays = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays > SITE.staleDays;
}

// ---- 取得用ヘルパー ---------------------------------------------------

export function getVenue(id: string): Venue | null {
  return raw().venues.find((v) => v.id === id) ?? null;
}

export function getVisibleGroups(): Group[] {
  return raw().groups.filter(isGroupVisible);
}

export function getGroup(id: string): Group | null {
  const g = raw().groups.find((x) => x.id === id) ?? null;
  if (!g || !isGroupVisible(g)) return null;
  return g;
}

/** 表示対象の会に属する開催を結合して返す */
function joinedEvents(): EventWithRefs[] {
  const { events } = raw();
  const visibleIds = new Set(getVisibleGroups().map((g) => g.id));
  const out: EventWithRefs[] = [];
  for (const e of events) {
    if (!visibleIds.has(e.group_id)) continue;
    const group = getGroup(e.group_id);
    if (!group) continue;
    const start = parseTokyo(e.starts_at);
    if (!isValidDate(start)) continue;
    out.push({
      ...e,
      start,
      end: parseTokyo(e.ends_at),
      group,
      venue: getVenue(e.venue_id),
    });
  }
  return out;
}

/** 今より後の開催を日付昇順で（トップ・カレンダー・地図の元データ） */
export function getUpcomingEvents(now = new Date()): EventWithRefs[] {
  return joinedEvents()
    .filter((e) => e.start.getTime() >= startOfTokyoDay(now))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** 東京日付の 00:00 の瞬間（当日の過去時刻イベントも「今日」として残す） */
function startOfTokyoDay(now: Date): number {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  return new Date(`${key}T00:00:00+09:00`).getTime();
}

/** 詳細ページ用: 会 + 開催（次回・今後・過去） */
export function getGroupWithEvents(id: string, now = new Date()): GroupWithEvents | null {
  const group = getGroup(id);
  if (!group) return null;
  const all = joinedEvents().filter((e) => e.group_id === id);
  const threshold = startOfTokyoDay(now);
  const upcoming = all
    .filter((e) => e.start.getTime() >= threshold)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const past = all
    .filter((e) => e.start.getTime() < threshold)
    .sort((a, b) => b.start.getTime() - a.start.getTime());
  return {
    group,
    stale: isStale(group.verified_at, now),
    upcoming,
    past,
    next: upcoming[0] ?? null,
  };
}

/** 近くの会・似ている会（同カテゴリ、または次回会場が近い）を最大 n 件 */
export function similarGroups(group: Group, now = new Date(), n = 3): Group[] {
  const others = getVisibleGroups().filter((g) => g.id !== group.id);

  // この会の次回会場（距離比較の基準）
  const myNext = getUpcomingEvents(now).find((e) => e.group_id === group.id);
  const myVenue = myNext?.venue ?? null;

  const scored = others.map((g) => {
    let score = 0;
    if (g.category === group.category) score += 2;
    // 共通の雰囲気タグ
    const shared = g.atmosphere_tags.filter((t) => group.atmosphere_tags.includes(t)).length;
    score += Math.min(shared, 2);
    // 会場が近い（次回会場同士）
    if (myVenue && myVenue.lat != null && myVenue.lng != null) {
      const gNext = getUpcomingEvents(now).find((e) => e.group_id === g.id);
      const gv = gNext?.venue;
      if (gv && gv.lat != null && gv.lng != null) {
        const km = haversineKm(myVenue.lat, myVenue.lng, gv.lat, gv.lng);
        if (km < 3) score += 2;
        else if (km < 8) score += 1;
      }
    }
    return { g, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((s) => s.g);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** フィルタで使うエリア一覧（会場の市区町村名をざっくり抽出） */
export function getAreas(): string[] {
  const now = new Date();
  const areas = new Set<string>();
  for (const e of getUpcomingEvents(now)) {
    if (e.venue) areas.add(areaOf(e.venue));
  }
  return Array.from(areas).sort();
}

/** 住所からエリア名（「山口市○○」の○○部分の手前まで）をざっくり取り出す */
export function areaOf(v: Venue): string {
  const m = v.address.match(/山口市([^0-9０-９\s]+?)(?:[0-9０-９]|丁目|$)/);
  if (m) {
    // 末尾の漢数字（丁目の番号）を落として地区名だけにする
    return m[1].replace(/[一二三四五六七八九十]+$/, '') || m[1];
  }
  return 'その他';
}
