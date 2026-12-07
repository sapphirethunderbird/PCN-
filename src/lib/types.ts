// データモデル（ブリーフの3エンティティ: 会・開催・会場）

export type Category =
  | '親の会'
  | '子ども食堂'
  | '行政の集まり'
  | '発達が気になる子の保護者向け'
  | string; // 将来の追加カテゴリを許容

export type ListingPermission = '未確認' | '許可済み' | '掲載不可';
export type ActiveStatus = '活動中' | '不明' | '活動終了';

/** 会（団体） */
export interface Group {
  id: string;
  name: string;
  category: Category;
  target: string;
  atmosphere_tags: string[];
  first_timer_note: string;
  kids_ok: boolean;
  contact: string;
  links: string[];
  listing_permission: ListingPermission;
  active_status: ActiveStatus;
  verified_at: string; // YYYY-MM-DD
}

/** 会場 */
export interface Venue {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  access_note: string;
}

/** 開催（イベント） */
export interface RawEvent {
  id: string;
  group_id: string;
  venue_id: string;
  starts_at: string; // "YYYY-MM-DD HH:mm" (Asia/Tokyo)
  ends_at: string;
  fee: string;
  needs_reservation: boolean;
  note: string;
  source_url: string;
  updated_by_group: boolean; // 団体が投稿し自動公開された回（「団体より更新」表示）
}

/** 結合済みの開催（表示用） */
export interface EventWithRefs extends RawEvent {
  start: Date;
  end: Date;
  group: Group;
  venue: Venue | null;
}

/** 会 + その開催（詳細ページ用） */
export interface GroupWithEvents {
  group: Group;
  stale: boolean; // verified_at がしきい値より古い
  upcoming: EventWithRefs[]; // 今より後、日付昇順
  past: EventWithRefs[]; // 今より前、日付降順
  next: EventWithRefs | null; // 次回（なければ null = 次回未定）
}
