'use client';

import { useParams } from 'next/navigation';
import MetricDetailView from '@/components/health/MetricDetailView';

export default function HealthMetricDetailPage() {
  const params = useParams();
  const metric = typeof params.metric === 'string' ? params.metric : '';
  return <MetricDetailView metricKey={metric} />;
}
