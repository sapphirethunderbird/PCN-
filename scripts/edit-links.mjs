// =====================================================================
// 団体ごとの「編集リンク」生成（npm run links）
//
// 既存の各団体に送る、プレフィル済みの編集フォームURLを作ります。
// 代表者はこのリンクを開くと group_id とトークンが入った状態で、
// 変更したい箇所だけ直して送信できます。
//
// 出力: edit-links.csv（group_id, name, token, edit_url）
//        ※ トークンを含むため Git には含めません（.gitignore 済み）。
// =====================================================================

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';
import { SITE } from '../site.config.mjs';
import { groupToken } from '../src/lib/token.mjs';

const salt = SITE.submissions.tokenSalt;
if (!salt || salt === 'CHANGE_ME_before_launch') {
  console.warn('⚠️ site.config.mjs の submissions.tokenSalt が初期値のままです。公開前に変更してください。\n');
}

const groupsUrl = new URL('../data/groups.csv', import.meta.url);
const rows = Papa.parse(readFileSync(groupsUrl, 'utf-8'), {
  header: true, skipEmptyLines: 'greedy', transformHeader: (h) => h.trim(),
}).data.filter((r) => r && r.id);

const tmpl = SITE.submissions.editFormUrlTemplate;
const out = [['group_id', 'name', 'token', 'edit_url']];
for (const g of rows) {
  // 掲載不可・活動終了にも編集リンクは出せるが、既定では活動中のみ対象にする
  const token = groupToken(g.id, salt);
  const url = tmpl.replace('{GID}', encodeURIComponent(g.id)).replace('{TOKEN}', token);
  out.push([g.id, g.name || '', token, url]);
}

const outPath = fileURLToPath(new URL('../edit-links.csv', import.meta.url));
writeFileSync(outPath, Papa.unparse(out), 'utf-8');
console.log(`編集リンクを ${rows.length} 件生成しました → edit-links.csv`);
console.log('各団体に、その行の edit_url を個別にお送りください（トークンは非公開）。');
