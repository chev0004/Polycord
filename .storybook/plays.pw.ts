import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { MINIMAL_VIEWPORTS } from '@storybook/addon-viewport';
import { measureCornerRadii } from './corner-radii';

type PlayWindow = Window & {
  __STORYBOOK_ADDONS_CHANNEL__?: {
    on: (event: string, listener: (payload: never) => void) => void;
  };
  __viewport?: keyof typeof MINIMAL_VIEWPORTS;
  __result?: string;
  __grown?: number;
};

const root = join(process.cwd(), 'storybook-static');
const entries: Record<string, { id: string; type: string }> = JSON.parse(
  readFileSync(join(root, 'index.json'), 'utf8'),
).entries;
const affected = join(root, 'affected.json');
const only: Set<string> | null = existsSync(affected)
  ? new Set(JSON.parse(readFileSync(affected, 'utf8')))
  : null;

const listen = () => {
  const view = window as PlayWindow;
  const timer = setInterval(() => {
    const channel = view.__STORYBOOK_ADDONS_CHANNEL__;
    if (!channel) return;
    clearInterval(timer);
    const finish = (result: string) => {
      view.__result ??= result;
    };
    channel.on(
      'storyPrepared',
      ({
        parameters,
      }: {
        parameters: { viewport?: Record<string, never> };
      }) => {
        view.__viewport = parameters.viewport?.defaultViewport;
      },
    );
    channel.on('playFunctionThrewException', ({ message }: Error) =>
      finish(message),
    );
    channel.on('storyThrewException', ({ message }: Error) => finish(message));
    channel.on(
      'storyErrored',
      ({ title, description }: { title: string; description: string }) =>
        finish(`${title} ${description}`),
    );
    channel.on('storyFinished', ({ status }: { status: string }) =>
      finish(status === 'success' ? 'passed' : status),
    );
  }, 10);
};

const play = async (page: Page) =>
  (
    await page.waitForFunction(() => (window as PlayWindow).__result)
  ).jsonValue();

const radiusStories: Record<
  string,
  { radius: string; open?: boolean; query?: string }
> = {
  'discovery-sortmenu--default': { radius: 'rounded-menu-item' },
  'components-form-select--with-value': {
    radius: 'rounded-list-item',
    open: true,
  },
  'components-form-dropdown--with-value': {
    radius: 'rounded-list-item',
    open: true,
  },
  'components-form-dropdown--searchable': {
    radius: 'rounded-list-item',
    open: true,
  },
  'components-form-combobox--long-list': {
    radius: 'rounded-list-item',
    query: 'japan',
  },
  'features-profile-tagautocomplete--popular-on-focus': {
    radius: 'rounded-list-item',
  },
  'components-inbox--single-entry-corners': { radius: 'rounded-b-inbox-row' },
  'discovery-profilecard--free-slate': { radius: 'rounded-profile-details' },
  'discovery-profilecard--boosted-preview': {
    radius: 'rounded-t-profile-banner',
  },
  'discovery-profilecard--boosted-mobile': {
    radius: 'rounded-profile-details',
  },
  'features-settings-settingspage--default': {
    radius: 'lg:rounded-settings-nav-item',
  },
};

const checkCornerRadii = async (page: Page, id: string) => {
  const required = radiusStories[id];
  if (required?.open) await page.getByRole('combobox').click();
  if (required?.query) await page.getByRole('combobox').fill(required.query);
  if (required) {
    await expect
      .poll(
        async () => {
          const { counts, failures } = await page.evaluate(
            measureCornerRadii,
            false,
          );
          return counts[required.radius]
            ? failures
            : [`Missing ${required.radius} corner pair`];
        },
        { message: `Concentric corner radii in ${id}` },
      )
      .toEqual([]);
  }

  const discover = process.env.STORYBOOK_RADIUS_AUDIT === '1';
  const { failures, candidates } = await page.evaluate(
    measureCornerRadii,
    discover,
  );
  expect(failures, `Concentric corner radii in ${id}`).toEqual([]);
  if (candidates.length) {
    console.log(`[Radius audit] ${id}\n${candidates.join('\n')}`);
  }
};

test.beforeEach(async ({ context }) => {
  await context.route('**/*', (route) => {
    const file = join(root, new URL(route.request().url()).pathname);
    return existsSync(file)
      ? route.fulfill({ path: file })
      : route.fulfill({ status: 404 });
  });
  await context.addInitScript(listen);
});

test('reports a new corner pair and rejects a known mismatch', async ({
  page,
}) => {
  await page.setContent(`
    <style>
      main { width: 120px; padding: 7px; border-radius: 18px; background: #ddd; }
      div { height: 38px; border-radius: 11px; background: #aaa; }
      .mismatch { border-radius: 15px; }
    </style>
    <main class="rounded-menu"><div class="rounded-menu-item mismatch"></div></main>
    <main><div class="mismatch"></div></main>
    <main><div></div></main>
  `);

  const { failures, candidates } = await page.evaluate(
    measureCornerRadii,
    true,
  );
  expect(failures).toHaveLength(4);
  expect(candidates).toHaveLength(4);
  expect([...failures, ...candidates]).toEqual(
    Array(8).fill(expect.stringContaining('15px, expected 11.0px')),
  );
});

