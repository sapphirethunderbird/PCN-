// =====================================================================
// データ検証スクリプト（npm run validate / ビルド時に自動実行）
// CSV の問題を洗い出し、build-report.md に書き出す。
// 警告があってもビルドは止めない（exit 0）。運用担当が確認するための一覧。
// =====================================================================

import { readFileSync, writeFileSync } from 'node:fs';
import Papa from 'papaparse';
import { SITE } from '../site.config.mjs';

const DATA = new URL('../data/', import.meta.url);
const REPORT = new URL('../build-report.md', import.meta.url);

function readCsv(name) {
  const text = readFileSync(new URL(name, DATA), 'utf-8');
  return Papa.parse(text, { header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim() }).data
    .filter((r) => r && Object.values(r).some((v) => String(v).trim() !== ''));
}

const bool = (v) => String(v ?? '').trim().toLowerCase() === 'true';

function parseTokyo(v) {
  const m = String(v ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d, hh = '00', mm = '00'] = m;
  const date = new Date(`${y}-${mo}-${d}T${hh}:${mm}:00+09:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const todayKey = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const startOfToday = new Date(`${todayKey}T00:00:00+09:00`).getTime();

const groups = readCsv('groups.csv');
const venues = readCsv('venues.csv');
const events = readCsv('events.csv');

const venueIds = new Set(venues.map((v) => v.id));
const groupIds = new Set(groups.map((g) => g.id));

const errors = []; // データが壊れている（表示に支障）
const warnings = []; // 運用上の注意
const info = []; // 参考情報

// ---- グループ検証 ----
for (const g of groups) {
  const tag = `会 ${g.id || '(ID無し)'} ${g.name || ''}`.trim();
  if (!g.id) errors.push(`${tag}: id がありません`);
  if (!g.name) errors.push(`会 ${g.id}: name がありません`);
  if (!String(g.verified_at || '').trim()) warnings.push(`${tag}: 情報の確認日(verified_at)が未入力`);
  else if (!parseTokyo(g.verified_at)) warnings.push(`${tag}: verified_at の日付形式が不正「${g.verified_at}」`);
  const perm = (g.listing_permission || '').trim();
  if (!['未確認', '許可済み', '掲載不可'].includes(perm)) warnings.push(`${tag}: listing_permission が不正「${perm}」`);
  if (perm !== '許可済み' && perm !== '掲載不可') {
    const hidden = SITE.showPermittedOnly ? '（現在の設定では非表示）' : '（現在の設定では表示）';
    warnings.push(`${tag}: 掲載許可が「${perm || '空'}」${hidden}`);
  }
  const status = (g.active_status || '').trim();
  if (!['活動中', '不明', '活動終了'].includes(status)) warnings.push(`${tag}: active_status が不正「${status}」`);
}

// 設定チェック
if (!SITE.submissions?.tokenSalt || SITE.submissions.tokenSalt === 'CHANGE_ME_before_launch') {
  warnings.push('設定: submissions.tokenSalt が初期値のままです（公開前に推測されにくい値へ変更してください）');
}

// ID 重複
const dupG = groupIds.size !== groups.length;
if (dupG) errors.push('groups.csv に重複する id があります');
const dupV = venueIds.size !== venues.length;
if (dupV) errors.push('venues.csv に重複する id があります');

// ---- 会場検証 ----
for (const v of venues) {
  const tag = `会場 ${v.id || '(ID無し)'} ${v.name || ''}`.trim();
  if (!v.id) errors.push(`${tag}: id がありません`);
  const lat = Number(v.lat), lng = Number(v.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) warnings.push(`${tag}: 緯度経度(lat/lng)がないため地図に表示されません`);
}

// ---- 開催検証 ----
const upcomingByGroup = new Map();
for (const e of events) {
  const tag = `開催 ${e.id || '(ID無し)'}`;
  if (!e.id) errors.push(`${tag}: id がありません`);
  if (!groupIds.has(e.group_id)) errors.push(`${tag}: 存在しない会 group_id「${e.group_id}」`);
  if (!e.venue_id) warnings.push(`${tag}: 会場(venue_id)が未設定`);
  else if (!venueIds.has(e.venue_id)) errors.push(`${tag}: 存在しない会場 venue_id「${e.venue_id}」`);
  const start = parseTokyo(e.starts_at);
  if (!start) errors.push(`${tag}: 開始日時(starts_at)が不正「${e.starts_at}」`);
  else {
    if (start.getTime() < startOfToday) warnings.push(`${tag}: 過去の日付です（${e.starts_at}）`);
    else {
      const arr = upcomingByGroup.get(e.group_id) || [];
      arr.push(start);
      upcomingByGroup.set(e.group_id, arr);
    }
  }
  if (String(e.updated_by_group).trim().toLowerCase() === 'true') {
    info.push(`開催 ${e.id}: 団体からの投稿（サイトで「団体より更新」と表示）`);
  }
}

// ---- 次回未定の会（情報） ----
for (const g of groups) {
  const perm = (g.listing_permission || '').trim();
  const status = (g.active_status || '').trim();
  const visible = perm !== '掲載不可' && status !== '活動終了' && (!SITE.showPermittedOnly || perm === '許可済み');
  if (visible && !(upcomingByGroup.get(g.id)?.length)) {
    info.push(`会 ${g.id} ${g.name}: 今後の開催がありません（サイトでは「次回未定」と表示）`);
  }
}

// ---- レポート出力 ----
const now = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo' }).format(new Date());
const lines = [];
lines.push('# データ検証レポート');
lines.push('');
lines.push(`生成日時: ${now}（Asia/Tokyo）`);
lines.push('');
lines.push(`- 会: ${groups.length}件 ／ 会場: ${venues.length}件 ／ 開催: ${events.length}件`);
lines.push(`- 掲載設定: ${SITE.showPermittedOnly ? '許可済みのみ表示' : '未確認も表示（掲載不可・活動終了は非表示）'}`);
lines.push(`- 承認モード: ${SITE.submissions?.approvalMode ?? '未設定'}`);
lines.push('');
const block = (title, arr, emptyMsg) => {
  lines.push(`## ${title}（${arr.length}）`);
  lines.push('');
  if (arr.length === 0) lines.push(`- ${emptyMsg}`);
  else for (const x of arr) lines.push(`- ${x}`);
  lines.push('');
};
block('🛑 エラー（表示に支障・要修正）', errors, '問題は見つかりませんでした');
block('⚠️ 警告（確認推奨）', warnings, '警告はありません');
block('ℹ️ 参考', info, 'なし');

writeFileSync(REPORT, lines.join('\n'), 'utf-8');

// ---- コンソール要約 ----
console.log('\n── データ検証 ──────────────────────────');
console.log(`会 ${groups.length} / 会場 ${venues.length} / 開催 ${events.length}`);
console.log(`🛑 エラー ${errors.length}　⚠️ 警告 ${warnings.length}　ℹ️ 参考 ${info.length}`);
if (errors.length) {
  console.log('\n🛑 エラー:');
  for (const e of errors) console.log('  - ' + e);
}
console.log(`\n詳細は build-report.md を参照してください。`);
console.log('────────────────────────────────────────\n');

// 警告・エラーがあってもビルドは止めない（学生が編集→公開しやすいように）
process.exit(0);
