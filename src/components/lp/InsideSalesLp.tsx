import Image from 'next/image';
import { Download, MessageCircle } from 'lucide-react';
import LpLink, { LpView, OpenChatButton, type LpVariant } from './LpLink';
import MechanismDiagram from './MechanismDiagram';
import { Eyebrow, Heading, Lead, Em, Ph } from './parts';
import { SalesHero, SalesProblem } from './SalesIntro';
import { CostHero, CostProblem } from './CostIntro';

/**
 * インサイドセールス内製化の広告LP（売上版・費用版）。
 *
 * 2本で違うのは、最初の画面・2つ目のまとまり・費用の表の内訳・最後の一文だけ。
 * 残りを共通にしているのは、どちらの切り口が効いたかを比べるため。
 * ほかの部分まで変えると、差が出ても理由が分からなくなる。
 *
 * 文言は広告の画像・本文と対になっている。片方だけ変えると、
 * 広告を押した人が「違うページに来た」と感じて帰ってしまう。
 */

/**
 * 広島県内の、今期の残りの枠。
 * 1社決まったら、その日のうちに減らすこと。実際より少なく見せるのも、
 * 埋まったのに残っていると見せるのも、景品表示法の有利誤認にあたりうる。
 * 0になったら、表示そのものを「次の受付」の案内に差し替える。
 */
const REMAINING_SLOTS = 2;

const SELLING_POINTS = ['全11問・約3分', 'タップだけ', '売上などの数字の入力は不要', '結果はその場で'];

const ASSETS = [
  {
    name: '組織運営の憲法',
    formal: 'インサイドセールス・ガイドライン',
    desc: '専任チームの目的と使命から、運営のメソッドまでをまとめた、チームの設計図です。誰が何をするか、どんな話になったら営業へ渡すか、目標に届かないときどうするかまで文書にします。',
    effect: '営業や他の部署とぶつからず、社長が裁かなくて済む',
  },
  {
    name: '現場の羅針盤',
    formal: 'セールスプレイブック（台本集を含む）',
    desc: '電話をかけるオペレーターを動かすための、具体的なメソッドをまとめた手引き書です。相手を知る準備から、話す台本、断られたときの返し方、よくある質問への答え、記録のつけ方まで、御社の商品とお客様に合わせて一冊にします。',
    effect: '営業経験のない人でも、同じ質で始められる',
  },
  {
    name: '実行基盤',
    formal: 'インサイドセールス専用CRM（SheetViz）＆活用ガイド',
    desc: 'お取引先ごとの記録を残し、次にいつ連絡するかを知らせる専用の仕組みです。次の一手と後追いも自動で出します。使い方の手順書も付けます。',
    effect: '指示がなくても、オペレーターが自分で動ける',
  },
  {
    name: '組織拡張の鍵',
    formal: '採用・立ち上げパッケージ',
    desc: 'オペレーターを採用し、立ち上げるための道具一式です。採りたい人物像（ペルソナ）から、求人票、面接で見るところをまとめた表、最初の研修の進め方まで入っています。',
    effect: '人が集まり、立ち上がる。入れ替わっても迎え直せる',
  },
];

const PROOFS = [
  {
    label: '経験',
    title: '経営歴30年以上の現場',
    desc: '4つの会社を創業し、社員ゼロから数百名まで、チームを一から立ち上げてきました。雇用形態を問わず、人を戦力にする方法を磨いてきた年月です。',
  },
  {
    label: '実証',
    title: '自社での実践',
    desc: '営業がすべてを抱える体制では、止まったお取引先の掘り起こしまで手が回らず、取りこぼしが増えていきました。そこで掘り起こし専任のチームを社内に立ち上げ、それが会社の成長を支える柱の一つになりました。いまのZESTでも同じ型を回しています。',
  },
  {
    label: '再現',
    title: '他社での支援',
    desc: '自社で確かめた型を、さまざまな業種の会社の立ち上げに活かしてきました。広島にも、この仕組みを取り入れて3年になる会社があります。',
  },
];

