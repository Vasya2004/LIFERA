import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: true, enabled: false, insert: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { getUser: async () => mocks.user ? { data: { user: { id: 'user-1' } }, error: null } : { data: { user: null }, error: new Error('invalid') } },
    from: (table: string) => table === 'health_diary_ai_access' ? { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { enabled: mocks.enabled }, error: null }) }) }) }) } : { insert: mocks.insert },
  }),
}));
import { POST } from './route';
function token(claims: object) { return `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`; }
function request(bearer?: string, body: object = { jsonrpc: '2.0', id: 1, method: 'tools/list' }) {
  return new Request('https://lifera.app/api/health-diary/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) }, body: JSON.stringify(body) });
}
describe('health diary MCP', () => {
  beforeEach(() => { mocks.user = true; mocks.enabled = false; mocks.insert.mockReset(); process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test'; });
  it('challenges unauthenticated requests with OAuth discovery', async () => {
    const response = await POST(request());
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toContain('oauth-protected-resource');
  });
  it('rejects normal sessions and invalid tokens', async () => {
    expect((await POST(request(token({ sub: 'user-1' })))).status).toBe(403);
    mocks.user = false;
    expect((await POST(request(token({ client_id: 'client' })))).status).toBe(401);
  });
  it('refuses writes while consent is disabled', async () => {
    const response = await POST(request(token({ client_id: 'client' }), { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'add_health_diary_entry', arguments: { occurred_on: '2026-11-23', title: 'Рука', body: 'Боль в руке' } } }));
    expect(await response.text()).toContain('Доступ ИИ к дневнику закрыт');
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('adds the supplied observation when enabled', async () => {
    mocks.enabled = true;
    mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: { id: 'entry-1', occurred_on: '2026-11-23', title: 'Рука', body: 'Боль в руке' }, error: null }) }) });
    const response = await POST(request(token({ client_id: 'client' }), { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'add_health_diary_entry', arguments: { occurred_on: '2026-11-23', title: 'Рука', body: 'Боль в руке' } } }));
    expect(await response.text()).toContain('entry-1');
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: 'user-1', occurred_on: '2026-11-23', title: 'Рука', body: 'Боль в руке', source: 'ai' });
  });
});
