// =====================================================================
// QRコード生成（npm run qr / ビルド時にも実行）
// 配布ポイントごとに ?src= 付きの QR を public/qr/<src>.png に出力。
// 計測で「どこで知ったか」を把握するための入口になる。
// =====================================================================

import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { SITE } from '../site.config.mjs';

const outDir = fileURLToPath(new URL('../public/qr/', import.meta.url));
mkdirSync(outDir, { recursive: true });

const opts = {
  width: 900,
  margin: 2,
  errorCorrectionLevel: 'M',
  color: { dark: '#22314f', light: '#ffffff' },
};

let count = 0;
for (const s of SITE.sources) {
  const url = new URL(SITE.url);
  url.searchParams.set('src', s.src);
  const file = `${outDir}${s.src}.png`;
  await QRCode.toFile(file, url.toString(), opts);
  console.log(`  ✓ ${s.src}.png  →  ${url.toString()}  (${s.label})`);
  count++;
}

console.log(`\nQRコードを ${count} 件生成しました: public/qr/`);
console.log('ポスターは /poster/<src> （印刷用A4）で確認できます。ブラウザの「PDFに保存」で配布用PDFになります。');
