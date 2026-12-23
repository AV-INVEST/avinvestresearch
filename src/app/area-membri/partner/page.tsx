import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getMyPartnerView } from '@/lib/partner/partner-service';
import PartnerDashboard from './partner-dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Programma Partner',
  description: 'Area Partner: stato affiliazione, codice Partner, commissioni e dati di liquidazione.',
  alternates: { canonical: '/area-membri/partner' },
  robots: { index: false, follow: false },
};

export default async function PartnerAreaPage() {
  const session = await auth().catch(() => null);
  if (!session?.user) {
    redirect('/login?callbackUrl=' + encodeURIComponent('/area-membri/partner'));
  }
  const view = await getMyPartnerView();
  return <PartnerDashboard view={view} />;
}
