/**
 * テナント（AIチャットアシスタントの導入企業）の設定。
 *
 * 1社ごとにコードを変更せず、この設定レコードを1件追加するだけで
 * チャットを提供できるようにするための型。保存先は KV（`tenant:{slug}`）。
 *
 * 新しい項目を増やすときは必ず optional にすること。
 * 既存テナントのレコードにはその項目が無いため、必須にすると全社が壊れる。
 */

/**
 * 通知の宛先ひとつぶん。
 *
 * 「どのツールに送るか」を配列で持つことで、Slackに限らず
 * Teams・メール・任意のWebhookへ同じ出来事を流せるようにしている。
 * 新しいツールを足すときは、この型に1つ増やして送信側に変換を1つ書くだけ。
 */
export type NotificationEvent = 'escalation' | 'digest' | 'knowledge_changed';

interface NotificationBase {
  /**
   * この宛先に流す出来事。未指定なら担当者への引き継ぎ（escalation）のみ。
   *  - escalation        担当者への引き継ぎ
   *  - digest            日次のまとめ
   *  - knowledge_changed 会社情報・訂正メモが編集された
   */
  events?: NotificationEvent[];
  /** 管理用のメモ（例: 「営業チームのチャンネル」） */
  label?: string;
}

export interface SlackTarget extends NotificationBase {
  type: 'slack';
  webhookUrl: string;
  /** メンションするグループID（例: S12345ABC） */
  groupId?: string;
}

export interface TeamsTarget extends NotificationBase {
  type: 'teams';
  webhookUrl: string;
  /**
   * 'adaptive'（既定）= Power Automate のワークフロー用。
   * 'messagecard'    = 旧来の Office 365 コネクタ用。
   * 先方が作ったWebhookの種類に合わせる。
   */
  format?: 'adaptive' | 'messagecard';
}

export interface EmailTarget extends NotificationBase {
  type: 'email';
  /** 通知を受け取る担当者のメールアドレス */
  to: string[];
}

export interface WebhookTarget extends NotificationBase {
  type: 'webhook';
  url: string;
  /**
   * 署名鍵。設定すると X-Zest-Signature ヘッダ（HMAC-SHA256）が付き、
   * 受け取る側が「確かにこちらから来た」と確認できる。
   */
  secret?: string;
}

export type NotificationTarget = SlackTarget | TeamsTarget | EmailTarget | WebhookTarget;

/** Slack通知の宛先（旧形式）。notifications へ移行済みだが、既存レコードのために残す */
export interface TenantSlackConfig {
  /** エスカレーション即時通知のIncoming Webhook */
  webhookUrl?: string;
  /** メンション用のグループID（例: S12345ABC）。未設定ならメンションしない */
  groupId?: string;
  /** 日次ダイジェストの投稿先（即時通知とは別チャンネル推奨） */
  logWebhookUrl?: string;
}

export interface TenantConfig {
  /** URLとKVキーに使う識別子。半角英小文字・数字・ハイフンのみ */
  slug: string;
  /** 正式な会社名。AIが自分の所属として名乗る */
  companyName: string;
  /** チャット画面のヘッダー表示名 */
  displayName: string;
  /** 初回に表示する挨拶文 */
  greeting: string;
  /** false にすると応答せず、新規セッションも作らない（解約・停止用） */
  isActive: boolean;

  // ── AIの振る舞い ──
  /**
   * 会社・サービス情報の本文（プロンプトにそのまま差し込まれる）。
   * ここが導入企業ごとの中身そのもの。未設定だとAIは何も答えられないため、
   * オンボーディング時に必ず入れる。
   */
  profile?: string;
  /** 口調・姿勢の追加指示（任意） */
  persona?: string;
  /** 対象外の質問の扱い方（任意） */
  scopeNote?: string;
  /** 担当者へ引き継ぐ条件（任意。未設定なら共通の既定ルール） */
  escalationPolicy?: string;