const OUTSOURCE = [
  { label: '誰が連絡するか', value: '御社の名前で、外の人がかける' },
  { label: '連絡の目的', value: '契約で決めた成果（アポの数など）を追う' },
  { label: 'お取引先にとって', value: '知らない人からの電話' },
  { label: '毎月の費用', value: '固定の費用が、ずっと続く' },
  { label: 'やめたとき', value: '人もノウハウも、社内に残らない' },
];

const FAQ = [
  {
    q: '営業の採用を考えています。それとは別の話ですか？',
    a: '採用を止める話ではありません。新規は営業に、止まったお取引先は専任チームに。採用した営業が商談に集中できるようにする、役割分担の話です。',
  },
  {
    q: '外の代行に任せるのと、何が違いますか？',
    a: '大きな違いは、誰が、何のために連絡するかです。外の代行は、契約で決めた成果（アポの数など）を追います。専任チームは、御社の人が、お付き合いを続けるために、ほどよい間隔で丁寧に連絡を重ねます。売り込まない連絡も、大切な仕事です。その積み重ねが、御社の看板（ブランド）を守り、育てていきます。',
  },
  {
    q: 'パートのスタッフで、本当に回りますか？',
    a: 'ZESTのメソッドを活用することが前提です。そのうえで、専任チームはパートの方1名から始められます。連絡する相手は御社を知っているお取引先なので、飛び込みより始めやすい相手です。営業の経験がない方でも回せるように、決まった型と仕組みをパッケージにしています。',
  },
  {
    q: '社内に詳しい人がいなくても大丈夫ですか？',
    a: '大丈夫です。最初から詳しい人は要りません。ガイドライン（組織運営の憲法）とセールスプレイブック（現場の羅針盤）を使って進めるうちに、御社の方が詳しい人になっていきます。システムの設定までこちらで用意し、約3か月（最長4か月）、私たちが直接伴走します。',
  },
  {
    q: 'なぜ広島県内は2社だけなのですか？',
    a: '広島には、いま深くお付き合いしている会社があります。そのうえで、専任チームが根づくまで私たちが直接伴走するため、手を広げず、一社一社を丁寧に進める方針です。だから、広島県内は2社に限ってお受けしています。',
  },
  {
    // 診断は会社名も連絡先も聞かず、回答をどこにも送っていない。
    // 診断で連絡先を聞くように変えたら、ここも書き換えること。
    q: '診断のあと、連絡はありますか？',
    a: '診断だけで、ZESTからご連絡することはありません。診断では、会社名もご連絡先もお聞きしないためです。資料やお打ち合わせをお申し込みいただいた場合は、ご連絡することがあります。',
  },
];

function DiagnosisCta({ variant, location }: { variant: LpVariant; location: string }) {
  return (
    <div className="flex flex-col items-center gap-2.5 text-center">
      <LpLink variant={variant} cta="diagnosis" location={location}
        className="min-h-[60px] w-full sm:w-auto px-6 sm:px-9 py-3 text-[17px] md:text-xl">
        <span><Ph>御社の売上の伸びしろを、</Ph><Ph>3分で診断（無料）</Ph></span>
      </LpLink>
      <p className="text-sm leading-relaxed text-neutral-600">
        <Ph>全11問・タップだけ　／　</Ph><Ph>売上などの数字の入力は不要　／　</Ph><Ph>結果はその場で</Ph>
      </p>
    </div>
  );
}

function DocumentCta({ variant, location }: { variant: LpVariant; location: string }) {
  return (
    <>
      <LpLink variant={variant} cta="document" location={location} className="min-h-[52px] px-7 text-[17px]">
        <Download size={20} aria-hidden="true" /> サービスの概要をダウンロード
      </LpLink>
      <p className="text-[13px] leading-relaxed text-neutral-600">
        読む時間の目安 約5分（PDF）。会社名・お名前・メールアドレスをご入力いただくと、その場でダウンロードできます
      </p>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-inherit pt-3">
      <dt className="text-sm leading-relaxed text-neutral-600">{label}</dt>
      <dd className="text-lg font-bold leading-relaxed [word-break:auto-phrase]">{children}</dd>
    </div>
  );
}

