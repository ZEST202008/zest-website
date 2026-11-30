/**
 * 「どの項目を誰が変えてよいか」の一覧。
 *
 * 画面が2つ（ZEST社内の /admin と、導入先の /client）あるので、
 * 権限の判断をそれぞれの画面に書くと必ず食い違う。ここ1か所だけを見れば
 * 答えが出るようにしている。画面もAPIもこの表から組み立てる。
 *
 * 【線の引き方】
 *   ZESTだけ … AIの振る舞い、契約の条件、セキュリティに関わるもの
 *   両方     … 先方の持ち物（見た目・連絡先・表示文言）
 *
 * なお会社情報（profile）はここでは扱わない。あれは事実の編集なので
 * lib/knowledge/edit.ts を通し、履歴と通知を必ず残す。
 */

import { TenantConfig } from './types';

export type EditScope = 'zest' | 'client';

export type FieldKind = 'text' | 'textarea' | 'color' | 'url' | 'email' | 'select' | 'number';

export interface FieldSpec {
  key: string;
  label: string;
  /** 編集してよい側。空なら誰も画面からは変えられない */
  scope: EditScope[];
  kind: FieldKind;
  help?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  maxLength?: number;
  min?: number;
  max?: number;
  /** 画面上のまとまり */
  group: '基本' | 'AIの振る舞い' | '見た目' | '連絡先' | '契約・安全';
}

export const FIELDS: FieldSpec[] = [
  // ── 基本 ──
  {
    key: 'companyName',
    label: '会社名',
    scope: ['zest'],
    kind: 'text',
    group: '基本',
    maxLength: 100,
    help: 'AIが自分の所属として名乗る正式名称。契約の名義でもあるためZESTが管理します。',
  },
  {
    key: 'displayName',
    label: 'チャットの表示名',
    scope: ['zest', 'client'],
    kind: 'text',
    group: '基本',
    maxLength: 60,
    help: 'チャット画面のヘッダーに出る名前。',
  },
  {
    key: 'greeting',
    label: '最初の挨拶',
    scope: ['zest', 'client'],
    kind: 'textarea',
    group: '基本',
    maxLength: 400,
    help: 'チャットを開いたときに最初に表示される文章。',
  },

  // ── AIの振る舞い（ZESTが設計する部分）──
  {
    key: 'persona',
    label: '口調・姿勢の追加指示',
    scope: ['zest'],
    kind: 'textarea',
    group: 'AIの振る舞い',
    maxLength: 2000,
  },
  {
    key: 'scopeNote',
    label: '対応しないこと',
    scope: ['zest'],
    kind: 'textarea',
    group: 'AIの振る舞い',
    maxLength: 2000,
    help: '未入力なら共通の既定ルールが使われます。',
  },
  {
    key: 'escalationPolicy',
    label: '担当者へ引き継ぐ条件',
    scope: ['zest'],
    kind: 'textarea',
    group: 'AIの振る舞い',
    maxLength: 2000,
    help: '未入力なら共通の既定ルールが使われます。',
  },

  // ── 見た目 ──
  {
    key: 'brandColor',
    label: 'アクセントカラー',
    scope: ['zest', 'client'],
    kind: 'color',
    group: '見た目',
    placeholder: '#e04001',
    help: 'ボタンと送信メッセージの色。',
  },
  {
    key: 'headerColor',
    label: 'ヘッダーの背景色',
    scope: ['zest', 'client'],
    kind: 'color',
    group: '見た目',
    placeholder: '#0d1c3d',
  },
  {
    key: 'avatarUrl',
    label: 'アイコン画像のURL',
    scope: ['zest', 'client'],
    kind: 'url',
    group: '見た目',
    placeholder: 'https://example.com/icon.png',
    help: '未設定のときはアクセントカラーの丸ボタンになります。',
  },
  {
    key: 'bubbleTitle',
    label: '吹き出し 1行目',
    scope: ['zest', 'client'],
    kind: 'text',
    group: '見た目',
    maxLength: 40,
  },
  {
    key: 'bubbleSubtitle',
    label: '吹き出し 2行目',
    scope: ['zest', 'client'],
    kind: 'text',
    group: '見た目',
    maxLength: 60,
  },
  {
    key: 'colorScheme',
    label: '配色',
    scope: ['zest', 'client'],
    kind: 'select',
    group: '見た目',
    options: [
      { value: 'light', label: 'ライト（既定）' },
      { value: 'dark', label: 'ダーク' },
      { value: 'auto', label: '閲覧者の端末設定に従う' },
    ],
  },

  // ── 連絡先 ──
  {
    key: 'siteUrl',
    label: 'サイトのURL',
    scope: ['zest', 'client'],
    kind: 'url',
    group: '連絡先',
    placeholder: 'https://www.example.co.jp',
    help: '通知の「サイトを見る」ボタンに使われます。',
  },
  {
    key: 'supportEmail',
    label: '問い合わせ先メール',
    scope: ['zest', 'client'],
    kind: 'email',
    group: '連絡先',
    help: '訪問者への案内に使われます。',
  },
  {
    key: 'emailFromName',
    label: '通知メールの差出人名',
    scope: ['zest', 'client'],
    kind: 'text',
    group: '連絡先',
    maxLength: 60,
  },
  {
    key: 'emailFooter',
    label: 'メール末尾の会社表記',
    scope: ['zest', 'client'],
    kind: 'text',
    group: '連絡先',
    maxLength: 200,
  },

  // ── 契約・安全（ZESTのみ）──
  {
    key: 'allowedOrigins',
    label: '埋め込みを許可するサイト',
    scope: ['zest'],
    kind: 'textarea',
    group: '契約・安全',
    help: '1行に1つ。ここに無いサイトからはウィジェットを開けません。',
    placeholder: 'https://www.example.co.jp',
  },
  {
    key: 'servicePlan',
    label: '運用プラン',
    scope: ['zest'],
    kind: 'select',
    group: '契約・安全',
    options: [
      { value: 'managed', label: 'managed（伴走型・既定）' },
      { value: 'self', label: 'self（先方が自分で更新）' },
    ],
    help: '請求と役割の区分です。権限そのものではありません。',
  },
  {
    key: 'clientCanEdit',
    label: '先方による事実の編集',
    scope: ['zest'],
    kind: 'select',
    group: '契約・安全',
    options: [
      { value: 'on', label: 'できる（既定）' },
      { value: 'off', label: 'できない（ペンはZESTが持つ）' },
    ],
  },
  {
    key: 'sessionRetentionDays',
    label: '会話の保持日数',
    scope: ['zest'],
    kind: 'number',
    group: '契約・安全',
    min: 1,
    max: 365,
    help: '既定7日。短くすると早く消えます。',
  },
  {
    key: 'plan',
    label: '契約プラン名（メモ）',
    scope: ['zest'],
    kind: 'text',
    group: '契約・安全',
    maxLength: 60,
  },
];

