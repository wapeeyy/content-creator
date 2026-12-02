// Education posts: ORBIT Report sections from the live site with NO coin name / ticker and blurred wallets.
// usage: ORBIT_OWNER_KEY=... node edu_capture.cjs <outDir> <CA> [tag]
const { chromium, devices } = require('playwright');
const fs = require('fs');
const [outDir, ca, tag = 'x'] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.addInitScript((k) => {
    localStorage.setItem('orbit.install.dismissed', '1');
    localStorage.setItem('orbit.key.v1', k);
    localStorage.removeItem('orbit.demo.v1');
  }, process.env.ORBIT_OWNER_KEY);
  const p = await c.newPage();
  await p.goto('https://www.orbitonsol.com/?ca=' + ca, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.chart-wrap canvas', { timeout: 90000 });
  await p.waitForTimeout(6000);
  await p.locator('.coin-bar button', { hasText: /^Info$/ }).click();
  await p.waitForTimeout(25000); // report, holders, rug check, dev wallet
  // remove the coin's identity and blur every wallet / contract address
  const meta = await p.evaluate(() => {
    const sym = (document.querySelector('.token-head .sym')?.textContent || '').replace('$', '').trim();
    const name = (document.querySelector('.token-head h2')?.childNodes[0]?.textContent || '').trim();
    const css = document.createElement('style');
    css.textContent = `
      .token-head, .coin-strip, .coin-bar, .install, .sticky-cta { display: none !important; }
      .linkish, code, .ca, .short, .full, .wallet, .addr, .mono-addr, .excluded a, .devpanel button, .whales button, .dev-wallet-addr { filter: blur(6px) !important; }
      .flag { filter: none !important; }`;
    document.head.appendChild(css);
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const kill = [sym, '$' + sym, name].filter((x) => x && x.length > 1);
    for (let n = walk.nextNode(); n; n = walk.nextNode())
      for (const k of kill) if (n.nodeValue.includes(k)) n.nodeValue = n.nodeValue.split(k).join('this coin');
    const h = document.querySelector('.alert strong')?.textContent || '';
    return { sym, name, top10: h };
  });
  const shot = async (sel, name) => {
    const el = p.locator(sel).first();
    if (!(await el.count())) return console.log('missing', sel);
    await el.scrollIntoViewIfNeeded();
    await p.waitForTimeout(500);
    await el.screenshot({ path: `${outDir}/${tag}-${name}.png` });
    console.log('saved', name);
  };
  await shot('.card.report', 'report');
  await shot('section.card:has(h3:text-is("Top holders"))', 'holders');
  await shot('.card.safety', 'safety');
  await shot('.rugcheck', 'rug');
  await shot('.devpanel', 'dev');
  const info = await p.evaluate(() => ({
    score: document.querySelector('.report .score')?.textContent?.trim(),
    findings: [...document.querySelectorAll('.report .findings li')].map((x) => x.textContent.trim()).slice(0, 8),
    badges: [...document.querySelectorAll('.badges .badge')].map((x) => x.textContent.trim()),
    rug: document.querySelector('.rugcheck')?.innerText.replace(/\n+/g, ' | ').slice(0, 300),
    dev: document.querySelector('.devpanel')?.innerText.replace(/\n+/g, ' | ').slice(0, 200),
  }));
  console.log(JSON.stringify({ ...meta, ...info }));
  // chart with only the dev wallet layer (and EMA) on
  await p.evaluate(() => [...document.querySelectorAll('.coin-bar button')].find((x) => x.textContent.trim() === 'Chart')?.click());
  await p.waitForTimeout(6000);
  await p.evaluate(() => {
    const css = document.createElement('style');
    css.textContent = '.token-head, .coin-strip, .coin-bar, .install { display: none !important; } .devpanel button { filter: blur(6px) !important; }';
    document.head.appendChild(css);
  });
  for (const name of ['Structure', 'S/R zones', 'Volume profile', 'Whales', 'Fib', 'RSI', 'My demo']) {
    const btn = p.locator('.layers button', { hasText: name }).first();
    if ((await btn.count()) && (await btn.getAttribute('class'))?.includes('on')) await btn.click();
  }
  const dev = p.locator('.layers button', { hasText: 'Dev wallet' }).first();
  if ((await dev.count()) && !(await dev.getAttribute('class'))?.includes('on')) await dev.click();
  await p.waitForTimeout(3000);
  await shot('.chart-wrap', 'chart-dev');
  await shot('.devpanel', 'dev');
  await b.close();
})();
