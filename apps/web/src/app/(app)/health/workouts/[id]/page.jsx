import WorkoutDetailView from '@/components/health/WorkoutDetailView';

export default async function Page({ params }) {
  const { id } = await params;
  return <WorkoutDetailView id={id} />;
}
