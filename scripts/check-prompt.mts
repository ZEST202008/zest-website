/**
 * プロンプト生成の確認用スクリプト（検証専用・デプロイには影響しない）。
 *   npx tsx scripts/check-prompt.mts
 */
import { buildSystemPrompt } from '../src/lib/agent/system-prompt';
import {
  assembleKnowledge,
  CORRECTION_SOURCE_ID,
  CORRECTION_SOURCE_LABEL,
} from '../src/lib/knowledge/types';
import type { TenantConfig } from '../src/lib/tenant/types';

let failed = 0;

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
    const ok = prompt.includes(s);
    if (!ok) failed += 1;
    console.log(`  ${ok ? '✓ 含む  ' : '✗ 欠落  '}${s}`);
  }
  for (const s of expectOut) {
    const ok = !prompt.includes(s);
    if (!ok) failed += 1;
    console.log(`  ${ok ? '✓ 含まない' : '✗ 混入  '}${s}`);
  }
}

function check(label: string, ok: boolean, detail = '') {
  if (!ok) failed += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${label}${detail ? `  ${detail}` : ''}`);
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


// ── 事実の優先順（正本は会社情報。取り込み元は参考） ──
{
  const prompt = buildSystemPrompt({
    tenant: acme,
    knowledge: '### 訂正・補足\n送料は880円です。\n\n### 会社サイト\n送料は770円です。',
  });
  console.log('\n── 優先順の明記');
  check('正本であることを示す見出しがある', prompt.includes('## 会社・サービス情報（正本）'));
  check('参考情報として渡している', prompt.includes('## 参考情報（自動取得）'));
  check('優先順の節がある', prompt.includes('## 情報が食い違うときの優先順（厳守）'));
  check('訂正・補足が1番', /1\. 「訂正・補足」/.test(prompt));
  check('正本が2番', /2\. 上記の「会社・サービス情報（正本）」/.test(prompt));
  check('参考情報が3番', /3\. その他の参考情報/.test(prompt));
  check(
    '優先順は参考情報より後に置く（直前の指示が効くように）',
    prompt.indexOf('## 情報が食い違うときの優先順（厳守）') >
      prompt.indexOf('## 参考情報（自動取得）')
  );
  check(
    '創作禁止の対象に参考情報も含める',
    prompt.includes('「会社・サービス情報」と「参考情報」に書かれていないことは創作しない')
  );
}

// ── 訂正・補足は必ず先頭 ──
{
  console.log('\n── 取り込み元の並び');
  const assembled = assembleKnowledge([
    { id: 'site-1', type: 'site', label: '会社サイト', text: '送料は770円です。' },
    { id: CORRECTION_SOURCE_ID, type: 'text', label: CORRECTION_SOURCE_LABEL, text: '送料は880円です。' },
    { id: 'gdoc-1', type: 'gdoc', label: '料金表', text: '送料は820円です。' },
  ]);
  check(
    '訂正・補足が先頭（配列の2番目に入れても）',
    assembled.startsWith(`### ${CORRECTION_SOURCE_LABEL}`) &&
      assembled.indexOf(CORRECTION_SOURCE_LABEL) < assembled.indexOf('会社サイト')
  );
  check('他の取り込み元も残る', assembled.includes('会社サイト') && assembled.includes('料金表'));
}

console.log(`\n失敗: ${failed}件`);
if (failed > 0) process.exit(1);
