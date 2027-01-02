import { Em, Eyebrow, Heading, HeroPoints, Ph, SalesWorkload } from './parts';

/** 売上版だけの部分。「何が得られるか」から入る */

export function SalesHero() {
  return (
    <>
      <p className="text-lg md:text-2xl font-black !leading-normal">新規は営業に。<br /><Ph>止まったお取引先は、</Ph><Ph><Em>専任チームに。</Em></Ph></p>
      <h1 className="text-[32px] md:text-[56px] font-black !leading-[1.3]">
        新しいお客様を<br />探す前に。<br />
        <Em>売上を伸ばす近道は、<br /><Ph>眠っている</Ph><Ph>お取引先です。</Ph></Em>
      </h1>
      <HeroPoints label="なぜ、近道なのか" items={[
        { title: 'すでに御社を知っている', desc: '信頼を一からつくらなくていい' },
        { title: '過去の取引の記録がある', desc: '何を勧めればいいか分かる' },
        { title: '新しいお客様より話が早い', desc: '売上につながりやすい' },
      ]} />
      <p className="text-base md:text-[19px] leading-[1.9] text-neutral-700">専任チームが定期的に声をかけ、「ちょうど相談したかった」という温まった商談を営業に届けます。そのチームを、<Em>現場で成果を確かめてきた型で</Em>、スタッフ1名・月約9万円から、御社の中につくります。</p>
    </>
  );
}

export function SalesProblem() {
  return (
    <>
      <div className="space-y-2.5">
        <Eyebrow>なぜ、続かないのか</Eyebrow>
        <p className="text-[22px] md:text-3xl font-black !leading-normal"><Ph>掛け声では、</Ph><Ph>どの会社もやっている。</Ph><br /><Em><Ph>でも、自社の財産に</Ph><Ph>なっていますか。</Ph></Em></p>
        <Heading><Ph>掘り起こしが</Ph><Ph>掛け声で終わるのは、</Ph><br /><Ph>営業の仕事が</Ph><Ph>「全部乗せ」だからです。</Ph></Heading>
      </div>
      <div className="grid lg:grid-cols-[1.15fr_1fr] gap-8 items-start">
        <div className="space-y-3.5 text-[17px] [&>p]:leading-[1.9]">
          <p>営業担当者の一日は、目の前の仕事で埋まっています。</p>
          <p>眠っているお取引先には、まだ「欲しい」という声が表に出ていません。声のない相手に連絡する理由をつくり、断られ、また時期をおいて連絡する。営業には重い負担なので、いつも後回しになります。</p>
          <p>社員の怠慢ではなく、仕事の組み方の問題です。営業を一人増やしても、その人の仕事もまた「全部乗せ」になります。</p>
        </div>
        <div className="bg-white border border-neutral-300 rounded-2xl p-6 space-y-3.5">
          <p className="text-[15px] font-bold leading-normal text-neutral-600">営業担当者ひとりの仕事</p>
          <SalesWorkload />
          <div className="border-2 border-dashed border-brand-orange bg-[#FFF3EE] rounded-2xl px-4 py-3 flex flex-wrap items-center gap-x-3">
            <span className="font-black">眠っているお取引先の掘り起こし</span>
            <span className="text-sm font-bold text-brand-orange">→ いつも後回し</span>
          </div>
        </div>
      </div>
      <p className="bg-white rounded-2xl px-6 py-5 text-lg md:text-[22px] font-black !leading-relaxed">売上の伸びしろは、まだ声になっていない需要の側にあります。<br />そこに、営業とは別の<Em>専任チーム</Em>を当てます。</p>
    </>
  );
}
