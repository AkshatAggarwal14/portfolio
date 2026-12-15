import { test, expect } from '@playwright/test';

test('navigation, posts, and project pages work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText("Hi, I'm Akshat Aggarwal");
  await page.goto('/about/');
  await expect(page.getByRole('heading', { name: 'Skills' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Achievements' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Competitive programming' })).toBeVisible();
  await expect(page.locator('.cp-spark path')).toHaveCount(3);
  await expect(page.locator('.cp-card').getByRole('link', { name: 'Codeforces' })).toHaveAttribute('href', 'https://codeforces.com/profile/master._.mind');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Latest blogs' })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Blogs' }).click();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Blogs' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link').filter({ hasText: 'Postgres Indexes: Why Column Order Matters' }).click();
  await expect(page.getByRole('heading', { name: 'leftmost prefix' })).toBeVisible();
  await expect(page.locator('.prose pre code .line').first()).toBeVisible();
  await expect(page.locator('.prose').getByRole('link', { name: 'Medium' })).toHaveAttribute('href', 'https://medium.com/@akshat_aggarwal/postgres-indexes-why-column-order-matters-dd1c018b2106');
  await page.getByRole('navigation').getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Projects');
  await page.getByRole('link', { name: 'RFID Attendance System' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('RFID Attendance System');
  await expect(page.getByRole('link', { name: /repository/i })).toHaveAttribute('href', 'https://github.com/AkshatAggarwal14/RFID-Attendance-system');
  await page.getByRole('navigation').getByRole('link', { name: 'Contact' }).click();
  await expect(page.getByRole('link', { name: /send an email/i })).toHaveAttribute('href', 'mailto:contact@akshataggarwal.is-a.dev');
  await expect(page.getByRole('link', { name: /github/i }).first()).toHaveAttribute('href', 'https://github.com/AkshatAggarwal14');
  await expect(page.getByRole('link', { name: /x \/ twitter/i }).first()).toHaveAttribute('href', 'https://x.com/akshat14agg');
  await expect(page.locator('a[href=""], a[href="#"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('homepage, profile metadata and llms.txt agree', async ({ page, request }) => {
  await page.goto('/');
  const person = await page.locator('script[type="application/ld+json"]').first().evaluate(
    (script) => JSON.parse(script.textContent ?? '[]').find((item: Record<string, unknown>) => item['@type'] === 'Person'),
  );
  await expect(page.locator('.intro')).toContainText(
    `${person.jobTitle} at ${person.worksFor.name}, based in ${person.workLocation.name.split(',')[0]}.`,
  );
  const post = page.locator('.intro a[href^="/blogs/"]');
  const href = await post.getAttribute('href');
  expect((await request.get(href!)).ok()).toBe(true);
  const index = await request.get('/llms.txt');
  expect(index.status()).toBe(200);
  expect(index.headers()['content-type']).toContain('text/plain');
  const text = await index.text();
  expect(text).toContain(person.name);
  expect(text).toContain('NIT Hamirpur');
  expect(text).toContain('9.66/10');
  expect(text).toContain('gold medal');
  expect(text).toContain('Former ICPC regionalist');
  expect(text).toContain(`${person.jobTitle} at ${person.worksFor.name}`);
  await page.locator('.intro').getByRole('link', { name: 'competitive programming' }).click();
  await expect(page).toHaveURL(/\/about\/#cp$/);
  for (const url of await page.locator('.cp-name').evaluateAll((links) => links.map((a) => a.getAttribute('href')))) {
    expect(person.sameAs).toContain(url);
    expect(text).toContain(url);
  }
});

test('sample posts stay out of the published site', async ({ request }) => {
  expect((await request.get('/blogs/hello-markdown/')).status()).toBe(404);
  expect((await request.get('/blogs/og/hello-markdown.png')).status()).toBe(404);
  for (const path of ['/', '/blogs/', '/rss.xml', '/sitemap-0.xml']) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    expect(await response.text()).not.toContain('hello-markdown');
  }
});

test('rating graphs show recorded ratings and dates on hover and keyboard input', async ({ page }) => {
  await page.goto('/about/#cp');
  const charts = page.getByRole('slider', { name: /rating history/ });
  await expect(charts).toHaveCount(3);
  for (const chart of await charts.all()) {
    const points = JSON.parse((await chart.getAttribute('data-points'))!);
    const tip = chart.locator('.cp-tip');
    const check = async (index: number) => {
      const { rating, time } = points[index];
      await expect(tip).toBeVisible();
      await expect(tip.locator('strong')).toHaveText(rating.toLocaleString('en-US'));
      await expect(tip.locator('span')).toHaveText(new Date(time * 1000).toLocaleDateString('en-GB', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
      }));
    };
    const width = await chart.evaluate((el) => el.clientWidth);
    await chart.hover({ position: { x: 1, y: 16 } });
    await check(0);
    await chart.hover({ position: { x: width - 2, y: 16 } });
    await check(points.length - 1);
    await page.mouse.move(0, 0);
    await expect(tip).toBeHidden();
    await chart.press('Home');
    await chart.press('ArrowRight');
    await check(1);
    await chart.press('Escape');
    await expect(tip).toBeHidden();
  }
});

test('a tap shows a rating until the user taps away', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 375, height: 800 } });
  try {
    await page.goto('/about/#cp');
    const chart = page.getByRole('slider', { name: 'Codeforces rating history' });
    await chart.tap();
    await expect(chart.locator('.cp-tip')).toBeVisible();
    await page.getByRole('heading', { name: 'Competitive programming' }).tap();
    await expect(chart.locator('.cp-tip')).toBeHidden();
  } finally {
    await page.close();
  }
});

