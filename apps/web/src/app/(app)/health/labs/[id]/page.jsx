import { LabReportDetail } from '@/components/health/LabResultsViews';

export default async function Page({ params }) {
  const { id } = await params;
  return <LabReportDetail id={id} />;
}
