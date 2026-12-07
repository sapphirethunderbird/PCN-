// 団体ごとの「編集リンク」トークンの生成。
// group_id と秘密文字列(salt)から決定論的に短いトークンを作ります。
// 承認側（Google Apps Script 等）でも同じ salt・同じ方式で計算すれば、
// 投稿に付いたトークンが正しい団体のものか検証できます。
//
// GAS で同じ値を出す例（Utilities.computeHmacSha256Signature を使用）:
//   const raw = Utilities.computeHmacSha256Signature(groupId, salt);
//   const hex = raw.map(b => ('0'+(b&0xff).toString(16)).slice(-2)).join('');
//   const token = hex.slice(0, 12);

import { createHmac } from 'node:crypto';

export function groupToken(groupId, salt) {
  return createHmac('sha256', String(salt)).update(String(groupId)).digest('hex').slice(0, 12);
}