test('desktop contents track scrolling and use the Markdown section links', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/blogs/graph-representations-and-traversal/');
  const toc = page.getByRole('navigation', { name: 'Table of contents' });
  const sections = page.locator('.prose :is(h2,h3,h4,h5,h6)[id]');
  const ids = await sections.evaluateAll((elements) => elements.map((el) => '#' + el.id));
  expect(await toc.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(ids);
  await toc.locator('a').nth(5).click();
  await expect(page).toHaveURL(new URL(ids[5], page.url()).href);
  const active = toc.locator('[aria-current="location"]');
  await expect(active).toHaveAttribute('href', ids[5]);
  await sections.last().evaluate((el) => el.scrollIntoView());
  await expect(active).toHaveAttribute('href', ids[ids.length - 1]);
  await expect(active).toBeInViewport();
  await sections.nth(2).evaluate((el) => el.scrollIntoView());
  await expect(active).toHaveAttribute('href', ids[2]);
  await expect(active).toBeInViewport();
  await page.setViewportSize({ width: 1260, height: 950 });
  await page.goto('/blogs/postgres-indexes-why-column-order-matters/');
  for (const name of ['Practical checklist', 'Closing thought', 'Practical checklist']) {
    await toc.getByRole('link', { name }).click();
    await expect(active).toHaveText(name);
  }
  await page.goto('/blogs/mos-algorithm-notes/');
  await expect(toc).toHaveCount(0);
});

test('mobile contents collapse on navigation and Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto('/blogs/a-missing-postgresql-index/');
  const toggle = page.getByRole('button', { name: 'On this page' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  const link = page.getByRole('link', { name: 'A Testing Blind Spot' });
  await link.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(link).toBeHidden();
  await toggle.click();
  await link.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page).toHaveURL(/#a-testing-blind-spot$/);
  await expect(page.getByRole('heading', { name: 'A Testing Blind Spot' })).toBeInViewport();
});

test('copy code preserves whitespace and resets after success', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (text: string) => { sessionStorage.setItem('clipboard', text); },
    } });
  });
  await page.goto('/blogs/using-postgresql-ctes/');
  const blocks = page.locator('.prose pre > code');
  const buttons = page.getByRole('button', { name: 'Copy code' });
  await expect(buttons).toHaveCount(await blocks.count());
  await buttons.first().click();
  expect(await page.evaluate(() => sessionStorage.getItem('clipboard'))).toBe(await blocks.first().textContent());
  await expect(buttons.first().locator('svg').last()).toBeVisible();
  await expect(buttons.nth(1).locator('svg').last()).toBeHidden();
  await expect(buttons.first().locator('svg').last()).toBeHidden();
});

test('blocked clipboard selects the snippet for manual copying', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async () => { throw new DOMException('Blocked', 'NotAllowedError'); },
    } });
  });
  await page.goto('/blogs/postgres-indexes-why-column-order-matters/');
  const frame = page.locator('.code-frame').first();
  await frame.getByRole('button', { name: 'Copy code' }).press('Enter');
  await expect(frame.getByRole('status')).toContainText('Copy manually');
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(await frame.locator('code').textContent());
  await expect(frame.locator('button svg').last()).toBeHidden();
});

