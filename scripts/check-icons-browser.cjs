// Explicit browser gate; not automatically imported by the Bun unit runner.
const {chromium}=require('playwright');
const {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

async function main(){
  const root=resolve(__dirname,'..');
  const entry=resolve(root,'_site/icons/index.html');
  if(!existsSync(entry))throw new Error('Build the atlas with bun run build:pages first');
  const evidence=resolve(root,'_site/icons/evidence');mkdirSync(evidence,{recursive:true});
  const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/lib/chromium/chromium')?'/usr/lib/chromium/chromium':undefined);
  const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
  const errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',request=>{if(/^https?:/.test(request.url()))network.push(request.url())});
  const checks=[];
  try{
    await page.goto(pathToFileURL(resolve(root, '_site/index.html')).href);
    const nav = page.getByRole('navigation', {name:'Duskmoon Design'});
    async function checkGalleryLinks(prefix, theme) {
      for (const name of ['Brands', 'Artwork']) {
        assert.equal(await nav.getByRole('link', {name}).getAttribute('href'),
          prefix + name.toLowerCase() + '/index.html?theme=' + theme);
      }
    }
    await page.setViewportSize({width:320,height:844});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('[data-theme-choice="moonlight"]').click();
    await checkGalleryLinks('', 'moonlight');
    const {version} = require('../package.json');
    assert.ok((await page.locator('footer').innerText()).includes('DuskMoon Design Tokens v' + version + ' ·'));
    checks.push('token gallery displays the package version');
    await nav.getByRole('link', {name:'Icons'}).click();
    assert.equal(page.url(), pathToFileURL(entry).href + '?theme=moonlight');
    assert.equal(await page.locator('#theme').inputValue(),'moonlight');
    assert.equal(await page.locator('#tokens').getAttribute('href'),'../index.html?theme=moonlight');
    await checkGalleryLinks('../', 'moonlight');
    checks.push('Tokens, Icons, Brands and Artwork links preserve the selected theme');
    const {revision, registry, brands} = JSON.parse(await page.locator('#atlas-data').textContent());
    assert.match(revision, /^(main|[a-f0-9]{40})$/);
    const licenseURL = 'https://creativecommons.org/licenses/by-nc-nd/4.0/';
    assert.equal(await page.locator('.hero [data-ui-license]').getAttribute('href'), licenseURL);
    const originals = new Set();
    for (const icon of Object.values(registry.icons)) {
      for (const {source, svg} of Object.values(icon.variants)) {
        assert.match(source, /^icons\/(ui|brands)\/[a-z0-9_-]+\/[a-z0-9.-]+\.svg$/);
        assert.equal(svg, readFileSync(resolve(root, source), 'utf8'), source);
        assert.ok(!originals.has(source), 'Repeated SVG source: ' + source);
        originals.add(source);
      }
    }
    const svgFiles = readdirSync(resolve(root, 'icons'), {recursive:true})
      .filter(path => path.endsWith('.svg')).map(path => 'icons/' + path.replaceAll('\\','/'));
    assert.deepEqual(originals, new Set(svgFiles));
    checks.push('all ' + originals.size + ' embedded originals match distinct source SVG files');
    async function checkSource(path) {
      const ui = path.startsWith('icons/ui/');
      assert.equal(await page.locator('#ui-notice').isVisible(), ui);
      assert.equal(await page.locator('#brand-notice').isVisible(), !ui);
      if (ui) {
        assert.equal(await page.locator('#ui-notice a').getAttribute('href'), licenseURL);
        assert.equal(await page.locator('#ui-credit').textContent(), registry.uiArtworkLicense.credit);
      }
      assert.equal(await page.locator('#source-link').getAttribute('href'),
        'https://github.com/duskmoon-dev/design/blob/' + revision + '/' + path);
      assert.equal(await page.locator('#source-svg').textContent(), readFileSync(resolve(root, path),'utf8'));
    }
    const ui = Object.values(registry.icons).filter(icon => icon.id.startsWith('ui:'));
    const uiCount = ui.length;
    const variantCount = ui.reduce((total, icon) => total + Object.keys(icon.variants).length, 0);
    assert.equal(await page.locator('.card').count(), uiCount);
    assert.equal(await page.locator('#ui-count').textContent(), String(uiCount));
    assert.equal(await page.locator('#variant-count').textContent(), String(variantCount));
    checks.push(uiCount + ' UI definitions render');
    await page.locator('#rtl').click();
    for (const [name, label] of [['enable', '启用'], ['disable', '禁用']]) {
      const role = 'action.' + name;
      assert.deepEqual(registry.roles[role], {target:'ui:' + name, variant:'outline', direction:'none'});
      for (const query of [label, role]) {
        await page.locator('#search').fill(query);
        assert.equal(await page.locator('.card').count(), 1);
        assert.equal(await page.locator('.card').getAttribute('aria-label'), 'Inspect ui:' + name);
      }
      const example = page.locator('[data-role="' + role + '"]');
      assert.equal(await example.locator('svg').evaluate(el => getComputedStyle(el).transform), 'none');
      await example.click();
      await checkSource('icons/ui/actions/' + name + '.outline.svg');
      await page.getByRole('button', {name:'solid', exact:true}).click();
      await checkSource('icons/ui/actions/' + name + '.solid.svg');
      await page.keyboard.press('Escape');
    }
    await page.locator('#rtl').click();
    checks.push('enable and disable keep distinct target actions, SVGs and orientation in RTL');
    for(const [query,id]of [['mdi:magnify','ui:search'],['attachment.remove','ui:close'],['queue.confirm-edit','ui:check']]){
      await page.locator('#search').fill(query);
      assert.equal(await page.locator('.card').count(),1);
      assert.equal(await page.locator('.card').getAttribute('aria-label'),'Inspect '+id);
    }
    checks.push('canonical, role and legacy-name search');
    await page.locator('#search').fill('no-such-icon-837283');
    assert.equal(await page.locator('.card').count(),0);assert.equal(await page.locator('#empty').isVisible(),true);
    await page.locator('#search').fill('');
    await page.locator('[aria-label="Inspect ui:star"]').click();
    assert.equal(await page.locator('#inspector').isVisible(),true);
    assert.equal(await page.locator('#preview-options').isVisible(),false);
    await checkSource('icons/ui/chat_media/star.outline.svg');
    await page.locator('#preview-variants button').filter({hasText:/^solid$/}).click();
    assert.equal(await page.locator('#specimens svg').first().getAttribute('fill'),'currentColor');
    await checkSource('icons/ui/chat_media/star.solid.svg');
    const downloadPromise=page.waitForEvent('download');await page.locator('#download-svg').click();
    const download=await downloadPromise;assert.equal(download.suggestedFilename(),'ui-star.solid.svg');
    assert.deepEqual(readFileSync(await download.path()),readFileSync(resolve(root,'icons/ui/chat_media/star.solid.svg')));
    checks.push('variant-specific original SVG links, displayed source and byte-for-byte download');
    await page.keyboard.press('Escape');assert.equal(await page.locator('#inspector').isVisible(),false);
    assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Inspect ui:star');
    checks.push('solid/outline inspection, SVG download and modal focus restoration');
    await page.locator('#rtl').click();
    assert.match(await page.locator('[data-role="navigation.back"] svg').evaluate(x=>getComputedStyle(x).transform),/matrix\(-1/);
    assert.equal(await page.locator('[aria-label="Inspect ui:arrow-left"] svg').evaluate(x=>getComputedStyle(x).transform),'none');
    checks.push('logical navigation mirrors in RTL while physical arrows do not');
    await page.locator('#rtl').click();
    for(const theme of ['sunshine','moonlight','forest','ocean']){
      await page.locator('#theme').selectOption(theme);
      await checkGalleryLinks('../', theme);
      assert.ok((await page.locator('body').evaluate(x=>getComputedStyle(x).color)).startsWith('rgb'));
      assert.equal(await page.locator('.card svg').count(),uiCount);
    }
    checks.push('all four token themes render');
    await page.locator('#theme').selectOption('sunshine');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({path:resolve(evidence,'atlas-desktop.png'),fullPage:true});
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert.ok(overflow<=1,'Unexpected horizontal overflow at '+width+': '+overflow);
    }
    await page.screenshot({path:resolve(evidence,'atlas-mobile.png'),fullPage:true});
    checks.push('390px and 320px layouts have no horizontal overflow');
    await page.locator('#collection').selectOption('brand-assets');
    assert.equal(await page.locator('#variant').inputValue(), 'mark');
    await page.locator('[aria-label="Inspect brand:duskmoon-lockup"]').click();
    await page.locator('#preview-variants button').filter({hasText:/^reversed$/}).click();
    await checkSource('icons/brands/duskmoon/lockup.reversed.svg');
    checks.push('UI downloads display attribution and CC BY-NC-ND 4.0 while brand drafts show separate terms');
    assert.equal(await page.locator('#specimens').getAttribute('data-paint'),'reversed');
    assert.equal(await page.locator('#preview-circle').isVisible(),false);
    assert.ok(await page.locator('#inspector').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.locator('#close-dialog').click();
    checks.push('brand lockup variant and source fit a 320px inspector');
    await page.locator('[aria-label="Inspect brand:gsmlg-dev"]').click();
    const specimens = page.locator('#specimens');
    for (const variant of ['mark', 'small']) {
      await page.locator('#preview-variants').getByRole('button', {name:variant,exact:true}).click();
      await checkSource(registry.icons['brand:gsmlg-dev'].variants[variant].source);
      assert.deepEqual(await specimens.locator('svg').evaluateAll(nodes => nodes.map(node =>
        node.getBoundingClientRect().width)), [16,20,24,32,64,96,128]);
    }
    for (const background of ['white','dark','checker','theme','auto']) {
      await page.locator('#preview-background').selectOption(background);
      assert.equal(await specimens.getAttribute('data-background'), background);
      assert.equal(await page.locator('#theme').inputValue(), 'sunshine');
    }
    await page.locator('#preview-circle').click();
    assert.equal(await specimens.locator('.glyph').first().evaluate(el => getComputedStyle(el).borderRadius), '50%');
    assert.ok(await page.locator('#inspector').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    await page.keyboard.press('Escape');
    checks.push('brand marks and small masters support 16–128px previews, independent backgrounds and circular crop');
    await page.setViewportSize({width:1440,height:1000});
    const markIds = brands.map(brand => brand.assets.mark);
    const assetIds = brands.flatMap(brand => Object.values(brand.assets));
    for (const id of ['backplane','duskmoon','gsmlg','sanctum','secrethub','sigma','synapsis','web-terminal',
                      'gsmlg-dev','gao-os','yellow-dog','agent-note','gaosense','fornacast']) {
      assert.ok(markIds.includes('brand:' + id), 'Missing brand mark: ' + id);
    }
    assert.equal(await page.locator('#brand-count').textContent(), String(markIds.length));
    const renderedIds = () => page.locator('.card').evaluateAll(cards =>
      cards.map(card => card.getAttribute('aria-label').slice('Inspect '.length)).sort());
    await page.locator('#collection').selectOption('brand');
    assert.deepEqual(await renderedIds(), markIds.sort());
    await page.screenshot({path:resolve(evidence,'brand-marks.png'),fullPage:true});
    await page.locator('#collection').selectOption('brand-assets');
    assert.deepEqual(await renderedIds(), assetIds.sort());
    checks.push(markIds.length + ' brand marks and ' + assetIds.length + ' independently addressable brand assets');
    const retina=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:2});
    await retina.goto(pathToFileURL(entry).href);
    assert.equal(await retina.evaluate(()=>devicePixelRatio),2);
    assert.equal(await retina.locator('.card svg').count(),uiCount);
    assert.equal(await retina.locator('[aria-label="Inspect ui:search"] svg').evaluate(x=>x.getBoundingClientRect().width),24);
    await retina.screenshot({path:resolve(evidence,'atlas-retina.png')});await retina.close();
    checks.push('2x pixel density preserves the 24px layout contract');
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    checks.push('no page errors or network dependencies');
    writeFileSync(resolve(evidence,'browser-report.json'),JSON.stringify({browser:await browser.version(),checks,errors,network,screenshots:['atlas-desktop.png','atlas-mobile.png','brand-marks.png','atlas-retina.png']},null,2)+'\n');
    console.log(JSON.stringify({passed:checks.length,checks},null,2));
  }finally{await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
