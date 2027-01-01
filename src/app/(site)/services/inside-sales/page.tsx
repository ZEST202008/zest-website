import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight, Target, Clock, Archive, TrendingUp,
  CheckCircle, Package,
} from 'lucide-react';
import { InsideSalesArt } from '@/components/graphics/service-art';
import IsDiagnosis from '@/components/lead/IsDiagnosis';
import DocumentSection from '@/components/lead/DocumentSection';
import { InsideSales90Diagram } from '@/components/graphics/service-diagrams';
import JsonLd from '@/components/seo/JsonLd';
import { serviceJsonLd, breadcrumbJsonLd } from '@/lib/seo/structured-data';

export const metadata: Metadata = {
  title: 'インサイドセールス内製化プログラム｜止まったお取引先を掘り起こす専任チームを社内に',
  description: '取引が止まったお取引先へ定期的に連絡を続ける専任チームを、御社の社内に立ち上げます。初期費用150万円、運用は月約9万円（システム3万円＋スタッフ人件費の目安6万円）。立ち上げは目安3か月、最長4か月。',
  openGraph: {
    images: [{ url: '/og/v3/inside-sales.png', width: 1200, height: 630, alt: 'インサイドセールス内製化プログラム' }],
  },
  twitter: {
    images: ['/og/v3/inside-sales.png'],
  },
};

// ── データ定義 ────────────────────────────────────────

// 外の代行と社内チームの比較。
// 依頼どおり、左（代行）を赤や✗で否定的に見せる装飾は使わない。
// 違いは「良し悪し」ではなく「誰が・何のために連絡するか」なので、
// 左は淡く、右を強調するだけにとどめる。
const COMPARISON = [
  {
    label: '誰が連絡するか',
    outsource: '御社の名前で、外の人がかける',
    inhouse: '御社の人材が、御社の言葉で連絡する',
  },
  {
    label: '連絡の目的',
    outsource: '契約で決めた成果（アポの数など）を追う',
    inhouse: 'お付き合いを続けること。売り込まない連絡も、大切な仕事',
  },
  {
    label: 'お取引先にとって',
    outsource: '知らない人からの電話',
    inhouse: '御社からの、気にかけてもらえる連絡',
  },
  {
    label: 'やめたとき',
    outsource: '人もノウハウも、社内に残らない',
    inhouse: '4つの営業資産と、お取引先の記録が残る',
  },
];

const CONCEPTS = [
  {
    icon: <Target size={22} className="text-brand-orange" />,
    num: 'Concept 01',
    title: 'KFSの型を導入し、KPIで管理する',
    desc: '私たちが長年の現場で見極めてきた、成果に直結する行動（KFS：Key Factor for Success）。その「型」を、御社に合わせて導入します。管理するのは、アポ獲得数や「とにかく○件かけろ」という量ではなく、その型を決めたとおりに繰り返せているかどうか。「ベストタイム架電・翌日準備・システム主導の追客・CRMへの記録」という型の反復を、行動の目標（KPI）で見続けます。成果は、正しいプロセスを続けた先についてきます。',
  },
  {
    icon: <Clock size={22} className="text-brand-orange" />,
    num: 'Concept 02',
    title: '週2〜3日・1日5時間の超高効率モデル',
    desc: 'フルタイムで精神をすり減らすのではなく、集中した短時間で最大の成果を出す。「週2〜3日・1日5時間・高時給」という条件は、能力は高くてもフルタイムでは働けない方（子育て中の方など）に届きやすく、採用の面でも有利に働きます。',
  },
  {
    icon: <Archive size={22} className="text-brand-orange" />,
    num: 'Concept 03',
    title: '定期接触による「タイミングキャッチ」',
    desc: '多忙な外勤営業が追いきれない休眠顧客に、CRMと型化されたオペレーションで継続的なタッチポイントを構築。ニーズが再び動いたタイミングを捉え、温まった状態でフィールド営業へトスアップします。',
  },
  {
    icon: <TrendingUp size={22} className="text-brand-orange" />,
    num: 'Concept 04',
    title: 'あえての「高時給設定」— エンゲージメントを高める',
    desc: '市場相場より明確に高い時給（例：1,500〜2,000円）を意図的に設定。「短時間・高時給」という条件が「この仕事を大切にしたい」という気持ちを生み、定着につながります。仕事に誇りを持ったスタッフは、決められたプロセスを自ら大切に守り、チームの成果に力を注ぎます。経営にとって、極めて合理的な先行投資です。',
  },
];

