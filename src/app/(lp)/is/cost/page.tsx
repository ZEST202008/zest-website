import type { Metadata } from 'next';
import InsideSalesLp from '@/components/lp/InsideSalesLp';

export const metadata: Metadata = {
  title: '掘り起こしを営業に足すと、できる人から疲弊していく',
  description: '止まったお取引先の掘り起こしは、営業に足さず、専任チームに。御社に合うかどうかは、3分の無料診断で分かります。',
};

/** 費用版の広告の着地先 */
export default function CostLpPage() {
  return <InsideSalesLp variant="cost" />;
}
