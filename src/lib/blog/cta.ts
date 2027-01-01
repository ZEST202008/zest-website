/**
 * 記事の最後に出す案内。
 *
 * NotionのCTA（セレクト）の値をキーにして引く。空欄や載っていない値のときは
 * カテゴリごとの既定にするので、選び忘れても案内は出る。
 */
export type ArticleCtaContent = {
  /** 計測で使う名前 */
  id: string;
  title: string;
  body: string;
  href: string;
  label: string;
};

const CTAS: Record<string, ArticleCtaContent> = {
  相談: {
    id: 'contact',
    title: '自社の業務に合わせた仕組みを、つくりませんか',
    body: '「何から手をつけるか」の整理からご相談いただけます。',
    href: '/contact',
    label: '無料で相談する',
  },
  無料診断: {
    id: 'is_diagnosis',
    title: '止まったお取引先を、掘り起こせる会社かどうか',
    body: '全11問・約3分の無料診断で確かめられます。売上などの数字の入力は不要です。',
    href: '/services/inside-sales#diagnosis',
    label: '無料診断をはじめる',
  },
  AIチャット: {
    id: 'ai_chat',
    title: '自社サイトの問い合わせに、AIが24時間お答えします',
    body: '最短2週間で始められます。会社情報の整理から設置後の運用まで、お任せいただけます。',
    href: '/services/ai-chat-assistant',
    label: 'AIチャットの詳細を見る',
  },
  SheetViz: {
    id: 'sheetviz',
    title: '使い慣れたスプレッドシートのまま、営業を仕組みに',
    body: 'Googleスプレッドシートを土台に、営業・インサイドセールス・管理職それぞれに合わせた画面を使えます。',
    href: '/services/sheetviz',
    label: 'SheetVizの詳細を見る',
  },
};

/** 記事に出す案内を決める。お知らせは、明示的に選んだときだけ出す */
export function resolveCta(name: string, category: string): ArticleCtaContent | null {
  if (Object.hasOwn(CTAS, name)) return CTAS[name];
  if (category === 'お知らせ') return null;
  return category === '技術' ? CTAS.相談 : CTAS.無料診断;
}
