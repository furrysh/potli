// Walk every Potli screen and screenshot it. Usage: node tour.cjs <url> <outdir> [light|dark] [en|hi|mr|bn]
const {chromium} = require('playwright');
const fs = require('fs');
const [url, out, mode = 'light', lang = 'en'] = process.argv.slice(2);
fs.mkdirSync(out, {recursive: true});
const cat = {};
if (lang !== 'en') {
  const src = fs.readFileSync(require('path').join(__dirname, '../../src/i18n', `${lang}.ts`), 'utf8');
  for (const m of src.matchAll(/^\s*("(?:[^"\\]|\\.)*"):\s*("(?:[^"\\]|\\.)*"),?\s*$/gm)) cat[JSON.parse(m[1])] = JSON.parse(m[2]);
}
const T = s => cat[s] || s;
const report = {small: {}, contrast: {}, targets: {}, overflow: {}, errors: []};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: mode, bypassCSP: true, locale: 'en-IN'});
  await ctx.addInitScript(l => { try { if (!localStorage.getItem('potli-lang')) localStorage.setItem('potli-lang', l); } catch {} }, lang);
  const page = await ctx.newPage();
  page.on('pageerror', e => report.errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text().slice(0, 200)); });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const {authenticatorId} = await cdp.send('WebAuthn.addVirtualAuthenticator', {options: {protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: true, automaticPresenceSimulation: true}});
  const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const add = (o, k, n) => (o[k] ??= []).includes(n) || o[k].push(n);
  const shot = async n => {
    await page.waitForTimeout(500);
    await page.screenshot({path: `${out}/${n}.png`, fullPage: true});
    const r = await page.evaluate(() => {
      const small = [], targets = [], overflow = [];
      const vis = el => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width && b.height && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden=true]'); };
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const t = w.currentNode.textContent.trim(); if (!t) continue;
        const el = w.currentNode.parentElement; if (!vis(el)) continue;
        const cs = getComputedStyle(el);
        if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath.includes('inset(50%')) continue;
        if (parseFloat(cs.fontSize) < 18) small.push(`${cs.fontSize} "${t.slice(0, 40)}"`);
        if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible' && el.clientWidth) overflow.push(`clipped "${t.slice(0, 40)}"`);
      }
      for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=switch], [role=radio], [role=tab], [role=checkbox], [role=link]')) {
        if (!vis(el)) continue;
        const b = el.getBoundingClientRect();
        if (el.type === 'hidden') continue;
        if ((b.width < 48 || b.height < 48) && !(el.tagName === 'INPUT' && ['radio', 'checkbox'].includes(el.type))) {
          const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().slice(0, 40);
          targets.push(`${Math.round(b.width)}x${Math.round(b.height)} ${el.tagName.toLowerCase()} "${name}"`);
        }
      }
      if (document.documentElement.scrollWidth > innerWidth + 1) overflow.push(`PAGE scrolls sideways (${document.documentElement.scrollWidth}px)`);
      return {small: [...new Set(small)], targets: [...new Set(targets)], overflow: [...new Set(overflow)]};
    });
    for (const k of ['small', 'targets', 'overflow']) for (const x of r[k]) add(report[k], x, n);
    await page.addScriptTag({content: axe}).catch(() => {});
    const res = await page.evaluate(async () => (await window.axe.run(document, {runOnly: ['color-contrast']})).violations.flatMap(v => v.nodes.map(x => x.target.join(' ') + ' :: ' + x.any.map(a => a.message).join('').slice(0, 140)))).catch(e => ['axe failed ' + e.message]);
    for (const x of res) add(report.contrast, x, n);
  };
  const btn = (name, exact) => page.getByRole('button', {name: T(name), exact}).first();
  const step = async (label, fn) => { try { await fn(); } catch (e) { report.errors.push(`STEP ${label}: ${e.message.split('\n')[0]}`); } };
  await page.goto(url);
  await page.waitForTimeout(300); await shot('01-splash');
  await btn('Start a new family Potli').waitFor({timeout: 15000});
  await shot('02-welcome');
  await step('join', async () => {
    await btn("Join my family's Potli").click(); await shot('03-join');
    await btn('Back').click();
  });
  await btn('Start a new family Potli').click();
  await page.getByLabel(T('Your name')).first().fill('Asha');
  await page.getByLabel(T('Family name')).first().fill('Sharma family');
  await shot('04-about-you');
  await btn('Next').click();
  await page.getByLabel(T('Your password')).first().fill('lotus kettle');
  await shot('05-password-short');
  await page.getByLabel(T('Your password')).first().fill('lotus kettle rain mango');
  await btn('Next').click();
  await btn('Turn on fingerprint unlock').waitFor({timeout: 40000});
  await shot('06-fingerprint');
  await btn('Turn on fingerprint unlock').click();
  await page.waitForTimeout(1500);
  await shot('09-home-empty');
  await page.getByText(T('Settings'), {exact: true}).first().click();
  await shot('20-settings');
  await page.getByText(T('Advanced settings'), {exact: true}).first().click();
  await step('examples', async () => { await btn('Add made-up examples').click(); await page.waitForTimeout(1500); });
  await shot('20b-settings-advanced');
  await step('bin', async () => { await btn('Bin').click(); await shot('22-bin'); await btn('Back').click(); });
  await step('about', async () => { await btn('About Potli').click(); await shot('23-about'); await btn('Back').click(); });
  await step('erase', async () => {
    await page.getByText(T('Advanced settings'), {exact: true}).first().click();
    const e = page.getByRole('button', {name: new RegExp('^' + T('Erase Potli from this phone'))}).first();
    await e.scrollIntoViewIfNeeded(); await e.click(); await shot('24-erase-dialog'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  });
  await btn('Back').click();
  await page.waitForTimeout(700);
  await shot('10-home');
  await step('coming', async () => { const o = page.getByRole('button', {name: T('Open'), exact: true}).first(); if (await o.count()) { await o.click(); await shot('10b-coming-up-open'); await btn('Back').click(); } else report.errors.push('no Coming up banner on Home'); });
  await step('search', async () => {
    await page.getByRole('searchbox').fill('sbi'); await shot('11-search');
    await page.getByRole('searchbox').fill('insurance'); await shot('12-kind-search');
    await page.getByRole('searchbox').fill('card');
    await page.getByText(/debit card/i).first().click();
    await page.waitForTimeout(500); await shot('13-entry');
    await page.getByRole('button', {name: new RegExp(T('Show'))}).first().click(); await shot('14-entry-shown');
    await btn('Back').click(); await page.getByRole('searchbox').fill('');
  });
  await step('add', async () => {
    await page.getByText(T('Add something new'), {exact: true}).first().click({force: true}); await shot('30-add-type');
    await page.getByText(T('Card PIN')).first().click(); await shot('31-add-card');
    await btn('Back').click(); await btn('Back').click().catch(() => {});
  });
  await step('register', async () => {
    await page.getByText(T('Family Potli'), {exact: true}).first().click(); await shot('40-register');
    const p = page.getByRole('button', {name: /large-print|बड़े|मोठ|বড়/i}).first();
    if (await p.count()) { await p.scrollIntoViewIfNeeded(); await shot('40b-register-print-button'); await p.click(); await shot('43-print-list'); await page.emulateMedia({media: 'print'}); await page.screenshot({path: `${out}/43b-print-media.png`, fullPage: true}); await page.emulateMedia({media: 'screen'}); await btn('Back').click(); }
    else report.errors.push('no print button found on register');
    // The "If something happens to me" note: the person's own one opens as the four questions.
    await page.getByText(T('If something happens to me'), {exact: true}).first().click(); await shot('44-note-empty');
    const box = page.getByRole('textbox').first(); await box.fill('Ravi (son), then the SBI branch'); await shot('44b-note-typed');
    await btn('Save the note').click(); await page.waitForTimeout(800); await shot('44c-note-saved');
    await btn('Back').click();
    await btn('Back').click();
  });
  await step('family', async () => {
    await page.getByText(T('Family and phones'), {exact: true}).first().click(); await shot('41-family');
    await btn('Add a phone or laptop').click(); await shot('42-add-phone'); await btn('Back').click(); await btn('Back').click();
  });
  await step('lock', async () => {
    await cdp.send('WebAuthn.removeVirtualAuthenticator', {authenticatorId});
    await btn('Lock').click(); await page.waitForTimeout(1500); await shot('50-lock');
    await page.getByText(T('Use my password instead')).first().click({timeout: 5000}).catch(() => {}); await page.waitForTimeout(600); await shot('50b-lock-password');
    await page.getByLabel(T('Your password')).first().fill('wrong words here');
    await page.keyboard.press('Enter'); await page.waitForTimeout(3000); await shot('51-lock-wrong');
  });
  fs.writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})().catch(e => { fs.writeFileSync(`${out}/report.json`, JSON.stringify({...report, fatal: e.message}, null, 1)); console.error('FAIL', e.message, JSON.stringify(report.errors)); process.exit(1); });
