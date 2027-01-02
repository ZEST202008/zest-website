import { Em, Eyebrow, Heading, HeroPoints, Ph, SalesWorkload } from './parts';

/** 費用版だけの部分。「今のやり方で何を失っているか」から入る */

export function CostHero() {
  return (
    <>
      <p className="text-lg md:text-2xl font-black !leading-normal"><Ph>営業会議のたびに</Ph><Ph>「止まったお取引先を掘り起こそう」。</Ph><br /><Em><Ph>それが、掛け声で</Ph><Ph>終わっていませんか。</Ph></Em></p>
      <h1 className="text-[32px] md:text-[56px] font-black !leading-[1.3]">
        止まったお取引先の<br />掘り起こしを<br />営業に足すと、<br />
        <Em>できる人から<br />疲弊していく。</Em>
      </h1>
      <HeroPoints label="掛け声で終わるたびに、積み上がるコスト" items={[
        { title: '掘り起こしが、思うように進まない', desc: '社長が何度確認しても、前に進まない' },
        { title: '現場が疲弊し、報告が上がらなくなる', desc: '本来の商談まで中途半端に' },
        { title: '営業のやる気（エンゲージメント）が下がる', desc: 'できる営業ほど、先に辞めていく' },
      ]} />
      <p className="text-base md:text-[19px] leading-[1.9] text-neutral-700">掘り起こして、連絡を続ける。その仕事を、社内の専任チームに任せる。営業は商談に集中でき、掘り起こしが止まらずに進みます。そのチームを、<Em>現場で成果を確かめてきた型で</Em>、スタッフ1名から、御社の中につくります。立ち上げの初期費用（一度きり）のあと、毎月の費用は、ZESTへのシステム利用料3万円と、そのスタッフの人件費だけです。</p>
    </>
  );
}

export function CostProblem() {
  return (
    <>
      <div className="space-y-2.5">
        <Eyebrow>見えないコスト</Eyebrow>
        <p className="text-[22px] md:text-3xl font-black !leading-normal"><Ph>掘り起こしを、営業に</Ph><Ph>足していませんか。</Ph><br /><Em><Ph>そのコストは、PLに</Ph><Ph>別の名前で出てきます。</Ph></Em></p>
        <Heading><Ph>掘り起こしを</Ph><Ph>営業に足すと、</Ph><br /><Ph>見えないところで</Ph><Ph>コストがふくらみます。</Ph></Heading>
      </div>
      <div className="space-y-3.5 text-[17px] [&>p]:leading-[1.9]">
        <p>営業会議のたびに同じ話をして、掛け声で終わる。そのたびに、社長の言葉は少しずつ軽くなっていきます。</p>
        <p>営業担当者の一日は、目の前の仕事で埋まっています。眠っているお取引先には、まだ「欲しい」という声が表に出ていません。声のない相手に連絡する理由をつくり、断られ、また時期をおいて連絡する。掘り起こしは、それほど手間のかかる仕事です。</p>
        <p>そこに掘り起こしを足すと、どうなるか。はじめは「やります」と言ってくれます。けれど、目の前の商談に押されて、掘り起こしの報告はだんだん上がってこなくなります。確かめても、言い続けても進まず、掘り起こしも本来の仕事も中途半端になり、ほかの仕事にも差し支えが出てきます。</p>
        <p>やがて商談の質が落ちます。そして、責任感のあるできる営業ほど、先に疲弊して辞めていきます。辞めた人の代わりを採っても、その人の仕事もまた「全部乗せ」です。</p>
        <p>辞めた人を採り直す費用も、伸び悩む売上も、元をたどれば、ここから始まっています。社員の怠慢ではなく、仕事の組み方の問題です。</p>
      </div>
      <p className="text-xl md:text-[28px] font-black !leading-normal"><Ph>単発や短期なら、</Ph><Ph>営業で対応できます。</Ph><br /><Em><Ph>続けることができるのは、</Ph><Ph>専任チームです。</Ph></Em></p>
      <div className="grid md:grid-cols-2 gap-5">
        <div className="bg-white border border-neutral-300 rounded-2xl p-6 space-y-3.5">
          <span className="inline-block bg-neutral-500 text-white text-sm font-black rounded-full px-3.5 py-0.5">営業（正社員）に足した場合</span>
          <p className="text-lg font-black leading-normal">単発・短期ならできる。けれど、続けるのは難しい。</p>
          <p className="text-[15px] font-bold leading-normal text-neutral-600">営業担当者ひとりの仕事（全部乗せ）</p>
          <SalesWorkload />
          <div className="border-2 border-dashed border-brand-orange bg-[#FFF3EE] rounded-2xl px-4 py-3">
            <p className="font-black leading-normal">眠っているお取引先の掘り起こし</p>
            <p className="text-sm font-bold leading-relaxed text-brand-orange">→ 足すと、全部が中途半端に</p>
          </div>
          <CostList title="かかり続けるトータルコスト" line="border-neutral-200" items={[
            'お給料と社会保険の固定費',
            '確かめる手間、言い続ける手間',
            '本来の仕事まで中途半端に。商談の質も落ちる',
            'できる人から辞め、採り直し・育て直し',
            '連絡が途切れ、お取引先がまた眠る',
          ]} />
        </div>
        <div className="bg-[#FFF3EE] border-[3px] border-brand-orange rounded-2xl p-6 space-y-3.5">
          <span className="inline-block bg-brand-orange text-white text-sm font-black rounded-full px-3.5 py-0.5">専任チームに任せた場合</span>
          <p className="text-lg font-black leading-normal">続けるほど、お付き合いの質が上がる。</p>
          <p className="text-[15px] font-bold leading-normal text-neutral-600">専任チームの仕事は、ひとつだけ</p>
          <div className="border-2 border-brand-orange bg-white rounded-2xl px-4 py-3">
            <p className="font-black leading-normal">眠っているお取引先の掘り起こし</p>
            <p className="text-sm font-bold leading-relaxed text-brand-orange-dark">→ 掘り起こして、連絡を続ける</p>
          </div>
          <CostList title="続くから、財産になる" line="border-orange-200" items={[
            '決まった型と専用のCRMで、ほどよい間隔の連絡が続いていく',
            'お取引先とのコミュニケーションが途切れず、続く連絡そのものがサービスになる',
            '営業は、専任チームからトスアップされた（渡された）案件をアタックすることに専念できる',
            '人が替わっても、型とCRMが残るので続けられる',
          ]} />
        </div>
      </div>
      <p className="bg-white rounded-2xl px-6 py-5 text-lg md:text-[22px] font-black !leading-relaxed">掘り起こして、連絡を続ける。その仕事は営業に足さず、<Em>専任チーム</Em>に任せる。営業は、トスアップされた案件に専念する。<br />それが、営業も社長も守る近道です。</p>
    </>
  );
}

function CostList({ title, line, items }: { title: string; line: string; items: string[] }) {
  return (
    <div className={`border-t pt-3 ${line}`}>
      <p className="text-sm font-bold leading-relaxed text-neutral-600">{title}</p>
      <ul className="mt-1 list-disc pl-5 space-y-1.5 text-[15px] leading-relaxed text-neutral-700">
        {items.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </div>
  );
}
