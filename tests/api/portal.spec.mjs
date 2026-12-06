import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { lastValidDay, todayInIndia } from '../../apps/api/validity.js';

async function signIn(request, mobile, password) {
  const response = await request.post('/login', { data: { mobile, password } });
  expect(response.status()).toBe(200);
  return (await response.json()).token;
}

function authenticated(request, token) {
  const headers = { Authorization: 'Bearer ' + token };
  return {
    get: path => request.get(path, { headers }),
    post: (path, data) => request.post(path, { headers, data }),
    patch: (path, data) => request.patch(path, { headers, data }),
  };
}

async function create(client, path, data) {
  const result = await client.post(path, data);
  expect(result.status(), await result.text()).toBe(201);
  return result.json();
}

test('protects resources and issues a 30-day token', async ({ request }) => {
  for (const endpoint of ['/me', '/users', '/services', '/plans', '/cards']) {
    expect((await request.get(endpoint)).status()).toBe(401);
  }
  expect((await request.post('/login', {
    data: { mobile: '9971074104', password: 'incorrect-password' },
  })).status()).toBe(401);
  const token = await signIn(request, '9971074104', process.env.AVINASH_PASSWORD);
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  expect(claims.exp - claims.iat).toBe(30 * 24 * 60 * 60);
  const profile = await authenticated(request, token).get('/me');
  expect(await profile.json()).toMatchObject({ name: 'Avinash Ranga', role: 'SUPER_ADMIN' });
});

test('restricts account updates and invalidates sessions after a password reset', async ({ request }) => {
  const superAdmin = authenticated(request, await signIn(request, '9971074104', process.env.AVINASH_PASSWORD));
  const admin = authenticated(request, await signIn(request, '8171986345', process.env.RAHUL_PASSWORD));
  expect((await admin.get('/users')).status()).toBe(403);
  const users = await (await superAdmin.get('/users')).json();
  expect(users).toHaveLength(3);
  const rahul = users.find(user => user.mobile === '8171986345');
  const endpoint = '/users/' + rahul.id;
  expect((await admin.patch(endpoint, { name: 'Denied' })).status()).toBe(403);
  expect((await superAdmin.patch(endpoint, { mobile: '1234567890' })).status()).toBe(400);
  const password = randomUUID();
  const update = await superAdmin.patch(endpoint, { name: 'Updated Admin', password });
  expect(update.status()).toBe(200);
  expect(await update.json()).toMatchObject({ name: 'Updated Admin', mobile: rahul.mobile });
  expect((await admin.get('/me')).status()).toBe(401);
  await signIn(request, rahul.mobile, password);
});

