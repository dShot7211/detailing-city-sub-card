import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function signIn(page, mobile, password) {
  await page.goto('/');
  await page.getByLabel('Mobile number', { exact: true }).fill(mobile);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Subscription cards', exact: true })).toBeVisible();
}

function section(page, name) {
  return page.getByRole('navigation', { name: 'Portal sections' }).getByRole('button', { name, exact: true });
}

async function selectOption(page, field, option) {
  await page.getByRole('combobox', { name: field, exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

async function recordPanelOpening(page, axis) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(axis => {
    window.cardPanelOpening = null;
    function record(event) {
      const panel = event.target;
      if (!panel.matches?.('[data-card-panel][data-state="open"]')) return;
      document.removeEventListener('animationstart', record);
      const animation = panel.getAnimations().find(item => item.animationName === event.animationName);
      const frames = [];
      function sample() {
        frames.push(Math.round(panel.getBoundingClientRect()[axis]));
        if (animation?.playState === 'running') requestAnimationFrame(sample);
        else window.cardPanelOpening = frames;
      }
      sample();
    }
    document.addEventListener('animationstart', record);
  }, axis);
}

async function expectPanelSlide(page) {
  await expect.poll(() => page.evaluate(() => window.cardPanelOpening?.length ?? 0)).toBeGreaterThan(3);
  const frames = await page.evaluate(() => window.cardPanelOpening);
  const end = frames.at(-1);
  const travel = frames[0] - end;
  expect(travel).toBeGreaterThan(100);
  expect(frames.some(position => position > end + travel * 0.2 && position < end + travel * 0.8)).toBe(true);
}

test('restores the signed-in session and theme, navigates on mobile, and signs out', async ({ page }) => {
  await signIn(page, '9971074104', process.env.AVINASH_PASSWORD);
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Subscription cards', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await section(page, 'Admins').click();
  await expect(page.getByRole('heading', { name: 'Admins', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const desktopSidebar = page.locator('[data-slot="sidebar"][data-variant="inset"]');
  await expect(desktopSidebar).toHaveCount(0);
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  const sidebar = page.getByRole('dialog', { name: 'Sidebar' });
  await sidebar.getByRole('button', { name: 'Services', exact: true }).click();
  await expect(sidebar).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Services', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
});

test('adds, searches, and edits catalog services used in a subscription plan', async ({ page }) => {
  await signIn(page, '8800332049', process.env.SHUBHAM_PASSWORD);
  await expect(section(page, 'Admins')).toHaveCount(0);
  await section(page, 'Services').click();
  for (const name of ['Browser test wash', 'Browser test coating']) {
    await page.getByRole('button', { name: 'Add service', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Add service' });
    await dialog.getByLabel('Service name').fill(name);
    await dialog.getByRole('button', { name: 'Add service', exact: true }).click();
    await expect(page.getByRole('cell', { name, exact: true })).toBeVisible();
  }
  await section(page, 'Plans').click();
  await page.getByRole('button', { name: 'New plan' }).click();
  await page.getByLabel('Plan name').fill('Browser service plan');
  await selectOption(page, 'Duration', '1 year');
  await page.getByLabel('Price (INR)').fill('5200');
  for (const [index, name, quantity] of [[1, 'Browser test wash', '15'], [2, 'Browser test coating', '1']]) {
    await page.getByRole('button', { name: 'Add service', exact: true }).click();
    await selectOption(page, 'Service ' + index, name);
    await page.getByLabel('Quantity ' + index, { exact: true }).fill(quantity);
  }
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('Plan created.', { exact: true })).toBeVisible();
  await expect(page.getByText('15 \u00d7 Browser test wash', { exact: true })).toBeVisible();
  await expect(page.getByText('1 \u00d7 Browser test coating', { exact: true })).toBeVisible();

  await section(page, 'Services').click();
  const search = page.getByRole('searchbox', { name: 'Search services' });
  await search.fill('  BROWSER TEST WASH  ');
  await expect(page.getByRole('cell', { name: 'Browser test wash', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Browser test coating', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Browser test wash', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit service' });
  await expect(dialog.getByLabel('Service name')).toHaveValue('Browser test wash');
  await dialog.getByLabel('Service name').fill('Browser premium wash');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Service updated.', { exact: true })).toBeVisible();
  await expect(page.getByText('No services match your search.', { exact: true })).toBeVisible();
  await search.fill('premium');
  await expect(page.getByRole('cell', { name: 'Browser premium wash', exact: true })).toBeVisible();
  await section(page, 'Plans').click();
  await expect(page.getByText('15 \u00d7 Browser premium wash', { exact: true })).toBeVisible();
});

test('builds a plan with guaranteed washes and three choose-one services', async ({ page }) => {
  await signIn(page, '8800332049', process.env.SHUBHAM_PASSWORD);
  const names = ['Choice test wash', 'Choice test coating', 'Choice test polish', 'Choice test interior'];
  for (const name of names) {
    const response = await page.request.post('/api/services', {
      headers: { 'X-Portal-Request': '1' }, data: { name },
    });
    expect(response.status()).toBe(201);
  }
  await section(page, 'Plans').click();
  await page.getByRole('button', { name: 'New plan' }).click();
  await page.getByLabel('Plan name').fill('Browser choose-one plan');
  await selectOption(page, 'Duration', '1 year');
  await page.getByLabel('Price (INR)').fill('9000');
  await page.getByRole('button', { name: 'Add service', exact: true }).click();
  await selectOption(page, 'Service 1', names[0]);
  await page.getByLabel('Quantity 1', { exact: true }).fill('15');
  const choices = page.getByRole('region', { name: 'Choose one', exact: true });
  await choices.getByRole('button', { name: 'Add option' }).click();
  await selectOption(page, 'Option 1', names[1]);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('Add at least two options for a choose-one service.', { exact: true })).toBeVisible();
  for (const [index, name] of names.slice(2).entries()) {
    await choices.getByRole('button', { name: 'Add option' }).click();
    await selectOption(page, 'Option ' + (index + 2), name);
  }
  await expect(choices.getByRole('spinbutton')).toHaveCount(3);
  await choices.getByLabel('Quantity for option 2', { exact: true }).fill('2');
  await choices.getByLabel('Quantity for option 3', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  const plan = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Browser choose-one plan' }) });
  await expect(plan.getByText('15 \u00d7 Choice test wash', { exact: true })).toBeVisible();
  await expect(plan.getByRole('heading', { name: 'Choose one', exact: true })).toBeVisible();
  for (const [index, name] of names.slice(1).entries()) {
    await expect(plan.getByText((index + 1) + ' \u00d7 ' + name, { exact: true })).toBeVisible();
  }
  await plan.getByRole('button', { name: 'Edit plan' }).click();
  await expect(page.getByRole('combobox', { name: 'Option 3', exact: true })).toHaveText(names[3]);
  await expect(choices.getByLabel('Quantity for option 3', { exact: true })).toHaveValue('3');
});

test('creates a card in a dialog with a 10-digit mobile, then searches and cancels it', async ({ page }) => {
  await signIn(page, '8800332049', process.env.SHUBHAM_PASSWORD);
  const headers = { 'X-Portal-Request': '1' };
  const serviceResponse = await page.request.post('/api/services', { headers, data: { name: 'Browser card wash' } });
  expect(serviceResponse.status()).toBe(201);
  const service = await serviceResponse.json();
  const planResponse = await page.request.post('/api/plans', { headers, data: {
    name: 'Browser card plan', durationMonths: 3, price: '700',
    services: [{ serviceId: service.id, quantity: 4 }],
  } });
  expect(planResponse.status()).toBe(201);

  await page.getByRole('button', { name: 'New card', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New subscription card' });
  await dialog.getByLabel('Customer name').fill('Browser Lifecycle Customer');
  const mobile = dialog.getByLabel('Customer mobile');
  await mobile.fill('wrong-802');
  await expect(mobile).toHaveValue('802');
  expect(await mobile.evaluate(input => input.validity.patternMismatch)).toBe(true);
  await mobile.fill('80200 00001-extra9');
  await expect(mobile).toHaveValue('8020000001');
  await expect(dialog.locator('input[type=date]')).toHaveCount(0);
  await selectOption(page, 'Subscription plan', /Browser card plan/);
  await dialog.getByRole('button', { name: 'Create card' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Subscription card created.', { exact: true })).toBeVisible();

  const search = page.getByRole('searchbox', { name: 'Search by customer name or mobile' });
  await search.fill('lifecycle customer');
  const table = page.getByRole('table', { name: 'Customer subscription cards' });
  await expect(table.getByText('Browser Lifecycle Customer', { exact: true })).toBeVisible();
  await search.fill('8020000001');
  await expect(table.getByText('8020000001', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Actions for Browser Lifecycle Customer' }).click();
  await page.getByRole('menuitem', { name: 'Cancel subscription' }).click();
  await page.getByRole('button', { name: 'Cancel subscription' }).click();
  await expect(table.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('opens the desktop card sheet, edits usage, downloads PNG, and prepares the customer WhatsApp link', async ({ page, context, request }) => {
  await signIn(page, '8800332049', process.env.SHUBHAM_PASSWORD);
  const headers = { 'X-Portal-Request': '1' };
  async function create(endpoint, data) {
    const response = await page.request.post('/api/' + endpoint, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  }
  const names = ['Digital test wash', 'Digital test coating', 'Digital test polish'];
  const catalog = await Promise.all(names.map(name => create('services', { name })));
  const plan = await create('plans', {
    name: 'Browser digital card plan', durationMonths: 12, price: '5000',
    services: catalog.map((service, index) => ({
      serviceId: service.id, quantity: [15, 2, 1][index], kind: index ? 'CHOICE' : 'FIXED',
    })),
  });
  await create('cards', { customerName: 'Browser Digital Customer', customerMobile: '8040000001', planId: plan.id });
  await page.getByRole('searchbox', { name: 'Search by customer name or mobile' }).fill('8040000001');
  await recordPanelOpening(page, 'x');
  await page.getByRole('row').filter({ hasText: 'Browser Digital Customer' }).getByText('Browser digital card plan', { exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Subscription card' });
  const preview = sheet.getByRole('article', { name: 'Digital subscription card' });
  await expect(sheet).toHaveAttribute('data-slot', 'sheet-content');
  await expect(sheet).toHaveAttribute('data-side', 'right');
  await expectPanelSlide(page);
  await expect.poll(() => sheet.evaluate(element => Math.abs(window.innerWidth - element.getBoundingClientRect().right))).toBeLessThan(1);
  const choicePreview = preview.getByRole('region', { name: 'Choose one' });
  const chosen = choicePreview.getByRole('listitem').filter({ hasText: 'Digital test coating' });
  const otherOption = choicePreview.getByRole('listitem').filter({ hasText: 'Digital test polish' });
  await expect(choicePreview.getByText('Available', { exact: true })).toHaveCount(2);
  await expect(preview.getByRole('progressbar', { name: 'Digital test wash used' })).toBeVisible();
  expect((await preview.boundingBox()).width).toBeLessThanOrEqual(441);
  expect((await preview.boundingBox()).height).toBeLessThan(400);
  await sheet.getByLabel('Customer name', { exact: true }).fill('Unsaved customer edit');
  const fixedQuantity = sheet.getByLabel('Quantity for Digital test wash', { exact: true });
  await expect(fixedQuantity).toHaveValue('15');
  await expect(fixedQuantity).toHaveAttribute('readonly', '');
  await sheet.getByRole('button', { name: 'Record one use of Digital test wash' }).click();
  await selectOption(page, 'Selected option', 'Digital test coating');
  const optionQuantity = sheet.getByLabel('Quantity for Digital test coating', { exact: true });
  await expect(optionQuantity).toHaveValue('2');
  await expect(optionQuantity).toHaveAttribute('readonly', '');
  await sheet.getByRole('button', { name: 'Save service changes' }).click();
  await expect(chosen.getByText('Chosen', { exact: true })).toBeVisible();
  await expect(chosen.getByText('Not redeemed', { exact: true })).toBeVisible();
  await expect(otherOption.getByText('Not chosen', { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: 'Record one use of Digital test coating' }).click();
  await expect(sheet.getByLabel('Used for Digital test polish', { exact: true })).toBeDisabled();
  await sheet.getByRole('button', { name: 'Save service changes' }).click();
  await expect(preview.getByText('1 / 15 used', { exact: true })).toBeVisible();
  await expect(chosen.getByText('Partially redeemed', { exact: true })).toBeVisible();
  await expect(chosen.getByText('1 of 2 used', { exact: true })).toBeVisible();
  await expect(sheet.getByLabel('Customer name', { exact: true })).toHaveValue('Unsaved customer edit');
  await sheet.getByRole('button', { name: 'Record one use of Digital test coating' }).click();
  await sheet.getByRole('button', { name: 'Save service changes' }).click();
  await expect(chosen.getByText('Redeemed', { exact: true })).toBeVisible();
  const choiceText = await choicePreview.innerText();
  await selectOption(page, 'Card template', 'Wash circles');
  expect(await choicePreview.innerText()).toBe(choiceText);
  await expect(choicePreview.getByRole('progressbar')).toHaveCount(0);
  expect(await preview.locator('[data-used="true"]').count()).toBe(1);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    sheet.getByRole('button', { name: 'Download card' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('detailing-city-8040000001.png');
  const png = await readFile(await download.path());
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.readUInt32BE(16)).toBeGreaterThan(3200);
  expect(Math.max(png.readUInt32BE(16), png.readUInt32BE(20))).toBeLessThanOrEqual(4096);

  await context.route('https://wa.me/**', route => route.fulfill({ body: 'WhatsApp test interception' }));
  const [chat] = await Promise.all([
    page.waitForEvent('popup'),
    sheet.getByRole('button', { name: 'Share on WhatsApp' }).click(),
  ]);
  await chat.waitForURL('https://wa.me/**');
  const chatUrl = new URL(chat.url());
  expect(chatUrl.pathname).toBe('/918040000001');
  const cardLink = chatUrl.searchParams.get('text').split('\n').at(-1);
  const shared = await request.get(cardLink);
  expect(shared.status()).toBe(200);
  expect(await shared.text()).toContain('Browser Digital Customer');
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet).toBeHidden();
});

test('paginates filtered cards and resets to the first page for a new search', async ({ page }) => {
  await signIn(page, '8800332049', process.env.SHUBHAM_PASSWORD);
  const headers = { 'X-Portal-Request': '1' };
  async function create(path, data) {
    const response = await page.request.post('/api/' + path, { headers, data });
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  }
  const service = await create('services', { name: 'Browser paging wash' });
  const plan = await create('plans', {
    name: 'Browser paging plan', durationMonths: 3, price: '700',
    services: [{ serviceId: service.id, quantity: 4 }],
  });
  for (let index = 0; index < 11; index++) {
    await create('cards', {
      customerName: 'Browser paging customer ' + index,
      customerMobile: '80300000' + String(index).padStart(2, '0'),
      planId: plan.id,
    });
  }

  const search = page.getByRole('searchbox', { name: 'Search by customer name or mobile' });
  await search.fill('browser paging');
  const pagination = page.getByRole('navigation', { name: 'Subscription card pagination' });
  await expect(pagination.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  await pagination.getByRole('button', { name: 'Next page' }).click();
  await expect(pagination.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1);
  await search.fill('80300000');
  await expect(pagination.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(10);

  await page.setViewportSize({ width: 390, height: 844 });
  const list = page.getByRole('list', { name: 'Customer subscription cards' });
  await expect(list.getByRole('listitem')).toHaveCount(10);
  await expect(pagination.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  await pagination.getByRole('button', { name: 'Next page' }).click();
  await expect(pagination.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(1);
});

test.describe('small touch screens', () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });

  test('uses touch-sized controls and fits the main portal flows on a phone', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperties(navigator, {
        canShare: { configurable: true, value: ({ files }) => files?.[0]?.type === 'image/png' },
        share: { configurable: true, value: async ({ files: [file], text }) => {
          const buffer = await file.arrayBuffer();
          const signature = Array.from(new Uint8Array(buffer, 0, 8));
          const width = new DataView(buffer).getUint32(16);
          window.sharedCard = { name: file.name, type: file.type, signature, width, text };
        } },
      });
    });
    async function fitsViewport() {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    async function openSection(name) {
      await page.getByRole('button', { name: 'Toggle Sidebar' }).tap();
      await page.getByRole('dialog', { name: 'Sidebar' }).getByRole('button', { name, exact: true }).tap();
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
      await fitsViewport();
    }
    await page.goto('/');
    const signInButton = page.getByRole('button', { name: 'Sign in', exact: true });
    expect((await signInButton.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await fitsViewport();
    await page.getByLabel('Mobile number', { exact: true }).fill('9971074104');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill(process.env.AVINASH_PASSWORD);
    await expect(password).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).tap();
    await expect(password).toHaveAttribute('type', 'text');
    await expect(password).toHaveValue(process.env.AVINASH_PASSWORD);
    await page.getByRole('button', { name: 'Hide password' }).tap();
    await expect(password).toHaveAttribute('type', 'password');
    await signInButton.tap();
    await expect(page.getByRole('heading', { name: 'Subscription cards', exact: true })).toBeVisible();

    await openSection('Services');
    await page.getByRole('button', { name: 'Add service', exact: true }).tap();
    const addService = page.getByRole('dialog', { name: 'Add service' });
    await addService.getByLabel('Service name').fill('Mobile test wash');
    const addBox = await addService.boundingBox();
    expect(addBox.width).toBeCloseTo(320, 0);
    expect(addBox.y + addBox.height).toBeCloseTo(640, 0);
    await addService.getByRole('button', { name: 'Add service', exact: true }).tap();
    await expect(page.getByRole('cell', { name: 'Mobile test wash', exact: true })).toBeVisible();

    await openSection('Plans');
    await page.getByRole('button', { name: 'New plan' }).tap();
    await page.getByLabel('Plan name').fill('Mobile test plan');
    await selectOption(page, 'Duration', '3 months');
    await page.getByLabel('Price (INR)').fill('600');
    await page.getByRole('button', { name: 'Add service', exact: true }).tap();
    await selectOption(page, 'Service 1', 'Mobile test wash');
    await page.getByLabel('Quantity 1', { exact: true }).fill('5');
    await fitsViewport();
    await page.getByRole('button', { name: 'Save changes', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Mobile test plan', exact: true })).toBeVisible();

    await openSection('Admins');
    const admin = page.getByRole('row').filter({ hasText: 'Shubham Goel' });
    await expect(admin.getByText('8800332049', { exact: true }).filter({ visible: true })).toBeVisible();
    await admin.getByRole('button', { name: 'Edit', exact: true }).tap();
    await expect(page.getByLabel('Mobile number', { exact: true })).toHaveAttribute('readonly', '');
    const newPassword = page.getByLabel('New password', { exact: true });
    await page.getByRole('button', { name: 'Show password' }).tap();
    await expect(newPassword).toHaveAttribute('type', 'text');
    await fitsViewport();
    await page.getByRole('button', { name: 'Close', exact: true }).tap();

    await openSection('Subscription cards');
    await page.getByRole('button', { name: 'New card', exact: true }).tap();
    const newCard = page.getByRole('dialog', { name: 'New subscription card' });
    await newCard.getByLabel('Customer name').fill('Mobile Customer');
    await newCard.getByLabel('Customer mobile').fill('8050000001');
    await selectOption(page, 'Subscription plan', /Mobile test plan/);
    await newCard.getByRole('button', { name: 'Create card' }).tap();
    await expect(newCard).toBeHidden();
    await page.getByRole('searchbox', { name: 'Search by customer name or mobile' }).fill('8050000001');
    const list = page.getByRole('list', { name: 'Customer subscription cards' });
    const row = list.getByRole('listitem').filter({ hasText: 'Mobile Customer' });
    await expect(row.getByText('Mobile test plan', { exact: true })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Customer subscription cards' })).toHaveCount(0);
    await recordPanelOpening(page, 'y');
    await row.getByText('Mobile test plan', { exact: true }).tap();
    const cardDrawer = page.getByRole('dialog', { name: 'Subscription card' });
    const scroller = cardDrawer.locator('[data-slot="card-panel-scroll"]');
    await expect(scroller).toBeVisible();
    await expect(cardDrawer).toHaveAttribute('data-slot', 'drawer-content');
    await expect(cardDrawer).toHaveAttribute('data-vaul-drawer-direction', 'bottom');
    await expectPanelSlide(page);
    await expect(cardDrawer.locator('[data-slot="drawer-handle"]')).toBeVisible();
    expect((await cardDrawer.boundingBox()).width).toBeCloseTo(320, 0);
    expect((await cardDrawer.boundingBox()).height).toBeLessThan(640);
    await cardDrawer.getByRole('button', { name: 'Share card image', exact: true }).tap();
    await expect.poll(() => page.evaluate(() => window.sharedCard)).toMatchObject({
      name: 'detailing-city-8050000001.png',
      type: 'image/png',
      signature: [137, 80, 78, 71, 13, 10, 26, 10],
      text: expect.stringContaining('Mobile test wash: 0/5 used'),
    });
    expect(await page.evaluate(() => window.sharedCard.width)).toBeGreaterThan(3200);
    expect(page.context().pages()).toHaveLength(1);
    await cardDrawer.getByRole('button', { name: 'Close', exact: true }).tap();
    await expect(cardDrawer).toBeHidden();
    await row.getByText('Mobile test plan', { exact: true }).tap();
    await expect(scroller).toBeVisible();
    await expect.poll(() => cardDrawer.evaluate(element =>
      Math.abs(window.innerHeight - element.getBoundingClientRect().bottom)
    )).toBeLessThan(1);
    const cdp = await page.context().newCDPSession(page);
    const swipe = (type, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x: 24, y }],
    });
    await swipe('touchStart', 470);
    for (const y of [430, 390, 350, 310]) await swipe('touchMove', y);
    await swipe('touchEnd');
    await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await expect(cardDrawer.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
    await fitsViewport();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(cardDrawer).toHaveCSS('animation-name', 'card-panel-fade-in');
    await expect(cardDrawer).toHaveCSS('transform', 'none');
  });
});