test('blog diagrams open by keyboard and restore focus after dismissal', async ({ page }) => {
  await page.goto('/blogs/graph-representations-and-traversal/');
  const trigger = page.getByRole('button', { name: 'Enlarge Friend network as an undirected graph' });
  const dialog = page.getByRole('dialog', { name: 'Image viewer' });
  const diagram = trigger.locator('img');
  await expect(diagram).toHaveAttribute('width', '392');
  await expect(diagram).toHaveAttribute('height', '392');
  await expect(diagram).toHaveAttribute('loading', 'lazy');
  await diagram.scrollIntoViewIfNeeded();
  await expect(diagram).toHaveJSProperty('complete', true);
  expect(await diagram.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/\.webp$/);
  await trigger.press('Enter');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('img')).toHaveAttribute('src', /graph-traversal\/graph\.png$/);
  await expect(dialog).toContainText('Friend network as an undirected graph');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.mouse.click(8, 8);
  await expect(dialog).toBeHidden();
});

test('mobile screenshots zoom and close, while badges remain links', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 375, height: 780 } });
  try {
    await page.goto('/projects/rfid-attendance-system/');
    const trigger = page.locator('.shot-grid .expand-image').first();
    await trigger.tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Live attendance dashboard');
    const image = dialog.locator('img');
    await expect(image).toHaveAttribute('src', /frontend-1\.jpg$/);
    await expect(image).toHaveJSProperty('naturalWidth', 3354);
    const width = await image.evaluate((img) => img.clientWidth);
    await dialog.getByRole('button', { name: 'Zoom in' }).tap();
    expect(await image.evaluate((img) => img.clientWidth)).toBeGreaterThan(width);
    await dialog.getByRole('button', { name: 'Zoom out' }).tap();
    await dialog.getByRole('button', { name: 'Close image' }).tap();
    await expect(dialog).toBeHidden();
    await page.route('https://cp-badge-render.vercel.app/**', (route) => route.abort());
    await page.goto('/projects/cp-badges/');
    await expect(page.locator('.prose a img')).toHaveCount(6);
    await expect(page.locator('.expand-image')).toHaveCount(0);
  } finally {
    await page.close();
  }
});

test('quick navigation filters published content and opens keyboard selections', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox');
  const selected = page.getByRole('option', { selected: true });
  await expect(search).toBeHidden();
  await page.keyboard.press('Meta+k');
  await expect(search).toBeFocused();
  await expect(selected).toContainText('Home');
  await search.press('ArrowDown');
  await expect(selected).toContainText('Projects');
  await search.press('ArrowUp');
  await expect(selected).toContainText('Home');
  await search.fill('hello-markdown');
  await expect(page.getByText('No matches found.')).toBeVisible();
  await search.press('Enter');
  await expect(search).toBeFocused();
  await search.fill('column POSTGRES');
  await expect(selected).toContainText('Why Column Order Matters');
  await search.press('Enter');
  await expect(page).toHaveURL('/blogs/postgres-indexes-why-column-order-matters/');
  await page.keyboard.press('Control+k');
  await search.fill('rfid');
  await page.getByRole('option', { name: /RFID Attendance System/ }).click();
  await expect(page).toHaveURL('/projects/rfid-attendance-system/');
});

test('quick navigation restores focus, clears the query and respects the image viewer', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/blogs/graph-representations-and-traversal/');
  const image = page.locator('.expand-image').first();
  const dialog = page.getByRole('dialog', { name: 'Quick navigation' });
  await image.focus();
  await page.keyboard.press('Control+k');
  await dialog.getByRole('combobox').fill('projects');
  await page.keyboard.press('Escape');
  await expect(image).toBeFocused();
  await page.keyboard.press('Control+k');
  await expect(dialog.getByRole('combobox')).toHaveValue('');
  await dialog.getByRole('button', { name: 'Close quick navigation' }).click();
  await image.click();
  await page.keyboard.press('Control+k');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Image viewer' })).toBeVisible();
});

test('dark is default and theme preference persists between pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/about/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('resume button opens live resume site', async ({ page }) => {
  await page.goto('/about/');
  await expect(page.locator('.nav-cta')).toHaveAttribute('href', 'https://akshataggarwal14.github.io/resume/');
  await expect(page.getByText('CSEC, NIT Hamirpur')).toBeVisible();
});

for (const width of [375, 768, 1440]) {
  test(`pages fit viewport at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of ['/', '/projects/', '/projects/rfid-attendance-system/', '/blogs/', '/blogs/postgres-indexes-why-column-order-matters/', '/blogs/a-missing-postgresql-index/', '/about/', '/contact/']) {
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });
}
