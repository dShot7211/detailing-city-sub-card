import { createHmac } from 'node:crypto';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z, ZodError } from 'zod';
import { prisma } from './db.js';
import { lastValidDay, todayInIndia } from './validity.js';
import { hashPassword, verifyPassword } from './password.js';

const secret = process.env.JWT_SECRET;
if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Set JWT_SECRET to at least 32 bytes.');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '64kb' }));

const profile = { id: true, name: true, mobile: true, role: true, createdAt: true, updatedAt: true };
const mobile = z.string().regex(/^\d{10}$/, 'Enter a 10-digit mobile number.');
const password = z.string().min(12).max(128);
const name = z.string().trim().min(1).max(100);
const id = z.uuid();
const issuer = 'detailing-city-api';
const audience = 'detailing-city-portal';
const cardAudience = 'detailing-city-shared-card';
const cardTemplate = z.enum(['progress', 'circles']);
const sharedCardFields = {
  customerName: true, customerMobile: true, plan: true, startsOn: true, endsOn: true,
  cancelledAt: true, serviceSnapshot: true, choiceServiceId: true,
};

function contactSignature(mobileNumber) {
  return createHmac('sha256', secret).update('card-contact:' + mobileNumber).digest('base64url');
}

app.post('/login', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' },
}), async (req, res) => {
  const input = z.strictObject({ mobile, password: z.string().min(1).max(128) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { mobile: input.mobile } });
  const valid = await verifyPassword(input.password, user?.passwordHash);
  if (!user || !valid) return res.status(401).json({ message: 'Mobile number or password is incorrect.' });
  const token = jwt.sign({ version: user.passwordVersion }, secret, {
    algorithm: 'HS256', subject: user.id, issuer, audience, expiresIn: '30d',
  });
  res.json({ token });
});

app.get('/shared-cards/:token', async (req, res) => {
  let claims;
  try {
    claims = jwt.verify(req.params.token, secret, { algorithms: ['HS256'], issuer, audience: cardAudience });
  } catch {
    return res.status(404).json({ message: 'This card link is unavailable.' });
  }
  const card = await prisma.card.findUnique({ where: { id: claims.sub }, select: sharedCardFields });
  if (!card || claims.contact !== contactSignature(card.customerMobile)) {
    return res.status(404).json({ message: 'This card link is unavailable.' });
  }
  res.json({ card, template: claims.template });
});

app.use(async (req, res, next) => {
  const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
  let claims;
  try {
    if (match) claims = jwt.verify(match[1], secret, { algorithms: ['HS256'], issuer, audience });
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Sign in again.' });
  }
  if (typeof claims?.sub !== 'string') return res.status(401).json({ message: 'Sign in to continue.' });
  const user = await prisma.user.findUnique({
    where: { id: claims.sub }, select: { ...profile, passwordVersion: true },
  });
  if (!user || user.passwordVersion !== claims.version) {
    return res.status(401).json({ message: 'Your session has expired. Sign in again.' });
  }
  const { passwordVersion, ...details } = user;
  req.user = details;
  next();
});

app.get('/me', (req, res) => res.json(req.user));

app.use('/users', (req, res, next) => {
  if (req.user.role !== 'SUPER_ADMIN') return res.status(403).json({ message: 'Super admin access required.' });
  next();
});
app.get('/users', async (req, res) => {
  res.json(await prisma.user.findMany({ where: { role: 'ADMIN' }, select: profile, orderBy: { name: 'asc' } }));
});
app.patch('/users/:id', async (req, res) => {
  const input = z.strictObject({ name: name.optional(), password: password.optional() })
    .refine(value => value.name !== undefined || value.password !== undefined, 'Enter a name or password.')
    .parse(req.body);
  const userId = id.parse(req.params.id);
  const data = { name: input.name };
  if (input.password !== undefined) {
    data.passwordHash = await hashPassword(input.password);
    data.passwordVersion = { increment: 1 };
  }
  res.json(await prisma.user.update({ where: { id: userId, role: 'ADMIN' }, data, select: profile }));
});

const serviceInput = z.strictObject({ name });
const planFields = {
  name,
  durationMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]),
  price: z.string().trim().regex(/^\d{1,7}(?:\.\d{1,2})?$/, 'Enter a price with up to two decimal places.'),
};
const planServices = z.array(z.strictObject({
  serviceId: id,
  quantity: z.number().int().min(1).max(999),
  kind: z.enum(['FIXED', 'CHOICE']).default('FIXED'),
})).min(1).max(30).refine(
  entries => new Set(entries.map(entry => entry.serviceId)).size === entries.length,
  'Each service can only appear once.'
).refine(
  entries => entries.filter(entry => entry.kind === 'CHOICE').length !== 1,
  'Add at least two options for a choose-one service.'
);
const createPlan = z.strictObject({ ...planFields, services: planServices });
const updatePlan = z.strictObject({ ...planFields, services: planServices.optional() });
const planInclude = {
  serviceEntries: { include: { service: { select: { name: true } } }, orderBy: { position: 'asc' } },
};