  // ── ブランド・連絡先 ──
  /** 導入企業のサイトURL。Slackの「サイトを見る」ボタンに使う */
  siteUrl?: string;
  /** アクセントカラー（ボタン・送信バブル。例: #e04001） */
  brandColor?: string;
  /** チャット画面ヘッダーの背景色（未設定なら既定の紺） */
  headerColor?: string;
  /**
   * アイコン画像のURL。
   * 絶対URL（先方のサイトやCDN）か、このアプリ内のパス（/tenants/<slug>/avatar.png）。
   * 未設定の場合、導入企業にはキャラクターを出さずアクセントカラーの丸ボタンになる
   * （ZESTのイラストが他社サイトに出ないようにするため）。
   */
  avatarUrl?: string;
  /** 閉じているときの吹き出し1行目 */
  bubbleTitle?: string;
  /** 閉じているときの吹き出し2行目 */
  bubbleSubtitle?: string;
  /**
   * 配色。'auto' は閲覧者の端末設定に従う。既定は 'light'。
   * 先方のサイトがダーク基調のときに 'dark' や 'auto' を使う。
   */
  colorScheme?: 'light' | 'dark' | 'auto';
  /** 訪問者からの問い合わせ先として案内するメールアドレス */
  supportEmail?: string;
  /** 訪問者への通知メールの差出人名（ドメインは共通の EMAIL_FROM を使う） */
  emailFromName?: string;
  /** メールのフッターに出す会社表記（住所など） */
  emailFooter?: string;

  // ── 連携 ──
  /**
   * 通知の宛先一覧。Slack・Teams・メール・任意のWebhookを好きな数だけ並べられる。
   * 未設定の場合は下の slack（旧形式）から自動で組み立てる。
   */
  notifications?: NotificationTarget[];
  /** 旧形式のSlack設定。notifications が無いときのフォールバック */
  slack?: TenantSlackConfig;
  /** 知識をNotionから自動同期する場合のデータベースID（任意） */
  notionBlogDbId?: string;

  // ── 配布 ──
  /** ウィジェットの埋め込みを許可するオリジン（例: https://example.com） */
  allowedOrigins: string[];

  // ── 認証 ──
  /** スタッフ返信リンクの署名に使う秘密鍵。テナントごとに異なる */
  replySecret: string;

  // ── 期間の設定 ──
  /**
   * 会話（セッション）の保持日数。既定7日。
   * 契約で保持期間を決めている場合はここに入れる。短くすると早く消える。
   */
  sessionRetentionDays?: number;
  /** 担当者返信リンクの有効日数。既定は保持日数に合わせる */
  replyLinkTtlDays?: number;

  // ── 解約・停止 ──
  /** 停止した日時（ISO）。猶予期間の起点になる */
  suspendedAt?: string;

  // ── 責任分界 ──
  /**
   * 運用プラン。事実（会社情報・料金・商品）の更新を誰が主に担うか。
   *  - 'managed'（既定）伴走型。ZESTが代行もでき、会話ログを定期的に見て改善提案する
   *  - 'self'           セルフ型。先方が自分で更新し、ZESTは動作の設計と障害対応のみ
   *
   * これは「請求と役割の区分」であって権限ではない。どちらでも先方は編集できる
   * （先方しか知らない事実を、先方が直せないほうが危ない）。
   */
  servicePlan?: 'managed' | 'self';
  /**
   * 先方の画面から事実を編集できるか。既定 true。
   *
   * false にするのは「ペンはZESTが持っていてほしい」と先方が望む場合だけ。
   * なお AIの振る舞い（persona / scopeNote / escalationPolicy）は
   * このフラグに関係なく常にZEST側で持つ。先方が判断できる領域ではないため。
   */
  clientCanEdit?: boolean;

  /** 契約プラン名（任意。請求・集計用のメモ） */
  plan?: string;
  createdAt: string;
  updatedAt: string;
}

/** ブラウザに渡してよい項目だけを抜き出したもの */
export interface PublicTenantConfig {
  slug: string;
  displayName: string;
  greeting: string;
  brandColor?: string;
  isActive: boolean;
}

export function toPublicTenant(t: TenantConfig): PublicTenantConfig {
  return {
    slug: t.slug,
    displayName: t.displayName,
    greeting: t.greeting,
    ...(t.brandColor ? { brandColor: t.brandColor } : {}),
    isActive: t.isActive,
  };
}

/** slug として使える文字列か（KVキーとURLに入るため制限する） */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(slug);
}