const bumpScrollStory = 'navigation-mobiledock--bump-scroll';

const resizeWhileScrolling = (page: Page, grow: number, scroll: number) =>
  page.evaluate(
    async ([grow, scroll]) => {
      const view = window as PlayWindow;
      const viewport = window.visualViewport;
      if (!viewport) throw new Error('Expected a visual viewport');
      if (view.__grown === undefined) {
        view.__grown = 0;
        const layout = window.innerHeight;
        const visible = viewport.height;
        Object.defineProperty(window, 'innerHeight', {
          configurable: true,
          get: () => layout + (view.__grown ?? 0),
        });
        Object.defineProperty(viewport, 'height', {
          configurable: true,
          get: () => visible + (view.__grown ?? 0),
        });
      }
      view.__grown += grow;
      window.dispatchEvent(new Event('resize'));
      viewport.dispatchEvent(new Event('resize'));
      window.scrollBy(0, scroll);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      });
    },
    [grow, scroll],
  );

if (!only || only.has(bumpScrollStory)) {
  test('keeps Bump steady when browser toolbars resize the viewport mid-scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(`/iframe.html?id=${bumpScrollStory}&viewMode=story`);
    expect(await play(page)).toBe('passed');

    await page.addStyleTag({
      content: '* { transition-duration: 0s !important }',
    });
    const bump = page.getByRole('button', { name: 'Bump profile' });
    const bumpWidth = () =>
      bump.evaluate((button) => button.getBoundingClientRect().width);

    await page.evaluate(() => window.scrollTo(0, 600));
    await expect.poll(bumpWidth).toBeLessThanOrEqual(50);

    await resizeWhileScrolling(page, 120, -40);
    expect(await bumpWidth()).toBeLessThanOrEqual(50);
    await page.evaluate(() => window.scrollBy(0, 30));
    expect(await bumpWidth()).toBeLessThanOrEqual(50);

    await page.evaluate(() => window.scrollBy(0, -20));
    await expect.poll(bumpWidth).toBeGreaterThan(200);
    await resizeWhileScrolling(page, -120, 40);
    expect(await bumpWidth()).toBeGreaterThan(200);
    await page.evaluate(() => window.scrollBy(0, -20));
    expect(await bumpWidth()).toBeGreaterThan(200);

    await page.evaluate(() => window.scrollBy(0, 40));
    await expect.poll(bumpWidth).toBeLessThanOrEqual(50);
  });

  test('keeps Bump compact when a taller viewport clamps scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(`/iframe.html?id=${bumpScrollStory}&viewMode=story`);
    expect(await play(page)).toBe('passed');

    await page.addStyleTag({
      content: '* { transition-duration: 0s !important }',
    });
    const bump = page.getByRole('button', { name: 'Bump profile' });
    const bumpWidth = () =>
      bump.evaluate((button) => button.getBoundingClientRect().width);

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(bumpWidth).toBeLessThanOrEqual(50);
    const previousY = await page.evaluate(() => window.scrollY);

    await page.setViewportSize({ width: 390, height: 750 });
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeLessThan(previousY - 8);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    expect(await bumpWidth()).toBeLessThanOrEqual(50);

    await page.evaluate(() => window.scrollBy(0, -20));
    await expect.poll(bumpWidth).toBeGreaterThan(200);
    await page.evaluate(() => window.scrollBy(0, 20));
    await expect.poll(bumpWidth).toBeLessThanOrEqual(50);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(bumpWidth).toBeGreaterThan(200);

    await page.evaluate(() => window.scrollTo(0, 150));
    await expect.poll(bumpWidth).toBeLessThanOrEqual(50);
    await page.evaluate(async () => {
      const viewport = window.visualViewport;
      if (!viewport) throw new Error('Expected a visual viewport');
      let height = viewport.height;
      Object.defineProperty(viewport, 'height', { get: () => height });

      for (const y of [120, 90, 60, 30, 0]) {
        window.scrollTo(0, y);
        height -= 5;
        viewport.dispatchEvent(new Event('resize'));
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
      }
    });
    await expect.poll(bumpWidth).toBeGreaterThan(200);
  });
}

for (const { id } of Object.values(entries).filter(
  ({ id, type }) => type === 'story' && (!only || only.has(id)),
)) {
  test(id, async ({ context, page }) => {
    const url = `/iframe.html?id=${id}&viewMode=story`;
    await page.goto(url);
    const result = await play(page);
    const viewport = await page.evaluate(
      () => (window as PlayWindow).__viewport,
    );
    if (viewport) {
      const { width, height } = MINIMAL_VIEWPORTS[viewport].styles;
      const phone = await context.newPage();
      await phone.setViewportSize({
        width: Number.parseInt(width, 10),
        height: Number.parseInt(height, 10),
      });
      await phone.goto(url);
      expect(await play(phone)).toBe('passed');
      await checkCornerRadii(phone, id);
    } else {
      expect(result).toBe('passed');
      await checkCornerRadii(page, id);
    }
  });
}