function planData({ price, services, ...fields }) {
  const [rupees, decimals = ''] = price.split('.');
  const data = { ...fields, pricePaise: Number(rupees) * 100 + Number(decimals.padEnd(2, '0')) };
  const entries = services?.map((entry, position) => ({ ...entry, position }));
  return { data, entries };
}

app.get('/services', async (req, res) => {
  res.json(await prisma.service.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] }));
});
app.post('/services', async (req, res) => {
  const data = serviceInput.parse(req.body);
  res.status(201).json(await prisma.service.create({ data }));
});
app.patch('/services/:id', async (req, res) => {
  const data = serviceInput.parse(req.body);
  res.json(await prisma.service.update({ where: { id: id.parse(req.params.id) }, data }));
});

app.get('/plans', async (req, res) => {
  res.json(await prisma.plan.findMany({ include: planInclude, orderBy: [{ name: 'asc' }, { id: 'asc' }] }));
});
app.post('/plans', async (req, res) => {
  const { data, entries } = planData(createPlan.parse(req.body));
  res.status(201).json(await prisma.plan.create({
    data: { ...data, serviceEntries: { createMany: { data: entries } } },
    include: planInclude,
  }));
});
app.patch('/plans/:id', async (req, res) => {
  const { data, entries } = planData(updatePlan.parse(req.body));
  const planId = id.parse(req.params.id);
  const plan = await prisma.$transaction(async db => {
    // Updating the parent first serializes edits to the same plan.
    const current = await db.plan.update({
      where: { id: planId },
      data: entries ? { ...data, benefits: [] } : data,
      include: planInclude,
    });
    if (!entries) return current;
    await db.planService.deleteMany({ where: { planId } });
    await db.planService.createMany({ data: entries.map(entry => ({ ...entry, planId })) });
    return db.plan.findUniqueOrThrow({ where: { id: planId }, include: planInclude });
  });
  res.json(plan);
});

const cardFields = { customerName: name, customerMobile: mobile };
const newCard = z.strictObject({ ...cardFields, planId: id });
const updateCard = z.strictObject({ ...cardFields, planId: id.optional() });

async function planAssignment(db, planId, startsOn) {
  const plan = await db.plan.findUniqueOrThrow({ where: { id: planId }, include: planInclude });
  const serviceSnapshot = plan.serviceEntries.map(({ serviceId, service, kind, quantity }) => ({
    serviceId, name: service.name, kind, quantity, used: 0,
  }));
  return { planId, plan: plan.name, startsOn, endsOn: lastValidDay(startsOn, plan.durationMonths), serviceSnapshot };
}

