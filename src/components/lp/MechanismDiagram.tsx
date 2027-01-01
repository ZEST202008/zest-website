import { Ph } from './parts';

/**
 * 「ひと目でわかる仕組み」の概念図。
 *
 * 横長の図は幅1000pxほど要るので、足りない画面では縦に流す別の図にしている。
 * 縮めて1枚で済ませると、スマホで文字が読めなくなるため。
 */

const SALES_JOBS = ['新規開拓', 'いまのお取引先の対応', '見積もり・商談', '受注後のフォロー'];

function SalesBox() {
  return (
    <div className="bg-brand-bg border-t-4 border-neutral-500 rounded-b-2xl px-4 py-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl font-black">営業</span>
        <span className="bg-neutral-500 text-white text-xs font-bold rounded-full px-2.5 py-0.5">商談に集中</span>
      </div>
      <ul className="grid grid-cols-2 xl:grid-cols-1 gap-2">
        {SALES_JOBS.map((job) => (
          <li key={job} className="bg-white border border-neutral-300 rounded-full px-1 py-1 text-xs xl:text-[13px] leading-snug text-center">
            {job}
          </li>
        ))}
      </ul>
    </div>
  );
}

const Result = () => (
  <div className="flex flex-col items-center gap-2">
    <svg width="16" height="26" viewBox="0 0 16 26" aria-hidden="true" className="fill-neutral-700">
      <path d="M6 0 L10 0 L10 14 L16 14 L8 26 L0 14 L6 14 Z" />
    </svg>
    <span className="border-2 border-brand-orange text-brand-orange-dark rounded-full px-7 py-1.5 font-black">商談・受注</span>
  </div>
);

const CONTACT = <>定期的な電話・メール<br />近況のうかがい</>;
const SIGNAL = <><Ph>「ちょうど</Ph><Ph>相談したかった」</Ph><br />入れ替え・更新の時期</>;
const LOOP = <><Ph>記録して、</Ph><Ph>次の時期にまた連絡する</Ph></>;

function Wide() {
  return (
    <div className="hidden xl:flex items-start justify-between gap-4">
      <div className="w-[210px] shrink-0 text-center">
        <div className="w-[210px] h-[210px] rounded-full border-[3px] border-dashed border-stone-400 flex flex-col items-center justify-center gap-1.5">
          <p className="text-[22px] font-black leading-snug">止まった<br />お取引先</p>
          <p className="text-[13px] leading-relaxed text-neutral-600">以前は取引があり、<br />いまは止まっている会社</p>
        </div>
        <p className="mt-3 text-sm font-bold leading-relaxed text-brand-orange-dark">
          御社を嫌いになったのではなく、<br />連絡が途絶えただけ
        </p>
      </div>

      <div className="flex-1 min-w-0 h-[210px] flex flex-col justify-center gap-2.5 text-center">
        <p className="text-[13px] font-bold leading-normal text-brand-orange-dark">{CONTACT}</p>
        <div className="flex items-center" aria-hidden="true">
          <svg width="14" height="16" viewBox="0 0 14 16" className="fill-brand-orange"><path d="M14 0 L0 8 L14 16 Z" /></svg>
          <div className="flex-1 h-[3px] bg-brand-orange" />
        </div>
        <p className="bg-[#FFF3EE] rounded-2xl px-2 py-1 text-xs leading-normal text-neutral-700">{LOOP}</p>
        <div className="flex items-center" aria-hidden="true">
          <div className="flex-1 h-[3px] bg-neutral-700" />
          <svg width="14" height="16" viewBox="0 0 14 16" className="fill-neutral-700"><path d="M0 0 L14 8 L0 16 Z" /></svg>
        </div>
        <p className="text-[13px] font-bold leading-normal">{SIGNAL}</p>
      </div>

      <div className="w-[230px] shrink-0 flex flex-col items-center gap-2">
        <div className="w-full min-h-[210px] bg-brand-orange text-white rounded-2xl p-5 flex flex-col items-center justify-center gap-2 text-center">
          <span className="bg-white text-brand-orange rounded-full px-3 py-0.5 text-[13px] font-black">これから</span>
          <p className="text-2xl font-black leading-tight">専任チーム</p>
          <p className="text-[13px] font-bold leading-normal">（インサイドセールス）</p>
          <p className="text-sm leading-relaxed">お取引先のリストをもとに、<br />決まった型と専用のCRMで、<br />連絡を続ける</p>
        </div>
        <svg width="16" height="34" viewBox="0 0 16 34" aria-hidden="true" className="fill-neutral-700">
          <path d="M8 0 L16 12 L10 12 L10 34 L6 34 L6 12 L0 12 Z" />
        </svg>
        <div className="w-full border border-stone-400 rounded-xl px-3 py-2.5 text-center">
          <p className="text-[15px] font-black leading-normal">お取引先のリスト</p>
          <p className="text-xs leading-normal text-neutral-600">過去の取引の記録から洗い出す</p>
        </div>
      </div>

      <div className="w-[130px] shrink-0 h-[210px] flex flex-col justify-center gap-2 text-center">
        <p className="text-[13px] font-black leading-normal">温まった商談だけを、<br /><span className="text-brand-orange-dark">営業へ渡す</span></p>
        <svg height="64" viewBox="0 0 120 64" preserveAspectRatio="none" aria-hidden="true" className="w-full fill-brand-orange">
          <path d="M0 0 L92 24 L92 14 L120 32 L92 50 L92 40 L0 64 Z" />
        </svg>
      </div>

      <div className="w-[210px] shrink-0 space-y-2">
        <SalesBox />
        <Result />
      </div>
    </div>
  );
}

