import type { Metadata } from 'next';
import InsideSalesLp from '@/components/lp/InsideSalesLp';

export const metadata: Metadata = {
  title: '売上を伸ばす近道は、眠っているお取引先です',
  description: '止まったお取引先に声をかけ続ける専任チームを、御社の中につくります。御社に合うかどうかは、3分の無料診断で分かります。',
};

/** 売上版の広告と、リターゲティング広告（#compare）の着地先 */
export default function SalesLpPage() {
  return <InsideSalesLp variant="sales" />;
}
