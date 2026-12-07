// =====================================================================
// サイト全体の設定 — ここだけ編集すればよい（コードは触らない）
// =====================================================================
// 運用担当者（非エンジニア）が変更する可能性が高い値をまとめています。
// 変更後はビルド（npm run build）して再デプロイしてください。

export const SITE = {
  // 公開ドメイン。独自ドメイン取得後にここを書き換える。
  // 例: 'https://tsudoi.example.jp'
  url: 'https://example.pages.dev',

  // サイト名・タグライン（デッキより）
  name: '山口 子育てのつどいサイト',
  tagline: '初めての一歩の不安を、行く前に減らす',
  shortName: 'つどいサイト',

  // 運営
  org: 'ParaConnectionNetwork（PCN）／山口大学',

  // 地図の初期中心（山口市役所付近）とズーム
  map: {
    center: { lat: 34.1785, lng: 131.4737 },
    zoom: 12,
  },

  // 情報が古い可能性を知らせるしきい値（日）。verified_at がこれより古いと注意表示。
  staleDays: 60,

  // 1/4 公開時に「掲載許可（許可済み）」の会だけを出すか。
  // true  = 許可済みのみ表示（安全側のデフォルト）
  // false = 未確認の会も表示（掲載不可・活動終了は常に非表示）
  showPermittedOnly: true,

  // 外部リンク（About ページ・フッターなどで使用）
  links: {
    cityCare: 'https://www.city.yamaguchi.lg.jp/', // 山口市子育て支援応援サイト（正式URLに差し替え）
    ikoyo: 'https://iko-yo.net/', // いこーよ
  },

  // Google フォーム（短縮URL等に差し替え）
  forms: {
    // アンケート。?src= を引き継いでリンクします。
    survey: 'https://docs.google.com/forms/d/e/SURVEY_FORM_ID/viewform',
    // 情報の修正依頼
    correction: 'https://docs.google.com/forms/d/e/CORRECTION_FORM_ID/viewform',
  },

  // 団体からの投稿・更新（Community submissions）
  // 団体の代表者がフォームから投稿し、承認されたものだけが公開されます。
  // 投稿の受付・承認そのものは Google フォーム＋スプレッドシート側で行います
  //（README「団体からの投稿と承認」を参照）。ここはサイト側の設定です。
  submissions: {
    // 承認モード。承認者（サポランテ等）の方針が決まるまでは 'all' のまま。
    //  'all'        … 新規・情報変更・日程変更、すべて承認が必要
    //  'dates_auto' … 日程/会場/参加費の変更は、トークン一致時のみ次回ビルドで自動公開
    //                 （「団体より更新」と表示。verified_at は更新しない）
    approvalMode: 'all',

    // 既存団体向けの「編集リンク」に使う秘密文字列。
    // 公開前に必ず推測されにくい値へ変更してください（GASの承認側と同じ値にする）。
    tokenSalt: 'CHANGE_ME_before_launch',

    // 新規団体用フォーム（空のフォーム）
    newFormUrl: 'https://docs.google.com/forms/d/e/REP_FORM_ID/viewform',

    // 既存団体の編集用プレフィルURLの雛形。
    // {GID}=group_id, {TOKEN}=トークン を npm run links が差し替えます。
    // entry.xxxx はフォームの「事前入力したURLを取得」で得たフィールドIDに置換。
    editFormUrlTemplate:
      'https://docs.google.com/forms/d/e/REP_FORM_ID/viewform?usp=pp_url&entry.1000={GID}&entry.2000={TOKEN}',
  },

  // 配布ポイント（QRコード・ポスター生成の単位）。
  // src はアクセス計測のキーになるため、半角英数字で簡潔に。
  sources: [
    { src: 'library', label: '山口市立図書館' },
    { src: 'jidokan', label: '児童館' },
    { src: 'hoikuen', label: '保育園・幼稚園' },
    { src: 'clinic', label: '小児科・クリニック' },
    { src: 'poster', label: '一般ポスター' },
  ],

  // アナリティクス（Cookie を使わないプライバシー配慮型を推奨）。
  // provider: 'none' | 'cloudflare' | 'plausible'
  // デプロイ時に token / domain を入れると <head> に計測タグが入ります。
  // どれを選んでも、独自イベント（カレンダー追加クリック等）は
  // src/lib/analytics.ts で data 属性から記録されます。
  analytics: {
    provider: 'none',
    cloudflare: { token: '' }, // Cloudflare Web Analytics のトークン
    plausible: { domain: '', src: 'https://plausible.io/js/script.outbound-links.js' },
  },
};
