# 山口 子育てのつどいサイト

山口市の親の会・保護者の集まりを一か所にまとめ、「次はいつ・どこで・どんな雰囲気か」を
**行く前に確かめられる**モバイル向けサイトです。
山口大学 PBL・チーム ParaConnectionNetwork（PCN）の制作です。

> このREADMEは、**エンジニアでない運用担当者**がイベントを追加して公開できるように書いています。
> 作業はおもに **`data/` のCSV編集** と **再ビルド（再デプロイ）** の2つだけです。

---

## 目次

1. [はじめての準備](#はじめての準備)
2. [いちばんよく使う作業：イベントを追加する](#いちばんよく使う作業イベントを追加する)
3. [データの入れ方（CSVの列）](#データの入れ方csvの列)
4. [設定（site.config.mjs）](#設定siteconfigmjs)
5. [公開する（デプロイ）](#公開するデプロイ)
6. [QRコードとポスター](#qrコードとポスター)
7. [アクセス計測とアンケート](#アクセス計測とアンケート)
8. [データ検証レポート](#データ検証レポート)
9. [サイトの構成（開発者向け）](#サイトの構成開発者向け)
10. [サンプルデータについての注意](#サンプルデータについての注意)

---

## はじめての準備

1. [Node.js](https://nodejs.org/)（v18以上）をインストールします。
2. ターミナルでこのフォルダに移動し、必要なものを入れます。

```bash
npm install
```

3. 開発用にブラウザで確認するには：

```bash
npm run dev
```

表示された `http://localhost:4321` を開きます。CSVを保存すると自動で反映されます。

---

## いちばんよく使う作業：イベントを追加する

イベント（開催）は `data/events.csv` に**1行ずつ**追加します。
Excel や Google スプレッドシートで開いて編集し、**CSV形式で保存**してもOKです。

### 手順

1. **会場**を確認します。`data/venues.csv` に会場がなければ先に1行追加します。
2. **会**を確認します。`data/groups.csv` に会がなければ先に1行追加します（`listing_permission` を忘れずに）。
3. `data/events.csv` に開催を1行追加します。例：

```csv
e015,g001,v001,2027-02-14 14:00,2027-02-14 16:00,無料,false,バレンタイン茶話会,https://example.com/nijiiro-blog
```

- `id` は重複しない文字列（例 `e015`）。
- `group_id` は `groups.csv` のID、`venue_id` は `venues.csv` のID。
- 日時は **`YYYY-MM-DD HH:MM`（日本時間）**。
4. 保存したら、検証して公開します（下記）。

```bash
npm run build
```

> 日付が過去になった開催は、トップページから自動的に消えます（行を消す必要はありません）。
> 今後の開催がない会は「次回未定」と表示されます。

---

## データの入れ方（CSVの列）

ファイルは `data/` にあります。**複数の値はパイプ `|` で区切ります**（カンマは使わない）。

### `groups.csv`（会）

| 列 | 説明 | 例 |
| --- | --- | --- |
| `id` | 重複しないID | `g001` |
| `name` | 会の名前 | `にじいろ親の会` |
| `category` | 種類 | `親の会` / `子ども食堂` / `行政の集まり` / `発達が気になる子の保護者向け` |
| `target` | だれのための会か | `発達がちょっと気になる未就学児の保護者` |
| `atmosphere_tags` | 雰囲気タグ（`\|`区切り） | `少人数\|おしゃべり中心\|初参加歓迎` |
| `first_timer_note` | 初めての方へのひとこと | `聞くだけの参加でも大丈夫です。` |
| `kids_ok` | 子連れOK | `true` / `false` |
| `contact` | 連絡先（メール/電話/URLどれでも） | `nijiiro@example.com` |
| `links` | 関連リンク（`\|`区切り） | `https://...\|https://...` |
| `listing_permission` | 掲載許可 | `未確認` / `許可済み` / `掲載不可` |
| `active_status` | 活動状況 | `活動中` / `不明` / `活動終了` |
| `verified_at` | 情報の確認日 | `2026-12-01` |

**表示ルール**

- `掲載不可` と `活動終了` の会は**常に非表示**。
- `site.config.mjs` の `showPermittedOnly` が `true` のとき、**`許可済み` の会だけ**表示（`未確認` は隠れます）。
- `verified_at` が `staleDays`（既定60日）より前だと、「情報が古い可能性」の注意が出ます。
- 情報を確認したら、`verified_at` を**今日の日付に更新**してください。

### `events.csv`（開催）

| 列 | 説明 | 例 |
| --- | --- | --- |
| `id` | 重複しないID | `e015` |
| `group_id` | 会のID | `g001` |
| `venue_id` | 会場のID | `v001` |
| `starts_at` | 開始（日本時間） | `2027-02-14 14:00` |
| `ends_at` | 終了（日本時間、空でも可） | `2027-02-14 16:00` |
| `fee` | 参加費（自由記述） | `無料` / `300円` |
| `needs_reservation` | 要予約か | `true` / `false` |
| `note` | その回だけの補足 | `持ち物なし` |
| `source_url` | 日程の確認元URL | `https://...` |

### `venues.csv`（会場）

| 列 | 説明 | 例 |
| --- | --- | --- |
| `id` | 重複しないID | `v001` |
| `name` | 会場名 | `山口市中央公民館` |
| `address` | 住所 | `山口県山口市中央二丁目5-1` |
| `lat`, `lng` | 緯度・経度（地図用） | `34.1783`, `131.4702` |
| `access_note` | アクセス・駐車場など | `JR山口駅から徒歩8分` |

> 緯度・経度が無い会場は、地図に表示されません（一覧・カレンダーには出ます）。
> Googleマップで会場を右クリック →「この場所について」で緯度・経度が分かります。

---

## 設定（site.config.mjs）

サイト全体の設定は **`site.config.mjs`** の1ファイルだけ編集すればOKです（コードは触りません）。

- `url` … 公開ドメイン（独自ドメイン取得後に書き換える）
- `name` / `tagline` … サイト名・タグライン
- `staleDays` … 「情報が古い」の判定日数（既定60）
- `showPermittedOnly` … `許可済み` の会だけ表示するか（公開時の方針に合わせて）
- `forms.survey` / `forms.correction` … Google フォームのURL
- `sources` … 配布ポイント（QR・ポスターの単位）
- `analytics` … アクセス計測（下記）

変更後は `npm run build` で再ビルドして再デプロイします。

---

## 公開する（デプロイ）

静的サイトなので、無料ホスティング（**Cloudflare Pages / Vercel / Netlify** など）に置けます。

1. `site.config.mjs` の `url` を公開ドメインに設定。
2. ビルド：

```bash
npm run build
```

3. 生成された **`dist/` フォルダ**を公開します。
   - ホスティングのビルド設定にする場合：
     - **ビルドコマンド**: `npm run build`
     - **出力ディレクトリ**: `dist`

> `npm run build` は「データ検証 → QR生成 → サイト生成」をまとめて実行します。

---

## QRコードとポスター

配布ポイントごとに、`?src=` 付きのQRとA4ポスターを用意しています。
配布ポイントは `site.config.mjs` の `sources` で追加・変更できます。

- QR画像を生成：

```bash
npm run qr
```

→ `public/qr/<src>.png` に出力されます（例 `library.png`）。

- ポスター（印刷用A4）：公開サイトの **`/poster`** を開くと一覧があります。
  各ポスターを開き、ブラウザの「**PDFに保存／印刷**」で配布用PDFになります。

> `?src=` は「どこで知ったか」を計測するためのキーです。配布ポイントを足したら
> `npm run qr` と再ビルドを忘れずに。

---

## アクセス計測とアンケート

**Cookie を使わない**プライバシー配慮型の計測に対応しています。
`site.config.mjs` の `analytics.provider` を切り替えます。

- `none` … 計測タグなし（既定。独自イベントは端末内のみ記録）
- `cloudflare` … Cloudflare Web Analytics（`cloudflare.token` を設定）
- `plausible` … Plausible（`plausible.domain` を設定）

**記録している独自イベント**（`src` が付きます）：
`pageview` / `view_change` / `filter_use` / `calendar_add`（カレンダー追加＝「行ってみたい」の目安）/
`map_click` / `contact_click` / `survey_click` / `line_share` / `copy_link` / `similar_click` / `correction_click`。

- **アンケート**：`forms.survey` のGoogleフォームに、フッターのバナーや各所のリンクから誘導します。
  リンクには `?src=` が自動で引き継がれます（「どこで知ったか」をフォーム側でも把握できます）。
- **集計（ソース別・イベント別のCSV）**：採用した計測ツール（Plausible / Cloudflare）の
  ダッシュボードからエクスポートします。Plausible の場合は Stats API でも取得できます。

---

## データ検証レポート

ビルド時（および `npm run validate`）に、データの問題を洗い出して
**`build-report.md`** に書き出します。

チェック内容：

- 🛑 エラー（表示に支障）: 存在しない会・会場の参照、日時の不正、ID重複 など
- ⚠️ 警告（確認推奨）: 会場未設定、過去日付、`verified_at` 未入力、掲載許可が未確認 など
- ℹ️ 参考: 「次回未定」の会 など

```bash
npm run validate
```

> 警告やエラーがあってもビルドは止まりません。公開前に `build-report.md` を確認してください。

---

## サイトの構成（開発者向け）

- **Astro（静的出力）**。サーバー・データベースなし。
- `data/*.csv` … データ。`src/lib/data.ts` が読み込み・結合・表示ルールを適用。
- `src/pages/index.astro` … トップ（一覧／カレンダー／地図の切替、絞り込み）。
- `src/pages/group/[id].astro` … 会ごとの静的ページ（SEO・JSON-LD・共有・近くの会）。
- `src/pages/about.astro` … このサイトについて。
- `src/pages/poster/[src].astro` … 配布ポイントごとの印刷用ポスター。
- 地図は **Leaflet + OpenStreetMap**（APIキー不要、CDNから遅延読み込み）。
- フォントは **Noto Sans JP**（400/700）。配色はネイビー／オレンジ／オフホワイト。

主なコマンド：

| コマンド | 内容 |
| --- | --- |
| `npm run dev` | 開発サーバー |
| `npm run build` | 検証＋QR＋サイト生成（`dist/`） |
| `npm run preview` | ビルド結果をローカル確認 |
| `npm run validate` | データ検証のみ（`build-report.md`） |
| `npm run qr` | QRコード生成のみ |

---

## サンプルデータについての注意

現在 `data/` に入っているのは**動作確認用のサンプル**です
（会・会場・日時・緯度経度はすべて仮のものです）。
公開前に、プロトタイプから取り込んだ実データ（128会・75会場）に差し替えてください。

差し替えの際は、本READMEの「[データの入れ方](#データの入れ方csvの列)」に従い、
`listing_permission`（掲載許可）と `verified_at`（確認日）を必ず埋めてください。
取り込み後は `npm run validate` で `build-report.md` を確認します。

### 取り込みスクリプト

プロトタイプのエクスポートを本サイトの形に変換する雛形があります。

```bash
node scripts/import.mjs --groups <ファイル> --venues <ファイル> --events <ファイル>
```

- CSV / JSON に対応。プロトタイプの**列名が分かったら** `scripts/import.mjs` の
  `FIELD_MAP` を実際の列名に合わせて書き換えてください。
- 出力は `import-out/` に書き出されます（`data/` は上書きしません）。内容を確認してから `data/` にコピー。
- 埋められなかった項目は `import-report.md` に一覧化されます。