const cardListQuery = z.strictObject({
  q: z.string().trim().max(100).default(''),
  page: z.coerce.number().int().min(1).max(2147483647).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

app.get('/cards', async (req, res) => {
  const { q, page, pageSize } = cardListQuery.parse(req.query);
  const search = q.replace(/[\\%_]/g, '\\$&');
  const where = q ? /^\d+$/.test(q)
    ? { customerMobile: { startsWith: search } }
    : { customerName: { contains: search, mode: 'insensitive' } }
    : {};
  const result = await prisma.$transaction(async db => {
    const total = await db.card.count({ where });
    const pageCount = Math.ceil(total / pageSize);
    const currentPage = Math.min(page, Math.max(1, pageCount));
    const items = await db.card.findMany({
      where,
      omit: { serviceSnapshot: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    });
    return { items, page: currentPage, pageSize, total, pageCount };
  }, { isolationLevel: 'RepeatableRead' });
  res.json(result);
});
app.get('/cards/:id', async (req, res) => {
  res.json(await prisma.card.findUniqueOrThrow({ where: { id: id.parse(req.params.id) } }));
});

const usageInput = z.strictObject({
  version: z.number().int().min(0),
  choiceServiceId: id.nullable(),
  entries: z.array(z.strictObject({
    serviceId: id,
    used: z.number().int().min(0).max(999),
  })).max(30),
});

app.patch('/cards/:id/services', async (req, res) => {
  const cardId = id.parse(req.params.id);
  const { version, choiceServiceId, entries } = usageInput.parse(req.body);
  const card = await prisma.card.findUniqueOrThrow({ where: { id: cardId, cancelledAt: null } });
  const byId = new Map(entries.map(({ serviceId, used }) => [serviceId, used]));
  const original = card.serviceSnapshot;
  const conflict = 'This card changed. Reopen it before saving again.';
  if (version !== card.usageVersion) return res.status(409).json({ message: conflict });
  if (entries.length !== original.length || original.some(entry => !byId.has(entry.serviceId))) {
    return res.status(400).json({ message: 'Update the services included on this card.' });
  }
  if (choiceServiceId && !original.some(entry => entry.kind === 'CHOICE' && entry.serviceId === choiceServiceId)) {
    return res.status(400).json({ message: 'Select one of the available choice services.' });
  }
  if (choiceServiceId !== card.choiceServiceId &&
    original.some(entry => entry.serviceId === card.choiceServiceId && entry.used > 0)) {
    return res.status(409).json({ message: 'Set the previously selected option’s usage to zero and save before changing the selection.' });
  }
  const serviceSnapshot = original.map(entry => ({ ...entry, used: byId.get(entry.serviceId) }));
  if (serviceSnapshot.some(entry => entry.used > entry.quantity ||
    (entry.kind === 'CHOICE' && entry.used > 0 && entry.serviceId !== choiceServiceId))) {
    return res.status(400).json({ message: 'Usage must fit the quantity and can only be recorded for the selected option.' });
  }
  const [updated] = await prisma.card.updateManyAndReturn({
    where: { id: cardId, cancelledAt: null, usageVersion: version },
    data: { serviceSnapshot, choiceServiceId, usageVersion: { increment: 1 } },
  });
  if (!updated) return res.status(409).json({ message: conflict });
  res.json(updated);
});

app.post('/cards/:id/share', async (req, res) => {
  const { template } = z.strictObject({ template: cardTemplate }).parse(req.body);
  const card = await prisma.card.findUniqueOrThrow({ where: { id: id.parse(req.params.id) } });
  const token = jwt.sign({ template, contact: contactSignature(card.customerMobile) }, secret, {
    algorithm: 'HS256', subject: card.id, issuer, audience: cardAudience, expiresIn: '365d',
  });
  res.json({ token });
});

app.post('/cards', async (req, res) => {
  const { planId, ...fields } = newCard.parse(req.body);
  const assignment = await planAssignment(prisma, planId, todayInIndia());
  res.status(201).json(await prisma.card.create({ data: { ...fields, ...assignment } }));
});
app.patch('/cards/:id', async (req, res) => {
  const { planId, ...fields } = updateCard.parse(req.body);
  const cardId = id.parse(req.params.id);
  const updated = await prisma.$transaction(async db => {
    const card = await db.card.findUniqueOrThrow({ where: { id: cardId, cancelledAt: null } });
    const mobileChanged = card.customerMobile !== fields.customerMobile;
    const planChanged = planId && planId !== card.planId;
    if (planChanged && card.serviceSnapshot.some(entry => entry.used > 0)) {
      throw Object.assign(new Error('The plan cannot be changed after a service has been used.'), { status: 409 });
    }
    const assignment = planChanged ? {
      ...await planAssignment(db, planId, card.startsOn), choiceServiceId: null, usageVersion: { increment: 1 },
    } : {};
    return db.card.update({
      where: {
        id: cardId, cancelledAt: null, planId: card.planId, customerMobile: card.customerMobile,
        ...(planChanged ? { usageVersion: card.usageVersion } : {}),
      },
      data: { ...fields, ...assignment, ...(mobileChanged ? { legacyDuplicateMobile: null } : {}) },
    });
  });
  res.json(updated);
});
app.post('/cards/:id/cancel', async (req, res) => {
  const cardId = id.parse(req.params.id);
  await prisma.card.updateMany({ where: { id: cardId, cancelledAt: null }, data: { cancelledAt: new Date() } });
  res.json(await prisma.card.findUniqueOrThrow({ where: { id: cardId } }));
});

app.use((req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
app.use((error, req, res, next) => {
  if (error instanceof ZodError) {
    const [issue] = error.issues;
    return res.status(400).json({ message: [issue.path.join('.'), issue.message].filter(Boolean).join(' - ') });
  }
  if (error.message?.includes('Card_customerMobile_no_duplicates')) {
    return res.status(409).json({ message: 'A subscription already exists for this mobile number.' });
  }
  if (error.code === 'P2002' && (req.path === '/services' || req.path.startsWith('/services/'))) {
    return res.status(409).json({ message: 'A service with that name already exists.' });
  }
  if (error.code === 'P2003' && req.path.startsWith('/plans')) {
    return res.status(400).json({ message: 'Choose services from the current services list.' });
  }
  if (error.code === 'P2025') return res.status(404).json({ message: 'Editable record not found.' });
  if (error.status === 409) return res.status(409).json({ message: error.message });
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ message: 'Invalid request body.' });
  console.error(error.name, error.code);
  res.status(500).json({ message: 'The request could not be completed.' });
});

const port = Number(process.env.API_PORT || 4000);
app.listen(port, process.env.API_HOST || '127.0.0.1', () => console.log('Detailing City API listening on port ' + port));
