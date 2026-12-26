// Exercise the published files directly, including offline links and downloads.
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const { basename, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = resolve(__dirname, '..');
const site = path => pathToFileURL(resolve(root, '_site', path, 'index.html')).href;
const devId = 'org:gsmlg-dev';
const bannerId = 'artwork:gsmlg-dev-banner';

async function main() {
  for (const name of ['brands', 'artwork']) {
    if (!existsSync(resolve(root, '_site', name, 'index.html'))) {
      throw new Error('Build the galleries with bun run build:pages first');
    }
  }
  const executablePath = process.env.CHROMIUM_PATH ||
    (existsSync('/usr/lib/chromium/chromium') ? '/usr/lib/chromium/chromium' : undefined);
  const browser = await chromium.launch({headless:true, executablePath, args:['--no-sandbox']});
  try {
    const desktop = {width:1440, height:1000};
    const page = await browser.newPage({viewport:desktop, deviceScaleFactor:1});
    const errors = [], network = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/^https?:/.test(request.url())) network.push(request.url());
    });
    const element = selector => page.locator(selector);
    const card = id => element('[data-entry="' + id + '"]');
    const data = () => element('#studio-data').evaluate(el => JSON.parse(el.textContent));
    const choose = (selector, value) => element(selector).selectOption(value);
    async function fit(width) {
      await page.setViewportSize({width, height:844});
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(extra <= 1, page.url() + ' overflows by ' + extra + 'px at ' + width + 'px');
    }
    async function checkPage() {
      assert.equal(await element('svg').count(), 0, 'Render SVGs as isolated images');
      assert.equal(await element('img:not([alt])').count(), 0, 'All images need explicit alt text');
      assert.equal(await page.getByRole('heading', {level:1}).count(), 1);
      assert.equal(await element('nav a[aria-current=page]').count(), 1);
      assert.ok(await element('select:visible, input:visible').evaluateAll(inputs =>
        inputs.every(input => input.labels.length || input.getAttribute('aria-label'))));
      await element('img:visible').evaluateAll(images => Promise.all(images.map(image => image.decode())));
      for (const width of [320, 390, 768, desktop.width]) await fit(width);
    }
    async function checkDetail(id) {
      await element('#detail[data-id="' + id + '"]').waitFor();
      assert.equal(new URL(page.url()).hash, '#' + id);
      assert.equal(await element('#library').isVisible(), false);
      await checkPage();
    }
    async function checkSource(asset, revision, download = false) {
      const original = readFileSync(resolve(root, asset.source));
      assert.equal(await element('#svg-code').textContent(), original.toString());
      assert.equal(await element('#source').getAttribute('href'),
        'https://github.com/duskmoon-dev/design/blob/' + revision + '/' + asset.source);
      const preview = await element('#preview').getAttribute('src');
      assert.match(preview, /^blob:/);
      assert.equal(await element('#download').getAttribute('href'), preview);
      assert.equal(await element('#download').getAttribute('download'), basename(asset.source));
      if (!download) return;
      const pending = page.waitForEvent('download');
      await element('#download').click();
      const file = await pending;
      assert.equal(file.suggestedFilename(), basename(asset.source));
      assert.deepEqual(readFileSync(await file.path()), original);
    }

    await page.goto(site(''));
    const navigation = page.getByRole('navigation', {name:'Duskmoon Design'});
    await navigation.getByRole('link', {name:'Brands'}).click();
    await card(devId).waitFor();
    assert.equal(page.url().split('?')[0], site('brands'));
    const {revision, brands, artwork} = await data();
    assert.match(revision, /^(main|[a-f0-9]{40})$/);
    const dev = brands.find(item => item.id === devId);
    const banner = artwork.find(item => item.id === bannerId);
    assert.equal(banner.owner, dev.id);
    assert.ok(brands.some(item => item.id === 'product:gsmlg'));
    const assets = [...brands, ...artwork].flatMap(item => item.assets);
    for (const asset of assets) {
      assert.equal(asset.svg, readFileSync(resolve(root, asset.source), 'utf8'), asset.source);
    }
    assert.equal(await element('#results [data-entry]').count(), brands.length);
    await checkPage();
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'search');
    await element('#search').fill('gsmlg-app/web-terminal');
    assert.ok(await card('product:web-terminal').isVisible());
    await element('#search').fill('unknown-brand-123456');
    assert.equal(await element('#results [data-entry]').count(), 0);
    await element('#clear').click();
    await choose('#kind', 'organization');
    const organizations = brands.filter(item => item.kind === 'organization');
    assert.ok(organizations.length >= 7);
    assert.equal(await element('#results [data-entry]').count(), organizations.length);
    await choose('#owner', 'gsmlg-dev');
    assert.equal(await element('#results [data-entry]').count(), 1);
    await card(devId).press('Enter');
    await checkDetail(devId);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'name');
    await page.keyboard.press('Escape');
    await element('#library').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.entry), devId);
    assert.equal(await element('#owner').inputValue(), 'gsmlg-dev');
    await card(devId).click();
    await page.reload();
    await checkDetail(devId);
    assert.equal(await element('#name').textContent(), 'GSMLG.DEV');
    assert.equal(await element('#featured-art a').getAttribute('href'), await card(bannerId).getAttribute('href'));
    assert.ok(await card('product:yellow-dogxy').isVisible());
    assert.equal(await element('#metadata a').first().getAttribute('href'), 'https://github.com/gsmlg-dev');
    assert.ok(await element('#sizes').evaluate(table => {
      const marks = [...table.querySelectorAll('img')];
      return ['mark', 'small'].every(variant => [16, 20, 24, 32, 48].every(size =>
        marks.some(img => img.dataset.variant === variant && img.width === size && img.height === size)));
    }));
    await element('#crop').click();
    assert.equal(await element('#crop').getAttribute('aria-pressed'), 'true');
    assert.equal(await element('#frame').evaluate(el => getComputedStyle(el).borderRadius), '50%');
    for (const asset of dev.assets) {
      if (await element('#asset-type').inputValue() !== asset.type) await choose('#asset-type', asset.type);
      if (await element('#variant').inputValue() !== asset.variant) await choose('#variant', asset.variant);
      await checkSource(asset, revision, asset.type === 'mark' && asset.variant === 'small');
    }
    await card(bannerId).click();
    await checkDetail(bannerId);
    await page.reload();
    await checkDetail(bannerId);
    assert.equal(await element('#preview').getAttribute('alt'), 'GSMLG.DEV');
    assert.match(await element('#rights').textContent(), /GSMLG\.DEV for display and download only/);
    assert.equal(await element('#variant').isVisible(), false);
    assert.equal(await element('#background').inputValue(), 'checker');
    for (const backdrop of ['white', 'dark', 'theme', 'checker']) {
      await choose('#background', backdrop);
      for (const theme of ['moonlight', 'ocean', 'forest', 'sunshine']) {
        await choose('#theme', theme);
        assert.equal(await element('html').getAttribute('data-theme'), theme);
        assert.equal(await element('#canvas').getAttribute('data-backdrop'), backdrop);
      }
    }
    await checkSource(banner.assets[0], revision, true);
    await element('#code summary').click();
    for (const width of [320, 640, 1200, 2000]) {
      await choose('#scale', String(width));
      const box = await element('#preview').boundingBox();
      assert.equal(box.width, width);
      assert.equal(box.height, width / 5);
      await fit(320);
    }
    await choose('#scale', '0');
    const box = await element('#preview').boundingBox();
    assert.ok(box.width <= 320 && Math.abs(box.width / 5 - box.height) < 1);
    await element('#owner-link').click();
    await checkDetail(devId);

    await page.goto(site(''));
    await navigation.getByRole('link', {name:'Artwork'}).click();
    await card(bannerId).waitFor();
    assert.equal(page.url().split('?')[0], site('artwork'));
    assert.equal(await element('#results [data-entry]').count(), artwork.length);
    await checkPage();
    await choose('#kind', 'banner');
    await choose('#owner', 'gsmlg-dev');
    await element('#search').fill('GSMLG.DEV');
    await card(bannerId).click();
    await checkDetail(bannerId);
    await checkSource(banner.assets[0], revision);
    await element('#back').click();
    await element('#library').waitFor();
    assert.ok(await card(bannerId).isVisible());
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    console.log('Verified offline galleries for ' + brands.length + ' brands, ' +
      artwork.length + ' original artwork(s) and ' + assets.length + ' SVG references.');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