const PACKAGES = [
  {
    icon: <Package size={20} className="text-brand-orange" />,
    title: 'インサイドセールス・ガイドライン',
    label: '組織運営の憲法',
    desc: 'チーム内の業務フローだけでなく、フィールドセールスや他部門との連携条件（どんな案件をどうトスアップするか）までを明文化。IS部隊を孤島にせず、組織全体に分業戦略の意義を浸透させる「憲法」として機能する。',
  },
  {
    icon: <Package size={20} className="text-brand-orange" />,
    title: 'セールスプレイブック',
    label: '現場の羅針盤（台本集を含む）',
    desc: '「私たちの使命」というマインドセットから始まり、ターゲット理解・事前準備・実践スクリプトとFAQ・CRM入力ルールまでを一冊にまとめた、現場の手引き書。営業の経験がない人でも、同じ質で始められます。',
  },
  {
    icon: <Package size={20} className="text-brand-orange" />,
    title: 'インサイドセールス専用CRM（SheetViz）& 活用ガイド',
    label: '実行基盤',
    desc: 'プレイブックの「型」をシステム上で迷いなく実行し、「タイミングキャッチ」と「ネクストアクション（後追い）」を自動化するための専用システム環境と運用手順書。',
  },
  {
    icon: <Package size={20} className="text-brand-orange" />,
    title: '採用・オンボーディングパッケージ',
    label: '組織拡張の鍵',
    desc: '採用思想を具現化する「求人票・面接評価シート（採用プレイブック）」の実務ツール一式と、未経験者を最短4日間で戦力化するための初期研修・90日間ローンチ伴走支援。',
  },
];

const ROADMAP = [
  {
    month: '第1ヶ月',
    period: '1〜30日目',
    title: '基盤構築・戦略策定',
    items: [
      '既存休眠リストの精査・優先順位付け',
      'システム環境（SheetViz IS）のセットアップ',
      '初期プレイブック・スクリプトの完成',
      'プロセスKPIの設計',
    ],
  },
  {
    month: '第2ヶ月',
    period: '31〜60日目',
    title: '採用・オンボーディング',
    items: [
      'プレミアム条件での人材採用（求人票・面接サポート）',
      'システムとプレイブックのトレーニング（最短4日で戦力化）',
      'ロールプレイ・フィードバックセッション',
      '日報運用開始（SheetViz Daily）',
    ],
  },
  {
    month: '第3ヶ月',
    period: '61〜90日目',
    title: '実稼働・初期チューニング',
    items: [
      '架電スタート・データ収集',
      'データ分析でスクリプト・KPIを改善',
      'チームリーダーへのコーチング移管',
      '自走できる運用フローの確立・効果測定レポート',
    ],
  },
];

// ── ページ本体 ────────────────────────────────────────