export default function InsideSalesLp({ variant }: { variant: LpVariant }) {
  const isCost = variant === 'cost';

  return (
    <div className="bg-white text-neutral-900 max-md:pb-24">
      <LpView variant={variant} />

      <header className="border-t-[6px] border-t-brand-orange border-b border-b-neutral-200">
        <div className="max-w-[1120px] mx-auto px-5 py-3.5 flex items-center justify-between gap-4">
          <Image src="/zest-logo.png" alt="株式会社ZEST" width={91} height={40} priority className="h-10 w-auto" />
          <LpLink variant={variant} cta="diagnosis" location="header" className="min-h-[44px] px-[18px] text-[15px]">
            無料診断（3分）
          </LpLink>
        </div>
      </header>

      {/* 1. 最初の画面 */}
      <section className="px-5 pt-10 md:pt-14 pb-16">
        <div className="max-w-[860px] mx-auto space-y-6">
          <p className="inline-block bg-brand-orange text-white font-black text-[17px] leading-relaxed rounded-lg px-4 py-1.5">
            広島県内　今期の受付は、あと{REMAINING_SLOTS}社
          </p>
          {isCost ? <CostHero /> : <SalesHero />}
          <div className="sm:w-fit"><DiagnosisCta variant={variant} location="hero" /></div>
        </div>
      </section>

      {/* 2. なぜ、続かないのか／見えないコスト */}
      <section className="bg-brand-bg px-5 py-[72px]">
        <div className="max-w-[1080px] mx-auto space-y-7">
          {isCost ? <CostProblem /> : <SalesProblem />}
        </div>
      </section>

      {/* 3. どうすれば、続くのか */}
      <section className="px-5 py-[72px]">
        <div className="max-w-[1080px] mx-auto space-y-8">
          <div className="space-y-2.5">
            <Eyebrow>どうすれば、続くのか</Eyebrow>
            <Heading><Ph>新規は営業に。</Ph><br /><Ph>止まったお取引先は、</Ph><Ph><Em>専任チームに。</Em></Ph></Heading>
            <Lead>
              掘り起こしは、社内の専任チーム（インサイドセールス）が担います。お取引先に定期的に連絡し、声になった瞬間に営業へ渡す。この輪が回り続けるので、営業は温まった商談に集中できます。そして、御社の人が丁寧に連絡を続けること自体が、お取引先へのサービスになり、<strong className="text-neutral-900">御社の看板（ブランド）を守ります。</strong>
            </Lead>
          </div>

          <MechanismDiagram />

          <p className="text-center text-lg md:text-2xl font-black leading-relaxed">
            <Ph>回るほど、お取引先の記録が</Ph><Ph><Em>財産</Em>としてたまる。</Ph>
          </p>

          <div className="border-t border-neutral-200 pt-8 space-y-2.5">
            <h3 className="text-[22px] md:text-[32px] font-black !leading-[1.45]">
              <Ph>この専任チームを、</Ph><Ph><Em>ひとつのパッケージ</Em>で</Ph><br className="hidden md:inline" /><Ph>御社の中につくります。</Ph>
            </h3>
            <Lead>構築から採用、立ち上げ、日々の回し方まで。オペレーターが自分で動き続ける仕組みも入っているので、新しいチームの管理の手間は増えません。</Lead>
          </div>

          <div className="space-y-2">
            <h3 className="text-[22px] md:text-[32px] font-black !leading-[1.45]">
              <Ph>御社に残る財産は、</Ph><Ph><Em>4つの営業資産</Em>です。</Ph>
            </h3>
            <p className="leading-[1.85] text-neutral-700">御社の営業が積み重ねてきた知恵と、ZESTのメソッドを組み合わせて、御社だけの形につくります。終わったあとも、専任チームが御社の中で自走し続けるための資産です。</p>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-3 text-center font-black [&>p]:leading-normal">
            <p className="w-full md:flex-1 bg-neutral-100 rounded-2xl px-3.5 py-4">御社の営業の知恵</p>
            <span className="text-[28px] leading-none text-brand-orange">＋</span>
            <p className="w-full md:flex-1 bg-[#FFF3EE] border-2 border-brand-orange rounded-2xl px-3.5 py-4">ZESTのインサイドセールスのメソッド</p>
            <span className="text-[28px] leading-none text-brand-orange">＝</span>
            <p className="w-full md:flex-1 bg-brand-orange text-white rounded-2xl px-3.5 py-4">御社だけの4つの営業資産</p>
          </div>

          <ul className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {ASSETS.map((a, i) => (
              <li key={a.name} className="flex flex-col gap-1.5 border-2 border-brand-orange rounded-2xl p-5">
                <p className="text-sm font-bold leading-normal text-brand-orange">営業資産 {i + 1}</p>
                <h4 className="text-[21px] font-black">{a.name}</h4>
                <p className="text-sm leading-normal text-neutral-600">{a.formal}</p>
                <p className="text-[15px] leading-[1.8] text-neutral-700">{a.desc}</p>
                <p className="mt-auto border-t border-orange-200 pt-2 text-[15px] font-bold leading-relaxed">{a.effect}</p>
              </li>
            ))}
          </ul>

          <div className="flex justify-center">
            <LpLink variant={variant} cta="diagnosis" location="assets" className="min-h-[56px] px-8 py-3 text-lg">
              <span><Ph>御社の伸びしろを、</Ph><Ph>3分で診断（無料）</Ph></span>
            </LpLink>
          </div>
        </div>
      </section>

      {/* 4. 2社限定と、本人の伴走 */}
      <section className="bg-brand-orange text-white px-5 py-16">
        <div className="max-w-[1080px] mx-auto flex flex-col md:flex-row md:items-center gap-9">
          <div className="flex-1 space-y-3.5">
            <p className="text-[15px] font-bold leading-normal tracking-widest">広島県内　今期の受付は、あと{REMAINING_SLOTS}社</p>
            <h2 className="text-[28px] md:text-[44px] font-black !leading-[1.35]"><Ph>専任チームが根づくまで、</Ph><br /><Ph>私たちが直接伴走します。</Ph></h2>
            <p className="text-[17px] leading-[1.9]">外の代理店や下請けには任せません。一社一社に深く入るため、広島県内は2社に限ってお受けし、決まり次第、受付を終えます。</p>
            <p className="text-[15px] leading-[1.8]">その後も3か月ごとに2社ほどずつ、無料診断を受けていただいた会社から順にご案内します。</p>
          </div>
          <div className="md:w-[290px] shrink-0 bg-white text-neutral-600 rounded-3xl px-6 py-7 text-center">
            <p className="font-bold leading-normal">広島県内・今期の残りの枠</p>
            <p className="text-[80px] font-black !leading-[1.2] text-brand-orange">{REMAINING_SLOTS}<span className="text-[34px]">社</span></p>
            <p className="text-[15px] leading-normal">2社決まり次第、受付終了</p>
          </div>
        </div>
      </section>

      {/* 5. 根拠 */}
      <section className="px-5 py-[72px]">
        <div className="max-w-[1080px] mx-auto space-y-8">
          <div className="space-y-2.5">
            <Eyebrow>根拠</Eyebrow>
            <Heading><Ph>机の上の理屈ではなく、</Ph><br /><Ph>現場で確かめてきた</Ph><Ph>方法です。</Ph></Heading>
          </div>
          <ul className="grid md:grid-cols-3 gap-5">
            {PROOFS.map((p, i) => (
              <li key={p.label} className="bg-[#FFF3EE] rounded-2xl p-6 space-y-2.5">
                <p className="text-[13px] font-bold leading-normal text-neutral-600">{i + 1}　{p.label}</p>
                <h3 className="text-[21px] font-black text-brand-orange">{p.title}</h3>
                <p className="leading-[1.85] text-neutral-700">{p.desc}</p>
              </li>
            ))}
          </ul>
          <div className="bg-[#FFF3EE] rounded-2xl px-6 py-6 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
            <div className="flex-1">
              <p className="text-[17px] font-black leading-relaxed">診断の前に、導入した会社でどんな変化が起きているかを聞きたい方へ。</p>
              <p className="text-[15px] leading-relaxed text-neutral-600">オンラインで30分、私たちが直接お話しします。</p>
            </div>
            <LpLink variant={variant} cta="case" location="proof" className="min-h-[52px] px-6 py-2">
              <span><Ph>導入した会社で何が変わったか、</Ph><Ph>聞いてみる</Ph></span>
            </LpLink>
          </div>
        </div>
      </section>

      {/* 6. 外に任せるか、御社の中につくるか
          id="compare" はリターゲティング広告の着地点。名前を変えると広告のリンクが切れる */}
      <section id="compare" className="bg-brand-bg px-5 py-[72px]">
        <div className="max-w-[1080px] mx-auto space-y-8">
          <div className="space-y-2.5">
            <Eyebrow>外に任せるか、御社の中につくるか</Eyebrow>
            <Heading><Ph>長年のお取引先との</Ph><Ph>信用を、</Ph><br /><Ph><Em>外に預けますか。</Em></Ph></Heading>
            <Lead>お取引先は、御社が何十年もかけて築いてきた信用そのものです。専任チームは、売り込むためではなく、お付き合いを続けるために、ほどよい間隔で、御社の人が丁寧に連絡を重ねます。その積み重ねが、<strong className="text-neutral-900">御社の看板（ブランド）を守り、育てていきます。</strong></Lead>
            <Lead>外に任せれば、御社の名前で知らない人が電話をかけ、費用は続き、やめた日に人もノウハウも社内に残りません。社内につくれば、初期の費用は一度きり。その後は月約9万円で回り続け、チームと4つの営業資産が御社に残ります。</Lead>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-white border border-neutral-300 rounded-2xl p-6">
              <h3 className="text-[19px] font-black text-neutral-600 mb-3.5">外の代行に任せる場合</h3>
              <dl className="space-y-3.5 border-neutral-200">
                {OUTSOURCE.map((r) => <Row key={r.label} label={r.label}>{r.value}</Row>)}
              </dl>
            </div>
            <div className="bg-white border-[3px] border-brand-orange rounded-2xl p-6">
              <h3 className="text-[19px] font-black text-brand-orange mb-3.5">社内に専任チームをつくる場合（ZEST）</h3>
              <dl className="space-y-3.5 border-orange-200">
                <Row label="誰が連絡するか">御社の人が、御社の言葉で連絡する</Row>
                <Row label="連絡の目的">お付き合いを続けること。売り込まない連絡も、大切な仕事</Row>
                <Row label="お取引先にとって">御社からの、気にかけてもらえる連絡</Row>
                <Row label="初期の費用（一度きり）">
                  <span className="text-3xl font-black text-brand-orange">150万円</span>（税別）
                  <span className="block text-sm font-normal text-neutral-600">4つの営業資産の構築と納品、約3か月（最長4か月）の直接の伴走</span>
                </Row>
                <Row label="その後の毎月">
                  合計 <span className="text-3xl font-black text-brand-orange">約9万円</span>（税別）
                  <span className="block text-[15px] font-normal text-neutral-700">
                    {isCost
                      ? '内訳：ZESTへ システム 3万円 ＋ パート（例：1名）の人件費 約6万円（御社から直接）'
                      : '内訳：パート（例：1名）約6万円＋システム 3万円'}
                  </span>
                </Row>
                {isCost && (
                  <Row label="合計の目安（税別）">
                    <Ph>1年目 約258万円／</Ph><Ph>2年目から 年約108万円</Ph>
                    <span className="block text-sm font-normal text-neutral-600">
                      1年目：ZESTへ 約186万円（初期150万円＋月3万円×12か月）＋スタッフの人件費 約72万円（例）<br />
                      2年目から：ZESTへ 36万円＋スタッフの人件費 約72万円（例）
                    </span>
                  </Row>
                )}
                <Row label="残るもの">4つの営業資産と、たまったお取引先のデータ</Row>
              </dl>
            </div>
          </div>

          <p className="text-[13px] leading-[1.8] text-neutral-600">※パートの費用は1名の場合の例で、時給1,500円×1日5時間×月8日で試算した人件費です。御社から直接お支払いいただくものです。システムは顧客管理システム（SheetViz CRM、1〜5名の枠）の月額です。</p>
          <p className="font-bold leading-relaxed">立ち上げは基本3ヶ月（ゆとりを含めて4ヶ月）。土台づくり → 採用と配置 → 実際に回す、の順に進めます。</p>

          <DiagnosisCta variant={variant} location="compare" />

          <div className="border-t border-neutral-300 pt-6 flex flex-col items-center gap-2.5 text-center">
            <p className="font-bold leading-relaxed">まずは資料で、仕組みと費用を知りたい方へ。</p>
            <p className="text-[15px] leading-[1.8] text-neutral-700">眠っているお取引先を、御社の中で掘り起こす。<br />その仕組みと費用を、資料にまとめました。</p>
            <ul className="flex flex-wrap justify-center gap-2 text-[13px] font-bold">
              {['掘り起こしが「掛け声」で終わる3つの理由', '専任チームを回す「4つの鎖」', '費用の目安と、納品する4つの営業資産'].map((t) => (
                <li key={t} className="bg-[#FFF3EE] rounded-full px-3.5 py-1">{t}</li>
              ))}
            </ul>
            <DocumentCta variant={variant} location="compare" />
          </div>
        </div>
      </section>

      {/* 7. 無料診断 */}
      <section className="px-5 py-[72px]">
        <div className="max-w-[1080px] mx-auto">
          <div className="space-y-4">
            <Eyebrow>無料診断</Eyebrow>
            <Heading><Ph>専任チームが、</Ph><Ph>御社に合うかどうか。</Ph><br /><Ph>3分で分かります。</Ph></Heading>
            <Lead>いまのお取引先との付き合い方について、11の問いにタップで答えるだけです。専任チームが御社に合うかどうかを、その場でお返しします。合わないと分かったときは、正直にそうお伝えします。</Lead>
            <ul className="flex flex-wrap gap-2.5 text-[15px] font-bold">
              {SELLING_POINTS.map((t) => <li key={t} className="bg-[#FFF3EE] rounded-full px-4 py-1.5">{t}</li>)}
            </ul>
            <LpLink variant={variant} cta="diagnosis" location="diagnosis" className="min-h-[60px] px-8 text-[19px]">
              無料診断をはじめる
            </LpLink>
          </div>

          <div className="mt-12 bg-brand-bg rounded-2xl px-6 py-6 flex flex-col md:flex-row gap-5">
            <div className="md:w-[300px] shrink-0 space-y-1.5">
              <h3 className="text-xl font-black !leading-normal">結果は、その場で<Em>1枚</Em>に。</h3>
              <p className="text-[15px] leading-[1.8] text-neutral-700">社長にそのままお渡しいただける形です。</p>
            </div>
            <ul className="space-y-2.5 text-[15px] leading-[1.8] text-neutral-700 list-disc pl-5 marker:text-brand-orange">
              <li>4つのことを目盛りで示し、判定の理由と、診断で見えたことを文章でお返しします。</li>
              <li>今は導入をおすすめしない場合は、そうお伝えします。合わない会社に、無理にお勧めはしません。</li>
              <li>売上などの数字の入力は不要です。「眠っている売上は○円」といった数字も、結果には出しません。</li>
            </ul>
          </div>

          <div className="mt-14 bg-[#FFF3EE] rounded-2xl px-6 py-6 flex flex-col md:flex-row md:items-center gap-5">
            <div className="flex-1 flex items-center gap-4">
              <MessageCircle size={40} strokeWidth={1.8} className="text-brand-orange shrink-0" aria-hidden="true" />
              <div>
                <p className="text-lg font-black leading-normal">読んでいて気になったことは、その場でAIに聞けます</p>
                <p className="text-[15px] leading-relaxed text-neutral-600">「うちの業種でも合う？」「スタッフは集まる？」など、24時間お答えします。</p>
              </div>
            </div>
            <OpenChatButton className="min-h-[48px] px-6 rounded-full border-2 border-brand-orange bg-white text-brand-orange font-black hover:bg-orange-50 transition-colors">
              AIに質問する
            </OpenChatButton>
          </div>
        </div>
      </section>

      {/* 8. よくある質問 */}
      <section className="bg-brand-bg px-5 py-[72px]">
        <div className="max-w-[860px] mx-auto space-y-6">
          <div className="space-y-2.5">
            <Eyebrow>よくある質問</Eyebrow>
            <Heading>社長からよくいただく質問</Heading>
          </div>
          <div className="space-y-3">
            {FAQ.map((f) => (
              <div key={f.q} className="bg-white rounded-2xl px-6 py-5 space-y-2">
                <h3 className="text-[17px] font-black !leading-relaxed"><Em>Q.</Em> {f.q}</h3>
                <p className="leading-[1.85] text-neutral-700">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. 最後の出口 */}
      <section className="px-5 py-20">
        <div className="max-w-[720px] mx-auto flex flex-col items-center gap-5 text-center">
          {!isCost && (
            <div className="w-full bg-[#FFF3EE] rounded-2xl px-6 py-6 mb-3 space-y-2.5">
              <Eyebrow>私たちが目指すこと</Eyebrow>
              <p className="text-xl md:text-[26px] font-black !leading-normal"><Ph>新しい手法を探す前に、</Ph><Ph>まず足元を。</Ph></p>
              <p className="leading-[1.9] text-neutral-700 text-left md:text-center">何十年と積み重ねてきたお取引先は、御社の中にすでにある大きな資産です。その資産を仕組みで生かし、もう一度、成長曲線を描く。そのお手伝いをすることが、私たちの目指すことです。</p>
            </div>
          )}
          <h2 className="text-[26px] md:text-[42px] font-black !leading-[1.45]"><Ph>掛け声を、<Em>財産</Em>に変える。</Ph><br /><Ph>まずは3分の診断から。</Ph></h2>
          <DiagnosisCta variant={variant} location="closing" />
          <div className="w-full border-t border-neutral-200 mt-3 pt-7 flex flex-col items-center gap-3.5">
            <p className="font-bold leading-relaxed">診断の前に、導入した会社でどんな変化が起きているかを聞きたい方へ。<br />オンラインで30分、私たちが直接お話しします。</p>
            <LpLink variant={variant} cta="case" location="closing" className="min-h-[52px] px-7 py-2 text-[17px]">
              <span><Ph>導入した会社で何が変わったか、</Ph><Ph>聞いてみる</Ph></span>
            </LpLink>
            <p className="mt-2 font-bold leading-relaxed">まずは資料で、仕組みと費用を知りたい方へ。</p>
            <DocumentCta variant={variant} location="closing" />
            <a href="/" target="_blank" rel="noopener" className="text-sm text-neutral-600 underline">運営会社について（新しい画面で開きます）</a>
          </div>
        </div>
      </section>

      <footer className="bg-neutral-100 px-5 py-7">
        <div className="max-w-[1080px] mx-auto flex flex-wrap items-center justify-between gap-4 text-sm text-neutral-600">
          <Image src="/zest-logo.png" alt="株式会社ZEST" width={73} height={32} className="h-8 w-auto" />
          <div className="flex flex-wrap gap-5">
            <a href="/" className="underline">会社情報</a>
            <a href="/privacy" className="underline">個人情報の取り扱い</a>
          </div>
          <p className="text-[13px] leading-normal">© {new Date().getFullYear()} ZEST Inc.</p>
        </div>
      </footer>

      {/* 画面の下に貼りつくボタン（スマホのみ）。どこを読んでいても診断へ進める */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 border-t border-neutral-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]
                      px-4 pt-2.5 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-1">
        <LpLink variant={variant} cta="diagnosis" location="sticky" className="w-full max-w-[420px] min-h-[52px] text-[17px]">
          無料診断（3分）をはじめる
        </LpLink>
        <p className="text-xs leading-normal text-neutral-600">全11問・タップだけ　／　数字の入力は不要</p>
      </div>
    </div>
  );
}
