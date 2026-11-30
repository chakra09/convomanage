// API tests that run without a database: routing, validation, auth and RBAC checks
// all happen before any query is made.
process.env.NODE_ENV = 'test';
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../app');

mongoose.set('bufferCommands', false); // fail fast instead of waiting for a DB
const app = createApp();

describe('public endpoints', () => {
  test('health check', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
  test('unknown route gives 404 JSON', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
  });
  test('security headers are set (NFR-08)', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('validation (NFR-07)', () => {
  test('sign up rejects a bad email', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'not-an-email', password: 'Password123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/valid email/);
  });
  test('sign up rejects a weak password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ name: 'Test User', email: 'a@b.com', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/at least 8/);
  });
  test('invalid ids are rejected', async () => {
    const res = await request(app).get('/api/v1/conferences/123');
    expect(res.status).toBe(400);
  });
});

describe('authentication and roles (FR-06)', () => {
  test('protected route needs a token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
  test('a forged token is rejected', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
  test('refresh without cookie is rejected', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.status).toBe(401);
  });
});

describe('login rate limit (NFR-07)', () => {
  test('sixth attempt within a minute is blocked', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({ email: 'bad', password: '' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 400)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});

afterAll(() => mongoose.disconnect());
