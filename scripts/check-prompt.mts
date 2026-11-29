/**
 * プロンプト生成の確認用スクリプト（検証専用・デプロイには影響しない）。
 *   npx tsx scripts/check-prompt.mts
 */
import { buildSystemPrompt } from '../src/lib/agent/system-prompt';
import type { TenantConfig } from '../src/lib/tenant/types';

const base = {
  isActive: true,
  allowedOrigins: [],
  replySecret: 'x',
  createdAt: '',
  updatedAt: '',
};

const zest: TenantConfig = {
  ...base,
  slug: 'zest',
  companyName: '株式会社ZEST',
  displayName: 'ZEST AIアシスタント',
  greeting: 'こんにちは',
};

const acme: TenantConfig = {
  ...base,
  slug: 'acme',
  companyName: '株式会社ACME',
  displayName: 'ACMEサポート',
  greeting: 'こんにちは',
  profile: '## 株式会社ACMEについて\n- 事業内容：業務用コーヒーマシンの販売\n- 料金：月額12,000円',
  persona: 'ていねいだが簡潔に。専門用語は避ける。',
};

const empty: TenantConfig = {
  ...base,
  slug: 'newco',
  companyName: '株式会社ニュー',
  displayName: 'ニュー窓口',
  greeting: 'こんにちは',
};

function report(label: string, prompt: string, expectIn: string[], expectOut: string[]) {
  console.log(`\n── ${label}（${prompt.length}文字）`);
  for (const s of expectIn) {
    console.log(`  ${prompt.includes(s) ? '✓ 含む  ' : '✗ 欠落  '}${s}`);
  }
  for (const s of expectOut) {
    console.log(`  ${!prompt.includes(s) ? '✓ 含まない' : '✗ 混入  '}${s}`);
  }
}

report(
  'ZEST（既定テナント・profile未設定）',
  buildSystemPrompt({ tenant: zest }),
  ['株式会社ZESTの公式ウェブサイト', 'カチカタ', '初期費用300万円', 'escalate_to_slack'],
  ['ACME']
);

report(
  'ACME（profile設定済み）',
  buildSystemPrompt({ tenant: acme, knowledge: '### 最新のお知らせ\n- 年末休業のご案内' }),
  ['株式会社ACMEの公式ウェブサイト', '業務用コーヒーマシン', '専門用語は避ける', '年末休業のご案内'],
  ['カチカタ', 'SheetViz', '株式会社ZEST', '300万円']
);

report(
  '新規テナント（profile未設定）',
  buildSystemPrompt({ tenant: empty }),
  ['株式会社ニュー', '推測で答えず'],
  ['カチカタ', '株式会社ZEST']
);