test('enforces catalog and plan constraints, calculates validity, and prevents duplicate mobiles', async ({ request }) => {
  const client = authenticated(request, await signIn(request, '9971074104', process.env.AVINASH_PASSWORD));
  const wash = await create(client, '/services', { name: 'API test wash' });
  const coating = await create(client, '/services', { name: 'API test coating' });
  expect((await client.post('/services', { name: 'api TEST wash' })).status()).toBe(409);
  const planFields = { name: 'API annual plan', price: '4250.50', durationMonths: 12 };
  const services = [{ serviceId: wash.id, quantity: 15 }, { serviceId: coating.id, quantity: 1 }];
  expect((await client.post('/plans', { ...planFields, services: [{ ...services[0], quantity: 0 }] })).status()).toBe(400);
  expect((await client.post('/plans', { ...planFields, services: [services[0], services[0]] })).status()).toBe(400);
  expect((await client.post('/plans', { ...planFields, services: [{ serviceId: randomUUID(), quantity: 1 }] })).status()).toBe(400);
  const plan = await create(client, '/plans', { ...planFields, services });
  expect(plan.pricePaise).toBe(425050);
  expect(plan.serviceEntries.map(({ serviceId, quantity }) => ({ serviceId, quantity }))).toEqual(services);
  const serviceEndpoint = '/services/' + wash.id;
  expect((await request.patch(serviceEndpoint, { data: { name: 'Unauthorized rename' } })).status()).toBe(401);
  expect((await client.patch(serviceEndpoint, { name: 'API TEST COATING' })).status()).toBe(409);
  const renamedService = await client.patch(serviceEndpoint, { name: '  API premium wash  ' });
  expect(renamedService.status()).toBe(200);
  expect(await renamedService.json()).toMatchObject({ id: wash.id, name: 'API premium wash' });
  const plans = await (await client.get('/plans')).json();
  expect(plans.find(item => item.id === plan.id).serviceEntries[0]).toMatchObject({
    serviceId: wash.id, quantity: 15, service: { name: 'API premium wash' },
  });

  const fields = { customerName: 'API lifecycle customer', customerMobile: '8100000001', planId: plan.id };
  expect((await client.post('/cards', { ...fields, customerMobile: '123456789' })).status()).toBe(400);
  expect((await client.post('/cards', { ...fields, endsOn: '2030-01-01' })).status()).toBe(400);
  const results = await Promise.all([client.post('/cards', fields), client.post('/cards', fields)]);
  expect(results.map(response => response.status()).sort()).toEqual([201, 409]);
  const card = await results.find(response => response.status() === 201).json();
  const start = new Date(card.startsOn);
  expect(Math.abs(start - todayInIndia())).toBeLessThanOrEqual(86400000);
  expect(card.endsOn).toBe(lastValidDay(start, 12).toISOString());
  const updatedPlan = await client.patch('/plans/' + plan.id, {
    ...planFields, durationMonths: 6, services: [{ serviceId: wash.id, quantity: 7 }],
  });
  expect(updatedPlan.status()).toBe(200);
  expect((await updatedPlan.json()).serviceEntries).toHaveLength(1);
  const { items } = await (await client.get('/cards?q=8100000001')).json();
  expect(items[0].endsOn).toBe(card.endsOn);
  const cancelled = await client.post('/cards/' + card.id + '/cancel');
  expect(cancelled.status()).toBe(200);
  expect((await cancelled.json()).cancelledAt).toBeTruthy();
  expect((await client.post('/cards', fields)).status()).toBe(409);
});

test('stores fixed services and choose-one alternatives separately', async ({ request }) => {
  const client = authenticated(request, await signIn(request, '9971074104', process.env.AVINASH_PASSWORD));
  const catalog = await Promise.all(['Wash', 'Coating', 'Polish', 'Interior'].map(name =>
    create(client, '/services', { name: 'API choice plan ' + name })
  ));
  const planFields = { name: 'API plans with choices', price: '9000', durationMonths: 12 };
  const fixed = { serviceId: catalog[0].id, quantity: 15, kind: 'FIXED' };
  const options = catalog.slice(1).map((service, index) => ({ serviceId: service.id, quantity: index + 1, kind: 'CHOICE' }));
  expect((await client.post('/plans', { ...planFields, services: [fixed, options[0]] })).status()).toBe(400);
  expect((await client.post('/plans', {
    ...planFields, services: [fixed, { ...options[0], quantity: 0 }, options[1]],
  })).status()).toBe(400);
  const plan = await create(client, '/plans', { ...planFields, services: [fixed, ...options] });
  const entries = plan.serviceEntries.map(({ serviceId, quantity, kind }) => ({ serviceId, quantity, kind }));
  expect(entries).toEqual([fixed, ...options]);
  expect((await client.patch('/plans/' + plan.id, { ...planFields, services: [fixed, options[0]] })).status()).toBe(400);
  const plans = await (await client.get('/plans')).json();
  expect(plans.find(item => item.id === plan.id).serviceEntries).toHaveLength(4);
});

