// =====================================================================
// プロトタイプのデータ取り込みスクリプト（雛形）
//
// 既存プロトタイプ（128会・75会場）のエクスポートを、本サイトの
// 3ファイル（groups.csv / events.csv / venues.csv）の形に変換します。
// 埋められなかった項目は import-report.md に一覧で書き出します。
//
// プロトタイプの列名が分かったら、下の FIELD_MAP を実際の列名に合わせて
// 書き換えてください（現状は推測のマッピングです）。
//
// 使い方:
//   node scripts/import.mjs --groups <file> [--venues <file>] [--events <file>]
//   ・CSV または JSON（配列）に対応
//   ・1ファイルに会・会場・開催が混在している場合は --groups だけ指定し、
//     下の SINGLE_FILE 分解ロジックを調整してください。
//
// 出力は既定で ./import-out/ に書き出します（既存の data/ を上書きしません）。
// 内容を確認してから data/ にコピーしてください。
// =====================================================================

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';

// ---- プロトタイプの列名 → 本サイトの項目 -----------------------------
// 左が本サイトの項目、右がプロトタイプでの列名（候補）。実データに合わせて調整。
const FIELD_MAP = {
  group: {
    id: ['id', 'group_id', '団体ID'],
    name: ['name', '団体名', '会名'],
    category: ['category', '種類', 'カテゴリ'],
    target: ['target', '対象'],
    atmosphere_tags: ['tags', '雰囲気', 'atmosphere_tags'],
    first_timer_note: ['first_timer_note', '初めての方へ', 'note'],
    kids_ok: ['kids_ok', '子連れ', '子連れOK'],
    contact: ['contact', '連絡先', 'tel', 'email'],
    links: ['links', 'url', 'リンク', 'blog'],
    listing_permission: ['listing_permission', '掲載許可', '許可'],
    active_status: ['active_status', '活動状況', 'status'],
    verified_at: ['verified_at', '確認日', '更新日'],
  },
  venue: {
    id: ['venue_id', 'id', '会場ID'],
    name: ['venue_name', 'name', '会場名'],
    address: ['address', '住所'],
    lat: ['lat', '緯度', 'latitude'],
    lng: ['lng', '経度', 'longitude'],
    access_note: ['access_note', 'アクセス', '交通'],
  },
  event: {
    id: ['event_id', 'id', '開催ID'],
    group_id: ['group_id', '団体ID'],
    venue_id: ['venue_id', '会場ID'],
    starts_at: ['starts_at', '開始', '日時', 'date'],
    ends_at: ['ends_at', '終了'],
    fee: ['fee', '参加費', '料金'],
    needs_reservation: ['needs_reservation', '要予約', '予約'],
    note: ['note', '備考'],
    source_url: ['source_url', '出典', 'url'],
    updated_by_group: ['updated_by_group', '団体投稿'],
  },
};

const REQUIRED = {
  group: ['id', 'name'],
  venue: ['id', 'name'],
  event: ['id', 'group_id', 'starts_at'],
};

const HEADERS = {
  group: ['id', 'name', 'category', 'target', 'atmosphere_tags', 'first_timer_note', 'kids_ok', 'contact', 'links', 'listing_permission', 'active_status', 'verified_at'],
  venue: ['id', 'name', 'address', 'lat', 'lng', 'access_note'],
  event: ['id', 'group_id', 'venue_id', 'starts_at', 'ends_at', 'fee', 'needs_reservation', 'note', 'source_url', 'updated_by_group'],
};

// ---- 引数 ----
const args = process.argv.slice(2);
function argVal(name) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : null;
}

function loadRows(path) {
  if (!path) return [];
  const raw = readFileSync(path, 'utf-8');
  if (path.endsWith('.json')) {
    const j = JSON.parse(raw);
    return Array.isArray(j) ? j : j.data || [];
  }
  return Papa.parse(raw, { header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim() }).data;
}

function pick(row, candidates) {
  for (const c of candidates) {
    if (row[c] != null && String(row[c]).trim() !== '') return String(row[c]).trim();
  }
  return '';
}

const report = [];
function mapRows(rows, kind) {
  const map = FIELD_MAP[kind];
  const out = [];
  rows.forEach((row, idx) => {
    const rec = {};
    const missing = [];
    for (const field of HEADERS[kind]) {
      const val = pick(row, map[field] || [field]);
      rec[field] = val;
      if (!val && REQUIRED[kind].includes(field)) missing.push(field);
    }
    if (missing.length) {
      report.push(`- ${kind} 行${idx + 1}（${rec.name || rec.id || '?'}）: 必須項目が空 → ${missing.join(', ')}`);
    }
    // 参考: 任意だが未入力の重要項目も記録
    if (kind === 'group') {
      if (!rec.listing_permission) report.push(`- group 行${idx + 1}（${rec.name || rec.id}）: 掲載許可(listing_permission)が未設定`);
      if (!rec.verified_at) report.push(`- group 行${idx + 1}（${rec.name || rec.id}）: 確認日(verified_at)が未設定`);
    }
    out.push(rec);
  });
  return out;
}

function toCsv(records, kind) {
  return Papa.unparse({ fields: HEADERS[kind], data: records.map((r) => HEADERS[kind].map((h) => r[h] ?? '')) });
}

// ---- 実行 ----
const outDir = fileURLToPath(new URL('../import-out/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const groupsIn = argVal('groups');
const venuesIn = argVal('venues');
const eventsIn = argVal('events');

if (!groupsIn && !venuesIn && !eventsIn) {
  console.log('使い方: node scripts/import.mjs --groups <file> [--venues <file>] [--events <file>]');
  console.log('  CSV または JSON（配列）を指定してください。');
  console.log('  プロトタイプの列名に合わせて scripts/import.mjs の FIELD_MAP を調整してください。');
  process.exit(0);
}

const results = {};
for (const [kind, path] of [['group', groupsIn], ['venue', venuesIn], ['event', eventsIn]]) {
  if (!path) continue;
  if (!existsSync(path)) { console.error(`ファイルが見つかりません: ${path}`); continue; }
  const rows = loadRows(path);
  const mapped = mapRows(rows, kind);
  const file = `${outDir}${kind === 'group' ? 'groups' : kind === 'venue' ? 'venues' : 'events'}.csv`;
  writeFileSync(file, toCsv(mapped, kind), 'utf-8');
  results[kind] = mapped.length;
  console.log(`  ✓ ${kind}: ${mapped.length}件 → ${file}`);
}

const reportLines = [
  '# 取り込みレポート',
  '',
  `生成: ${new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo' }).format(new Date())}`,
  '',
  `件数: ${Object.entries(results).map(([k, v]) => `${k}=${v}`).join(' / ') || '0'}`,
  '',
  `## 埋められなかった・要確認の項目（${report.length}）`,
  '',
  ...(report.length ? report : ['- なし']),
  '',
  '> 出力は import-out/ にあります。内容を確認し、問題なければ data/ にコピーしてください。',
  '> その後 `npm run validate` で最終確認してください。',
];
writeFileSync(fileURLToPath(new URL('../import-report.md', import.meta.url)), reportLines.join('\n'), 'utf-8');
console.log(`\n要確認項目: ${report.length}件 → import-report.md`);
