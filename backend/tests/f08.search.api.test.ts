import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp, finishApp } from '../src/app.ts';
import { hashPassword } from '../src/modules/auth/credentials.ts';
import { MemoryAuthStore } from './helpers/memory-auth-store.ts';
import { mountCatalogRoutes } from '../src/modules/catalog/catalog.routes.ts';
import type { CatalogStore } from '../src/modules/catalog/catalog.store.ts';

const rows = [
  { id: '1', assetCode: 'Cam-Alpha', modelName: 'Tripod', category: 'A', serviceability: 'SERVICEABLE' as const, available: true },
  { id: '2', assetCode: 'Unit-Beta', modelName: 'DiGiTal Camera', category: 'B', serviceability: 'MAINTENANCE' as const, available: false },
  { id: '3', assetCode: 'Unit-Gamma', modelName: 'Monitor', category: 'C', serviceability: 'SERVICEABLE' as const, available: true }
];
const authStore = new MemoryAuthStore();
const catalog: CatalogStore = {
  list: async (q?: string) => q ? rows.filter(row => [row.assetCode, row.modelName].some(value => value.toLowerCase().includes(q.toLowerCase()))) : rows,
  detail: async id => rows.find(row => row.id === id) ?? null
};
const auth = createApp({ store: authStore, origin: 'http://localhost:5173', csrfSecret: 'f08-test-secret-at-least-32-characters', secureCookies: false });
mountCatalogRoutes(auth, catalog);
const app = finishApp(auth.app);
const agent = request.agent(app);
beforeAll(async () => {
  authStore.users.set('f08', { id: 'f08', normalizedEmail: 'f08@example.test', displayName: 'F08', role: 'BORROWER', isActive: true, passwordHash: await hashPassword('test-password-123') });
  expect((await agent.post('/api/v1/auth/login').set('Origin', 'http://localhost:5173').send({ email: 'f08@example.test', password: 'test-password-123' })).status).toBe(200);
});

describe('F08-02 query validation', () => {
  it.each(['available=TRUE', 'available=FALSE', 'available=yes', 'available=', 'category=' + 'x'.repeat(81), 'category=A&category=B', 'available=true&available=false', 'q=a&q=b', 'unknown=x', 'category=%ZZ', 'q=%E0%A4%A', 'q=cam%ZZ', 'q=cam?%ZZ', 'q=cam?%E0%A4%A'])('rejects %s safely', async query => {
    const response = await agent.get(`/api/v1/assets?${query}`);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_INPUT');
  });
  it.each([
    ['q=cam%3F', 'cam?'],
    ['q=cam%25', 'cam%'],
    ['q=cam%3F%25ZZ', 'cam?%ZZ']
  ])('TEST-F08-05 accepts valid encoded punctuation %s without decoding twice', async (query, expected) => {
    const list = vi.spyOn(catalog, 'list');
    try {
      const response = await agent.get(`/api/v1/assets?${query}`);
      expect(response.status).toBe(200);
      expect(response.body.data.items).toEqual([]);
      expect(list).toHaveBeenLastCalledWith(expected, undefined, undefined);
    } finally { list.mockRestore(); }
  });
  it('keeps anonymous callers out of filtered results', async () => {
    expect((await request(app).get('/api/v1/assets?category=A&available=true')).status).toBe(401);
  });
});
describe('F08-01 catalog search', () => {
  it.each([['  aLpH  ', ['1']], ['gItAl', ['2']], ['missing', []]])('matches %s', async (q, ids) => {
    const response = await agent.get('/api/v1/assets').query({ q });
    expect(response.status).toBe(200);
    expect(response.body.data.items.map((row: {id: string}) => row.id)).toEqual(ids);
  });
  it('preserves the no-query response and treats whitespace as absent', async () => {
    const original = await agent.get('/api/v1/assets');
    const blank = await agent.get('/api/v1/assets').query({ q: '   ' });
    expect(original.status).toBe(200);
    expect(original.body.data.items).toEqual(rows);
    expect(blank.body).toEqual(original.body);
  });
  it('rejects overlong and repeated q while keeping authentication', async () => {
    expect((await agent.get('/api/v1/assets').query({ q: 'x'.repeat(121) })).body.error.code).toBe('INVALID_INPUT');
    expect((await agent.get('/api/v1/assets?q=a&q=b')).status).toBe(400);
    expect((await request(app).get('/api/v1/assets?q=cam')).status).toBe(401);
  });
});
