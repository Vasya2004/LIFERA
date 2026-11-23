import { NextResponse } from 'next/server';

export function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) return new Response('Server configuration error', { status: 503 });
  return NextResponse.json({
    resource: 'https://lifera.app/api/health-diary/mcp',
    authorization_servers: [`${supabaseUrl}/auth/v1`],
    resource_documentation: 'https://lifera.app/health/diary',
  }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