export function fieldsFor(scope: EditScope): FieldSpec[] {
  return FIELDS.filter((f) => f.scope.includes(scope));
}

export function findField(key: string): FieldSpec | undefined {
  return FIELDS.find((f) => f.key === key);
}

/** 画面に出すときの現在値（文字列に正規化する） */
export function currentValue(tenant: TenantConfig, key: string): string {
  const raw = (tenant as unknown as Record<string, unknown>)[key];
  if (key === 'allowedOrigins') return (tenant.allowedOrigins ?? []).join('\n');
  if (key === 'clientCanEdit') return tenant.clientCanEdit === false ? 'off' : 'on';
  if (raw === undefined || raw === null) return '';
  return String(raw);
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** 1項目ぶんの検証。問題なければ null */
export function validateField(spec: FieldSpec, value: string): string | null {
  const v = value.trim();
  if (v === '') return null; // 空は「未設定に戻す」

  if (spec.maxLength && v.length > spec.maxLength) {
    return `${spec.maxLength}文字までです`;
  }
  switch (spec.kind) {
    case 'color':
      return HEX.test(v) ? null : '#RRGGBB の形式で入力してください（例: #e04001）';
    case 'email':
      return EMAIL.test(v) ? null : 'メールアドレスの形式が正しくありません';
    case 'url':
      // アイコンだけはこのアプリ内のパスも許す
      if (spec.key === 'avatarUrl' && v.startsWith('/')) return null;
      return validUrl(v) ? null : 'https:// から始まるURLを入力してください';
    case 'select':
      return spec.options?.some((o) => o.value === v) ? null : '選択肢から選んでください';
    case 'number': {
      const n = Number(v);
      if (!Number.isFinite(n) || !Number.isInteger(n)) return '整数で入力してください';
      if (spec.min !== undefined && n < spec.min) return `${spec.min}以上で入力してください`;
      if (spec.max !== undefined && n > spec.max) return `${spec.max}以下で入力してください`;
      return null;
    }
    default:
      return null;
  }
}

/** 入力された文字列を、設定に入れる形に直す */
function coerce(spec: FieldSpec, value: string): unknown {
  const v = value.trim();
  if (spec.key === 'allowedOrigins') {
    return [...new Set(v.split('\n').map((s) => s.trim()).filter(Boolean))];
  }
  if (spec.key === 'clientCanEdit') return v === 'on';
  if (v === '') return undefined; // 未設定に戻す
  if (spec.kind === 'number') return Number(v);
  return v;
}

export interface PatchResult {
  ok: boolean;
  /** 実際に変わった項目のラベル */
  changed: string[];
  /** 項目ごとの入力エラー */
  errors: Record<string, string>;
}

/**
 * 設定をまとめて書き換える。
 *
 * 権限の無い項目が混じっていたら、黙って無視せずエラーにする
 * （画面の不具合や改ざんを、気づかないまま通さないため）。
 * 1つでもエラーがあれば何も変更しない。
 */
export function applyTenantPatch(
  tenant: TenantConfig,
  patch: Record<string, string>,
  scope: EditScope
): PatchResult {
  const errors: Record<string, string> = {};
  const staged: { spec: FieldSpec; value: unknown; before: string }[] = [];

  for (const [key, raw] of Object.entries(patch)) {
    const spec = findField(key);
    if (!spec) {
      errors[key] = '不明な項目です';
      continue;
    }
    if (!spec.scope.includes(scope)) {
      errors[key] = 'この項目は変更できません';
      continue;
    }
    const value = typeof raw === 'string' ? raw : String(raw ?? '');
    const problem = validateField(spec, value);
    if (problem) {
      errors[key] = problem;
      continue;
    }
    const before = currentValue(tenant, key);
    if (before === value.trim()) continue; // 変わっていないものは触らない
    staged.push({ spec, value: coerce(spec, value), before });
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, changed: [], errors };
  }

  const record = tenant as unknown as Record<string, unknown>;
  for (const { spec, value } of staged) {
    if (value === undefined) delete record[spec.key];
    else record[spec.key] = value;
  }

  return { ok: true, changed: staged.map((s) => s.spec.label), errors: {} };
}
