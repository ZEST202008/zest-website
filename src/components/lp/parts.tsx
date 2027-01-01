/** 広告LPの文字まわりの部品 */

/** 見出しの上の小さなラベル */
export const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[15px] font-bold leading-normal tracking-widest text-brand-orange">{children}</p>
);

/** オレンジの強調 */
export const Em = ({ children }: { children: React.ReactNode }) => (
  <span className="text-brand-orange">{children}</span>
);

/**
 * 途中で折り返してほしくない、ひとまとまりの言葉。
 * スマホで「終わるの／は、」のように切れると、広告の決め台詞が読みにくくなる。
 */
export const Ph = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-block">{children}</span>
);

export const Heading = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-[26px] md:text-[40px] font-black !leading-[1.4]">{children}</h2>
);

export const Lead = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[17px] leading-[1.9] text-neutral-700">{children}</p>
);

/** 最初の画面の3つの箱 */
export function HeroPoints({ label, items }: { label: string; items: { title: string; desc: string }[] }) {
  return (
    <div className="space-y-2.5">
      <Eyebrow>{label}</Eyebrow>
      <ul className="grid md:grid-cols-3 gap-3">
        {items.map((i) => (
          <li key={i.title} className="bg-[#FFF3EE] rounded-2xl px-[18px] py-4 space-y-1">
            <p className="text-[17px] font-black leading-normal [word-break:auto-phrase]">{i.title}</p>
            <p className="text-sm leading-relaxed text-neutral-700">{i.desc}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 営業担当者がひとりで抱えている仕事の札 */
export function SalesWorkload() {
  return (
    <ul className="flex flex-wrap gap-2.5 text-[15px] font-medium">
      {['新規の開拓', '見積もり', 'いまのお取引先の対応', '納品の段取り', '急なトラブル', '社内の会議'].map((t) => (
        <li key={t} className="bg-neutral-100 rounded-full px-4 py-1.5">{t}</li>
      ))}
    </ul>
  );
}