function Tall() {
  return (
    <div className="xl:hidden max-w-md mx-auto w-full flex flex-col gap-3.5">
      <span className="self-center bg-brand-orange text-white rounded-full px-3.5 py-0.5 text-[13px] font-black">これから</span>

      <div className="border-[3px] border-dashed border-stone-400 rounded-2xl p-4 text-center">
        <p className="text-xl font-black leading-normal">止まったお取引先</p>
        <p className="text-[13px] leading-relaxed text-neutral-600">以前は取引があり、いまは止まっている会社</p>
        <p className="mt-1.5 text-sm font-bold leading-relaxed text-brand-orange-dark">
          御社を嫌いになったのではなく、<br />連絡が途絶えただけ
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex items-center gap-2">
          <svg width="16" height="56" viewBox="0 0 16 56" aria-hidden="true" className="shrink-0 fill-brand-orange">
            <path d="M8 0 L16 12 L10 12 L10 56 L6 56 L6 12 L0 12 Z" />
          </svg>
          <p className="text-xs font-bold leading-normal text-brand-orange-dark">{CONTACT}</p>
        </div>
        <div className="flex items-center gap-2">
          <svg width="16" height="56" viewBox="0 0 16 56" aria-hidden="true" className="shrink-0 fill-neutral-700">
            <path d="M6 0 L10 0 L10 44 L16 44 L8 56 L0 44 L6 44 Z" />
          </svg>
          <p className="text-xs font-bold leading-normal">{SIGNAL}</p>
        </div>
      </div>
      <p className="self-center bg-[#FFF3EE] rounded-full px-3.5 py-1 text-[13px] leading-normal text-neutral-700">{LOOP}</p>

      <div className="bg-brand-orange text-white rounded-2xl px-4 py-5 text-center space-y-2">
        <p className="text-[22px] font-black leading-tight">専任チーム</p>
        <p className="text-[13px] font-bold leading-normal">（インサイドセールス）</p>
        <p className="text-sm leading-relaxed">お取引先のリストをもとに、決まった型と専用のCRMで、連絡を続ける</p>
        <div className="bg-white text-neutral-900 rounded-xl px-3 py-2">
          <p className="text-sm font-black leading-normal">もとにするのは：お取引先のリスト</p>
          <p className="text-xs leading-normal text-neutral-600">過去の取引の記録から洗い出す</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <p className="text-[15px] font-black leading-normal">温まった商談だけを、<span className="text-brand-orange-dark">営業へ渡す</span></p>
        <svg width="140" height="56" viewBox="0 0 140 56" aria-hidden="true" className="fill-brand-orange">
          <path d="M0 0 L140 0 L82 34 L94 34 L70 56 L46 34 L58 34 Z" />
        </svg>
      </div>

      <SalesBox />
      <Result />
    </div>
  );
}

export default function MechanismDiagram() {
  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-4 md:p-7 space-y-5">
      <p className="text-[15px] font-bold tracking-widest text-brand-orange">ひと目でわかる仕組み</p>
      <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-3.5 bg-neutral-100 rounded-xl px-4 py-3">
        <span className="self-start md:self-auto shrink-0 bg-neutral-500 text-white rounded-full px-3.5 py-0.5 text-sm font-black">これまで</span>
        <p className="text-[15px] leading-relaxed text-neutral-700">
          営業が新規開拓から受注後の対応まで、すべてを担っています。
          <strong className="text-neutral-900">止まったお取引先の掘り起こしは、掛け声で終わり、続きません。</strong>
        </p>
      </div>
      <Wide />
      <Tall />
      <p className="bg-[#FFF3EE] rounded-2xl px-5 py-4 font-bold leading-relaxed md:text-center">
        営業がすべてを担ったままでは、止まったお取引先は掘り続けられません。<br className="hidden md:inline" />
        専任チームがお取引先のリストをもとに連絡を続け、温まった商談だけを営業へ渡します。
      </p>
    </div>
  );
}
