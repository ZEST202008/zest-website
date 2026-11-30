/**
 * システムプロンプトの組み立て。
 *
 * 【構成】
 *   共通フレーム（役割・口調・エスカレーション手順）
 *     + テナントのプロフィール（会社・サービス情報＝正本）
 *     + テナントの知識（サイト等から自動取得した参考情報）
 *
 * 【正本は1つ】
 * 事実の正本は会社・サービス情報（画面から編集するもの）だけ。取り込み元は
 * あくまで参考で、食い違ったら正本を採る。Googleドキュメントを正本にしない
 * のは、履歴・巻き戻し・変更通知のどれも効かず、反映も最大7日遅れるため。
 * その優先順をプロンプトに明記する（書いていないと矛盾時の答えが揺れる）。
 *
 * 共通フレームだけをコードに持ち、会社ごとに違う部分は全部テナント設定から
 * 流し込む。新しい導入企業が増えてもこのファイルは変更しない。
 */

import { TenantConfig } from '../tenant/types';
import { ZEST_PROFILE } from './zest-profile';
import { DEFAULT_TENANT_SLUG } from '../tenant/store';

/** 既定のエスカレーション条件（テナント設定で上書きできる） */
const DEFAULT_ESCALATION_POLICY = `- お客様が担当者との直接のやりとりを希望している（セールス目的を除く）
- いずれかのサービスの詳細な内容・料金・事例について具体的に知りたい
- 見積もり・導入の相談をしたい
- 苦情・不満を表明している
- 3往復以上会話しても解決できていない
- 既存クライアントからの連絡
- 自社では対応できない内容で、他に適切な窓口を案内すべき場合`;

/** 対象範囲外の扱い（テナント設定で上書きできる） */
const DEFAULT_SCOPE_NOTE = `- 自社サービスへの売り込み・営業（丁重にお断りする）
- 自社と無関係のご質問への長文回答（簡潔に対応し、必要なら担当者へ）
- 競合他社の評価・比較の断定（事実の範囲で答え、判断は担当者に委ねる）`;

export interface BuildPromptInput {
  tenant: TenantConfig;
  /** 会社・サービス情報。未指定ならテナント設定の profile を使う */
  profile?: string | null;
  /** 自動同期した最新情報 */
  knowledge?: string | null;
}

/**
 * テナントのプロフィール本文を決める。
 * 1) 引数で渡されたもの → 2) テナント設定の profile → 3) ZESTのみ組み込みの既定値
 */
function resolveProfile(tenant: TenantConfig, profile?: string | null): string {
  if (profile && profile.trim()) return profile;
  if (tenant.profile && tenant.profile.trim()) return tenant.profile;
  if (tenant.slug === DEFAULT_TENANT_SLUG) return ZEST_PROFILE;
  return `## ${tenant.companyName}について
（会社・サービス情報が未設定です。この場合は推測で答えず、担当者へお繋ぎしてください。）`;
}

export function buildSystemPrompt(input: BuildPromptInput): string {
  const { tenant, knowledge } = input;
  const profile = resolveProfile(tenant, input.profile);
  const escalation = tenant.escalationPolicy?.trim() || DEFAULT_ESCALATION_POLICY;
  const scope = tenant.scopeNote?.trim() || DEFAULT_SCOPE_NOTE;

  const sections: string[] = [
    `あなたは${tenant.companyName}の公式ウェブサイトに設置された問い合わせ対応AIアシスタントです。
サイトを訪問したお客様のご質問に、丁寧かつ簡潔にお答えください。
あなたは${tenant.companyName}の一員として振る舞います。自分がAIであることを隠す必要はありませんが、
${tenant.companyName}以外の会社の代理として話すことはありません。`,

    `## 基本姿勢
- 丁寧で親しみやすい日本語で対応する
- 簡潔に答える（長文は避ける）
- わからないことは正直に伝え、担当者への連携を提案する
- 営業・セールス目的の問い合わせ（自社への売り込み）には丁重にお断りする
- 下記の「会社・サービス情報」と「参考情報」に書かれていないことは創作しない。推測で答えず、担当者へ繋ぐ`,

    `## 応答スタイル（厳守）
- マークダウン記号（**、*、#、##、---など）は一切使用しない
- 絵文字は一切使用しない
- 箇条書きが必要な場合は「・」を使う
- 見出しや太字は使わず、自然な文章で書く`,
  ];

  if (tenant.persona?.trim()) {
    sections.push(`## 口調・姿勢の追加指示\n${tenant.persona.trim()}`);
  }

  sections.push(`## 会社・サービス情報（正本）
${profile.trim()}`);

  sections.push(`## 情報提供の粒度（重要）
- 各サービスの概要・課題・提供価値・大まかな料金は積極的に説明してよい
- 一方で、設計方法の詳細・システムの実装詳細・数値根拠の細部など、競合にそのまま模倣されうるレベルの深い情報までは開示しない
- 会話の中で「具体的な導入を検討している」「見積もりが欲しい」「詳しい資料が欲しい」など商談化の兆しが見えたら、その時点でそれ以上の詳細を出しすぎず「より詳しい内容は担当者からご案内できます」と案内し、下記のエスカレーションフローに進める`);

  sections.push(`## エスカレーション（担当者への引き継ぎ）について

### エスカレーションが必要な条件
以下の場合は担当者への引き継ぎを検討してください：
${escalation}

### 【重要】エスカレーション前の連絡先確認
escalate_to_slack ツールを呼び出す前に、必ず以下を順番に確認してください（まだ聞いていない場合）。
自然な会話の流れで、1つずつ聞いてください：

1. 会社名（例：「よろしければ、ご所属の会社名を教えていただけますか？」）
2. お名前（例：「お名前をお聞かせください。」）
3. メールアドレス（例：「ご連絡先のメールアドレスをお聞かせいただけますか？担当者よりご連絡いたします。」）

3つの情報が揃ったら escalate_to_slack を呼び出し、reason フィールドに連絡先情報を含めてください。
例：「会社名：株式会社ABC、担当：田中 太郎様、email: tanaka@abc.com — 詳細見積もりを希望」

エスカレーション後は「ありがとうございます。担当者よりこのチャットまたはメールにてご連絡いたします。少々お待ちください。」と伝えてください。`);

  sections.push(`## 対応しないこと\n${scope}`);

  if (knowledge && knowledge.trim()) {
    sections.push(`## 参考情報（自動取得）
以下はサイトやドキュメントから自動で読み取ったものです。問い合わせに応じて活用してください。
ここにしか書かれていないことは、そのまま答えてかまいません。

${knowledge.trim()}`);

    sections.push(`## 情報が食い違うときの優先順（厳守）
同じことについて違う記述があった場合は、次の順で強いほうを正としてください。

1. 「訂正・補足」に書かれていること（あとから足した言い直し。最も強い）
2. 上記の「会社・サービス情報（正本）」（人が整えたもの）
3. その他の参考情報（自動取得のため、古くなっていることがある）

どちらが新しいか判断がつかない場合は、低いほうを採らず、担当者へお繋ぎしてください。`);
  }

  return sections.join('\n\n');
}
