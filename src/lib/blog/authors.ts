/**
 * ブログの著者。
 *
 * NotionのAuthor（セレクト）の値をキーにして引く。載っていない名前や空欄のときは
 * 会社名義にする。Notion側で選択肢だけ足しても、ここに経歴を書くまで
 * 個人名は出ない（本人の了承なしに名前が公開されるのを防ぐため）。
 */
export type Author = {
  name: string;
  role: string;
  bio: string;
  photo: string;
  /** プロフィールとして辿れるページ */
  profilePath: string;
};

const AUTHORS: Record<string, Author> = {
  丹澤俊平: {
    name: '丹澤 俊平',
    role: '株式会社ZEST 代表取締役社長',
    bio: '営業・マーケティングの現場からキャリアをスタートし、その後アナリティクスエンジニアとしてデータの専門領域へ。両軸の経験をもとに、中小企業の現場を支援している。',
    photo: '/profile_shunpei.avif',
    profilePath: '/about',
  },
};

export function findAuthor(name: string): Author | null {
  return AUTHORS[name.replace(/\s/g, '')] ?? null;
}