export default function InsideSalesPage() {
  return (
    <>
      {/* 構造化データ。ページに書いてあることだけを機械向けに言い直す */}
      <JsonLd
        data={serviceJsonLd({
          name: 'インサイドセールス内製化プログラム',
          serviceType: 'インサイドセールスの内製化支援',
          description: '取引が止まったお取引先への定期的な連絡を担う専任チームを、導入企業の社内に立ち上げる支援。',
          path: '/services/inside-sales',
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'ホーム', path: '/' },
          { name: 'インサイドセールス内製化', path: '/services/inside-sales' },
        ])}
      />
      {/* ── Hero ── */}
      <section className="surface-grid bg-brand-bg border-b border-slate-200 py-20">
        <div className="container-inner" data-reveal>
          <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_360px] md:items-center">
            <div>
              <span className="section-label">Service</span>
              <h1 className="text-4xl md:text-5xl font-black text-brand-navy leading-tight mb-4">
                インサイドセールス<br />
                <span className="text-brand-orange">内製化プログラム</span>
              </h1>
              <p className="text-xl text-brand-orange font-bold mb-6">
                〜自社に眠る「既存休眠顧客」を、商談機会に変える〜
              </p>
              <p className="text-slate-600 leading-relaxed max-w-2xl mb-8">
                売上をもう一段伸ばすとき、新しいお客様を探す前に見直せるのが、すでにお付き合いのあるお取引先です。
                一社一社との取引を長く、太く続けていくことが、<strong className="text-slate-800">LTV（顧客生涯価値）の最大化</strong>につながります。
                本プログラムは、初期費用150万円と月約9万円で、その仕組みを御社の社内に立ち上げます。
              </p>
              <Link href="/contact" className="btn-primary">
                <ArrowRight size={18} /> 無料相談を予約する
              </Link>
            </div>
            <div className="mx-auto w-full max-w-sm md:max-w-none">
              <InsideSalesArt />
            </div>
          </div>
        </div>
      </section>

      {/* ── 休眠顧客という資産 ── */}
      <section className="py-20">
        <div className="container-inner max-w-4xl" data-reveal>
          <span className="section-label">Problem</span>
          <h2 className="section-title">連絡が途絶えたお取引先は、静かに他社へ移っていく</h2>
          <p className="section-sub mb-10">
            多忙な外勤営業は、「今すぐ売れない」既存・休眠のお取引先への連絡を、構造的に後回しにします。
            これは売上の機会損失にとどまりません。連絡が途絶えているあいだに、
            <strong className="text-slate-800">お取引先が他社へ移っていくこと</strong>があります。
          </p>
          {/* ここも赤で脅かさない。左は淡く、右を強調するだけにとどめる。
              「見捨てられたと感じている」はLP・プレスリリースと食い違っていた。
              あちらは「御社を嫌いになったのではなく、連絡が途絶えただけ」と書いている。 */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">連絡が途絶えたままの場合</div>
              <h3 className="font-black text-slate-500 text-lg mb-2">静かに他社へ移っていく</h3>
              <p className="text-slate-500 text-sm leading-relaxed">
                取引が止まったお取引先の多くは、御社を嫌いになったわけではなく、連絡が途絶えただけです。
                ただ、そのあいだに必要が生まれれば、最初に頭に浮かぶのは連絡を取り続けている会社になります。
              </p>
            </div>
            <div className="card border-l-4 border-l-brand-orange">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-2">定期接触した場合</div>
              <h3 className="font-black text-brand-navy text-lg mb-2">第一想起のポジション</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                すぐに受注に繋がらなくとも、定期的に「関係を温め続ける」ことは、
                ニーズが再燃した瞬間に真っ先に相談される存在となるための
                御社の看板（ブランド）を守り、育てることにつながります。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 外に任せるか、御社の中につくるか ── */}
      <section className="bg-brand-bg py-20">
        <div className="container-inner max-w-4xl" data-reveal>
          <span className="section-label">In-house or Outsource</span>
          <h2 className="section-title">長年のお取引先との信用を、外に預けますか</h2>
          <p className="section-sub mb-10">
            お取引先は、御社が何十年もかけて築いてきた信用そのものです。専任チームは、売り込むためではなく、
            お付き合いを続けるために、ほどよい間隔で、御社の人が丁寧に連絡を重ねます。
            その積み重ねが、御社の看板（ブランド）を守り、育てていきます。
          </p>
          {/* 横スクロールを出さないため、表ではなく2枚のカードにしている。
              スマホでは縦に積まれる */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Outsource</div>
              <h3 className="font-black text-slate-500 text-lg mb-5">外の代行に任せる場合</h3>
              <dl className="space-y-4">
                {COMPARISON.map((row) => (
                  <div key={row.label}>
                    <dt className="text-xs font-bold text-slate-400 mb-1">{row.label}</dt>
                    <dd className="text-slate-500 text-sm leading-relaxed">{row.outsource}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="card border-l-4 border-l-brand-orange">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-4">In-house</div>
              <h3 className="font-black text-brand-navy text-lg mb-5">社内に専任チームをつくる場合</h3>
              <dl className="space-y-4">
                {COMPARISON.map((row) => (
                  <div key={row.label}>
                    <dt className="text-xs font-bold text-brand-orange mb-1">{row.label}</dt>
                    <dd className="text-slate-600 text-sm leading-relaxed">{row.inhouse}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <div className="card mt-6 bg-white">
            <p className="text-slate-600 text-sm leading-relaxed">
              専任チームは、アポの数ではなく、決めた行動を型どおりに続けられているか（KPI）で見ます。
              だから、受注に直結しない連絡も、大切な成果として続けられます。
            </p>
          </div>
        </div>
      </section>

      {/* ── 4つのコアコンセプト ── */}
      <section className="py-20">
        <div className="container-inner" data-reveal>
          <span className="section-label">4 Core Concepts</span>
          <h2 className="section-title">掘り起こしを続けられる、「究極にシンプル」な4つのコア・コンセプト</h2>
          <p className="section-sub mb-12 max-w-2xl">
            精神論やアポ数のノルマには頼りません。気合や高度なスキルに依存せず、
            システムと「型」に沿ってルーティンを回すだけで成果が出る仕組みを構築します。
          </p>
          <div className="grid md:grid-cols-2 gap-6">
            {CONCEPTS.map((c) => (
              <div key={c.num} className="card flex gap-5 items-start">
                <div className="w-11 h-11 bg-orange-50 rounded-xl flex items-center justify-center shrink-0">
                  {c.icon}
                </div>
                <div>
                  <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-1">{c.num}</div>
                  <h3 className="font-black text-brand-navy text-lg mb-2">{c.title}</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{c.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── コスト比較 ── */}
      <section className="bg-brand-bg py-20">
        <div className="container-inner max-w-4xl" data-reveal>
          <span className="section-label">Cost Comparison</span>
          <h2 className="section-title">外に任せる場合と、御社の中につくる場合</h2>
          <p className="section-sub mb-10">
            立ち上げたあとの毎月の費用は、スタッフの人件費とシステム利用料です。
            お取引先の記録と仕組みは、御社の中に残ります。
          </p>
          {/* 代行を赤や✗で否定的に見せる装飾は使わない（広告・LPと同じ方針）。
              左は淡く、右を強調するだけにとどめる。
              他社の相場は出典を示せないので、金額は書かない。 */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">外の代行に任せる場合</div>
              <div className="text-2xl font-black text-slate-500 mb-2 leading-snug">毎月の費用が、<br />続けるあいだ発生する</div>
              <p className="text-slate-500 text-sm leading-relaxed mb-4">
                御社の名前で、外の人が連絡します。契約が終わると、ノウハウも人材も社内には残りません。
              </p>
              <ul className="space-y-1.5">
                {['ノウハウが社内に残らない', '続けるあいだ費用がかかり続ける', 'お取引先との記録が手元に残らない'].map(t => (
                  <li key={t} className="flex items-start gap-2 text-sm text-slate-500">
                    <span className="text-slate-400 mt-0.5">・</span> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card border-l-4 border-l-brand-orange">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-3">御社の中につくる場合（本プログラム）</div>
              <div className="text-2xl font-black text-brand-navy mb-1 leading-snug">
                月 約9万円<br />
                <span className="text-base font-bold text-slate-500">システム利用料 3万円 ＋ スタッフ人件費の目安 6万円</span>
              </div>
              <p className="text-xs text-slate-400 mb-4">
                人件費の試算例：時給1,500円 × 1日5時間 × 月8日（週2日）＝ 60,000円 / 1名（御社が直接雇用）<br />
                ※ システム費用（SheetViz IS）はアカウント1〜5名枠。6名以上に増やす場合は別途お見積もりします。<br />
                ※ 別に、立ち上げの初期費用150万円（一度きり）がかかります。
              </p>
              <ul className="space-y-1.5">
                {['お取引先の記録とノウハウが社内に残る', '人を増やせば、同じ型のまま広げられる', '御社の人が、御社の言葉で連絡する'].map(t => (
                  <li key={t} className="flex items-start gap-2 text-sm text-slate-700">
                    <CheckCircle size={14} className="text-brand-orange shrink-0 mt-0.5" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4つの納品物 ── */}
      <section className="py-20">
        <div className="container-inner" data-reveal>
          <span className="section-label">Deliverables</span>
          <h2 className="section-title">御社の社内に残る「4つの営業資産」</h2>
          <p className="section-sub mb-12 max-w-2xl">
            一過性の外注ではなく、プログラム終了後も自走し続ける資産を丸ごとお渡しします。
          </p>
          <div className="grid md:grid-cols-2 gap-6">
            {PACKAGES.map((p) => (
              <div key={p.title} className="card flex gap-5 items-start">
                <div className="w-11 h-11 bg-orange-50 rounded-xl flex items-center justify-center shrink-0">
                  {p.icon}
                </div>
                <div>
                  <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-1">{p.label}</div>
                  <h3 className="font-black text-brand-navy text-base mb-2">{p.title}</h3>
                  <p className="text-slate-600 text-sm leading-relaxed">{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 90日ロードマップ ── */}
      <section className="bg-brand-bg py-20">
        <div className="container-inner max-w-4xl" data-reveal>
          <span className="section-label">Roadmap</span>
          <h2 className="section-title">最短90日（＋30日バッファ）ローンチ・ロードマップ</h2>
          <p className="section-sub mb-12">
            非現実的なスケジュールは約束しません。貴社内の意思決定リソースを吸収する
            ＋1ヶ月のバッファを設けた合計4ヶ月体制を推奨しています。
          </p>
          <InsideSales90Diagram />
          <div className="space-y-6">
            {ROADMAP.map((r, i) => (
              <div key={r.month} className="card flex gap-6 items-start">
                <div className="shrink-0 text-center">
                  <div className="w-12 h-12 bg-brand-orange rounded-xl flex items-center justify-center text-white font-black text-sm mb-1">
                    {i + 1}
                  </div>
                  <div className="text-xs text-slate-400 whitespace-nowrap">{r.period}</div>
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-1">{r.month}</div>
                  <h3 className="font-black text-brand-navy text-lg mb-3">{r.title}</h3>
                  <ul className="space-y-1.5">
                    {r.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
                        <CheckCircle size={14} className="text-brand-orange mt-0.5 shrink-0" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── エビデンス ── */}
      <section className="py-20">
        <div className="container-inner max-w-4xl" data-reveal>
          <span className="section-label">Evidence</span>
          <h2 className="section-title">机の上の理屈ではなく、現場で確かめてきた方法です</h2>
          <p className="section-sub mb-10">
            正しいプロセスを積み重ねた先に、商談は生まれます。私たちはそう考え、2つの裏付けとシステムをセットにした型をつくってきました。
          </p>
          <div className="grid md:grid-cols-2 gap-6 mb-10">
            <div className="card">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-3">Evidence 01</div>
              <h3 className="font-black text-brand-navy text-lg mb-3">実現場での「成功実績」という一次情報</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                休眠顧客に対し、どのようなスタンス・言葉でアプローチすればアポイントに繋がるか。
                泥臭い検証と実証を繰り返してきた確固たる成功実績（一次情報）がベースにあります。
                「他社のノウハウ本」ではなく、自社の現場から生まれた知見です。
              </p>
            </div>
            <div className="card">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-3">Evidence 02</div>
              <h3 className="font-black text-brand-navy text-lg mb-3">データ分析が導く「統計的裏付け」</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                現場の膨大な架電データ（誰に、いつ、何を話し、どうなったか）をSheetVizで集約・分析。
                「このプロセスを踏めば、一定確率で成約に近づく」という相関関係を、
                データで確かめてきました。
              </p>
            </div>
          </div>
          <h3 className="font-black text-brand-navy text-xl mb-6">これらを実現する「2つの武器」</h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card border-l-4 border-l-brand-orange">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-2">武器 01</div>
              <h4 className="font-black text-brand-navy mb-2">SheetViz — データ可視化 & 実行基盤</h4>
              <p className="text-slate-600 text-sm leading-relaxed">
                「今日、誰に、どうアプローチすべきか」をシステムが自動提示。
                入力データは即座に経営ダッシュボードに反映され、未来の売上予測を可能にします。
                オペレーターの「次の行動」を迷わせない、実行基盤として機能します。
              </p>
            </div>
            <div className="card border-l-4 border-l-brand-orange">
              <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-2">武器 02</div>
              <h4 className="font-black text-brand-navy mb-2">カチカタ & プレイブック — 勝ちパターンの科学的再現</h4>
              <p className="text-slate-600 text-sm leading-relaxed">
                特定された「成約に直結する行動（センターピン）」を具体的なトークスクリプトに落とし込み。
                オペレーターはデータで確かめてきた型の通りに実行することで、
                才能や経験に頼らずに成果を再現しやすくなります。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 料金 ── */}
      <section className="bg-brand-bg py-20">
        <div className="container-inner max-w-3xl" data-reveal>
          <span className="section-label">Pricing & ROI</span>
          <h2 className="section-title">料金と投資対効果</h2>
          <p className="section-sub mb-8">
            一過性の代行費用の消費ではなく、貴社内に永続的に利益を生む「資産（仕組み）」を構築するための先行投資です。
          </p>
          <div className="card border-2 border-brand-orange mb-6">
            <div className="text-xs font-bold text-brand-orange uppercase tracking-wider mb-2">
              フルインストール・パッケージ
            </div>
            <div className="text-4xl font-black text-brand-navy mb-1">
              1,500,000 <span className="text-lg font-bold text-slate-400">円（税別）</span>
            </div>
            <p className="text-slate-500 text-sm mb-6">
              初期導入・約3か月（最長4か月）の伴走・4つの資産（ガイドライン / プレイブック / CRM / 採用パッケージ）全納品
            </p>
            <div className="border-t border-slate-100 pt-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                SheetViz IS ランニング費用（別途）
              </div>
              <div className="text-2xl font-black text-brand-navy">
                30,000 <span className="text-sm font-bold text-slate-400">円 / 月（税別）</span>
              </div>
              <p className="text-slate-500 text-xs mt-1">アカウント数1〜5名枠（管理者1名含む）。6名以上に増やす場合は別途お見積もりします。</p>
            </div>
            {/* LPは「月約9万円」と書いている。ここでシステム利用料だけを大きく出すと、
                見比べた社長には違う金額に見える。合計を同じ場所に出す。 */}
            <div className="border-t border-slate-100 pt-4 mt-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                毎月の目安（立ち上げのあと）
              </div>
              <div className="text-2xl font-black text-brand-navy">
                約90,000 <span className="text-sm font-bold text-slate-400">円 / 月（税別）</span>
              </div>
              <p className="text-slate-500 text-xs mt-1">
                システム利用料 月30,000円 ＋ スタッフ人件費の目安 月60,000円。
                人件費は時給1,500円 × 1日5時間 × 月8日（週2日）・1名の例で、スタッフは御社が直接雇用します。
                時給や勤務日数は、地域や会社によって変わります。
              </p>
            </div>
          </div>
          {/* ROI比較 */}
          <div className="space-y-4">
            <h3 className="font-black text-brand-navy text-lg">外に任せる場合との違い</h3>
            {/* 代行を悪く言わない。仕組みの違いだけを並べる（広告・LPと同じ方針）。
                他社の相場は出典を示せないので、金額は書かない。 */}
            <p className="text-slate-500 text-sm">
              どちらが良い悪いではありません。お金の出かたと、やめたときに何が残るかが違います。
            </p>
            <div className="card">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                アポイント獲得代行（成果報酬型）
              </div>
              <p className="text-slate-600 text-sm leading-relaxed">
                契約で決めた成果（アポの数など）を追う形です。御社の名前で、外の人が連絡します。
                やめた日に、お取引先とのやり取りの記録は社内に残りません。
              </p>
            </div>
            <div className="card">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                インサイドセールス代行（月額固定型）
              </div>
              <p className="text-slate-600 text-sm leading-relaxed">
                続けるあいだ、毎月の費用がかかり続けます。契約が終わると、ノウハウも人材も社内には残りません。
                本プログラムは<strong className="text-slate-800">初期費用が一度きりで、そのあとは御社のスタッフの人件費とシステム利用料</strong>です。
                続けるほど差が開き、お取引先の記録と4つの営業資産は御社に残ります。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 無料診断 ── */}
      <section id="diagnosis" className="py-20 scroll-mt-16">
        <div className="container-inner" data-reveal>
          <IsDiagnosis placement="service" />
        </div>
      </section>

      {/* ── 資料ダウンロード ── */}
      <DocumentSection service="inside-sales" />

      {/* ── 次のステップ（カチカタ・SheetViz連携） ── */}
      <section className="bg-brand-navy py-16">
        <div className="container-inner max-w-3xl text-center" data-reveal>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Next Step</div>
          <h2 className="text-2xl font-black text-white mb-4 leading-tight">
            内製化の先に、<span className="text-brand-orange">カチカタ × SheetViz</span> で<br />さらなる型化・データ活用を
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed mb-8">
            インサイドセールスが軌道に乗ったら、蓄積されたデータをカチカタで分析し
            KFS（勝ちパターン）を抽出。SheetVizで組織全体に展開することで、
            営業力が組織の永続的な「資産」になります。
          </p>
          <div className="flex flex-wrap justify-center gap-3 mb-6">
            <Link href="/services/kachikata" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors text-white text-sm font-bold px-4 py-2.5 rounded-xl">
              カチカタについて詳しく <ArrowRight size={15} />
            </Link>
            <Link href="/services/sheetviz" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors text-white text-sm font-bold px-4 py-2.5 rounded-xl">
              SheetVizについて詳しく <ArrowRight size={15} />
            </Link>
          </div>
          <Link href="/contact" className="btn-primary">
            <ArrowRight size={18} /> まずは無料相談から
          </Link>
        </div>
      </section>
    </>
  );
}
