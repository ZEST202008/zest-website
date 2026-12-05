import type { Metadata } from 'next';
import IsDiagnosis from '@/components/lead/IsDiagnosis';

export const metadata: Metadata = {
  title: '無料診断｜インサイドセールス内製化支援',
  description: '全11問・約3分。休眠のお取引先の掘り起こしが、御社でうまくいくかを診断します。',
};

export default function DiagnosisPage() {
  return <IsDiagnosis showBackLink />;
}