test('tracks usage with read-only allowances and shares only a signed card view', async ({ request }) => {
  const client = authenticated(request, await signIn(request, '9971074104', process.env.AVINASH_PASSWORD));
  const catalog = await Promise.all(['Wash', 'Ceramic', 'Polish'].map(name => create(client, '/services', { name: 'API digital card ' + name })));
  const planFields = { name: 'API digital card plan', price: '5000', durationMonths: 12 };
  const services = catalog.map((service, index) => ({
    serviceId: service.id, quantity: [15, 2, 1][index], kind: index ? 'CHOICE' : 'FIXED',
  }));
  const plan = await create(client, '/plans', { ...planFields, services });
  const customer = { customerName: 'API digital customer', customerMobile: '8100000002', planId: plan.id };
  const card = await create(client, '/cards', customer);
  const path = '/cards/' + card.id;
  expect((await request.get(path)).status()).toBe(401);
  expect(card.serviceSnapshot).toHaveLength(3);
  const entries = services.map(({ serviceId }, index) => ({
    serviceId, used: [4, 1, 0][index],
  }));
  const usage = { version: card.usageVersion, choiceServiceId: catalog[1].id, entries };
  for (const index of [0, 1]) {
    const override = entries.map((entry, position) => position === index ? { ...entry, quantity: 20 } : entry);
    expect((await client.patch(path + '/services', { ...usage, entries: override })).status()).toBe(400);
  }
  expect((await client.patch(path + '/services', { ...usage, choiceServiceId: catalog[2].id })).status()).toBe(400);
  const saved = await client.patch(path + '/services', usage);
  expect(saved.status()).toBe(200);
  const current = await saved.json();
  expect(current.serviceSnapshot[0]).toMatchObject({ quantity: 15, used: 4 });
  expect(current.serviceSnapshot[1]).toMatchObject({ quantity: 2, used: 1 });
  expect((await client.patch(path + '/services', usage)).status()).toBe(409);
  expect((await client.patch(path + '/services', { ...usage, version: current.usageVersion, choiceServiceId: catalog[2].id })).status()).toBe(409);
  const planResponse = await client.patch('/plans/' + plan.id, {
    ...planFields, services: [{ ...services[0], quantity: 12 }],
  });
  expect(planResponse.status()).toBe(200);
  expect((await (await client.get(path)).json()).serviceSnapshot[0]).toMatchObject({ quantity: 15, used: 4 });
  expect((await request.post(path + '/share', { data: { template: 'circles' } })).status()).toBe(401);
  const share = await client.post(path + '/share', { template: 'circles' });
  const { token } = await share.json();
  const shared = await request.get('/shared-cards/' + token);
  expect(shared.status()).toBe(200);
  const preview = await shared.json();
  expect(preview.template).toBe('circles');
  expect(preview.card).toMatchObject({ customerMobile: customer.customerMobile });
  expect(preview.card).not.toHaveProperty('usageVersion');
  expect((await request.get('/shared-cards/invalid-link')).status()).toBe(404);
  expect((await client.patch(path, { ...customer, customerMobile: '8100000003' })).status()).toBe(200);
  expect((await request.get('/shared-cards/' + token)).status()).toBe(404);
});

test('searches by name and mobile and returns consistent page totals', async ({ request }) => {
  const client = authenticated(request, await signIn(request, '9971074104', process.env.AVINASH_PASSWORD));
  const service = await create(client, '/services', { name: 'API paging wash' });
  const plan = await create(client, '/plans', {
    name: 'API paging plan', price: '750', durationMonths: 3,
    services: [{ serviceId: service.id, quantity: 4 }],
  });
  for (let index = 0; index < 11; index++) {
    await create(client, '/cards', {
      customerName: 'API Pagination Sample ' + index,
      customerMobile: '81100000' + String(index).padStart(2, '0'),
      planId: plan.id,
    });
  }
  const first = await (await client.get('/cards?q=pAGINATION')).json();
  expect(first).toMatchObject({ page: 1, pageSize: 10, total: 11, pageCount: 2 });
  expect(first.items).toHaveLength(10);
  const second = await (await client.get('/cards?q=811&page=2')).json();
  expect(second).toMatchObject({ page: 2, total: 11 });
  expect(second.items).toHaveLength(1);
  expect(first.items.some(card => card.id === second.items[0].id)).toBe(false);
  expect((await client.get('/cards?pageSize=51')).status()).toBe(400);
});

test('handles shorter months and leap years in validity calculations', () => {
  expect(lastValidDay(new Date('2023-11-30'), 3).toISOString()).toBe('2024-02-28T00:00:00.000Z');
  expect(lastValidDay(new Date('2024-02-29'), 12).toISOString()).toBe('2025-02-27T00:00:00.000Z');
});
