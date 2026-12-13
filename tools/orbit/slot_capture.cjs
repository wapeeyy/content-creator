// X post slots: real ORBIT screens (live site, owner Ultra code) with the capture time on the image.
// usage: ORBIT_OWNER_KEY=... node slot_capture.cjs <outDir> <job>
//   table-volume | table-new | table-txns1h          4-coin list + each coin's Quick safety check
//   coin-full:<pick> | coin-short:<pick> | coin-fulldev:<pick> | coin-redflag
//   pick = volume1 | volume2 | volume-any | active1h | ca=<CA>
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const [outDir, job] = process.argv.slice(2);
const KEY = process.env.ORBIT_OWNER_KEY;
const SITE = 'https://www.orbitonsol.com/';
const MAJORS = new Set(['SOL', 'WSOL', 'USDC', 'USDT', 'USD1', 'PYUSD', 'USDS', 'USDG', 'JITOSOL', 'MSOL', 'BSOL', 'JUPSOL', 'INF', 'CBBTC', 'WBTC', 'WETH', 'ETH', 'JUP', 'JTO', 'RAY', 'ORCA', 'EURC', 'FDUSD', 'SYRUPUSDC', 'JLP',
  // bridged / wrapped big coins (not Solana memecoins)
  'ZEC', 'BTC', 'XBTC', 'TBTC', 'ZBTC', 'XRP', 'DOGE', 'SUI', 'HYPE', 'BNB', 'LINK', 'AVAX', 'TRX', 'TON', 'LTC', 'BCH', 'ADA', 'DOT', 'XLM', 'PAXG', 'XAUT', 'WBNB']);
const nowMyt = () =>
  new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }).replace(',', '');
const log = (...a) => console.log('[slot]', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });

async function ctx(b, mobile) {
  const c = await b.newContext({ ...(mobile ? devices['iPhone 13'] : { viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 2 }), timezoneId: 'Asia/Kuala_Lumpur' });
  await c.addInitScript((k) => {
    localStorage.setItem('orbit.install.dismissed', String(Date.now()));
    localStorage.setItem('orbit.key.v1', k);
  }, KEY);
  return c;
}

/** Market list: rows as ORBIT shows them, plus CA / 1h txns from the same GeckoTerminal data the page loads */
async function openList(b, list, sort) {
  const c = await ctx(b, false);
  const p = await c.newPage();
  const data = new Map();
  p.on('response', async (r) => {
    const u = r.url();
    if (!/geckoterminal\.com\/api\/v2\/networks\/solana\/|\/api\/pairs\?/.test(u)) return;
    try {
      const j = await r.json();
      const inc = new Map((j.included || []).map((x) => [x.id, x]));
      for (const d of j.data || []) {
        const tok = inc.get(d.relationships.base_token.data.id);
        const sym = tok?.attributes.symbol ?? d.attributes.name.split(' / ')[0];
        const t = d.attributes.transactions || {};
        const dexId = d.relationships.dex?.data?.id;
        const dexName = inc.get(dexId)?.attributes.name ?? dexId;
        data.set(`${sym}|${d.attributes.name}|${dexName}`, {
          ca: tok?.attributes.address ?? d.relationships.base_token.data.id.replace(/^solana_/, ''),
          sym,
          tx1: (t.h1?.buys ?? 0) + (t.h1?.sells ?? 0),
          tx24: (t.h24?.buys ?? 0) + (t.h24?.sells ?? 0),
          vol24: Number(d.attributes.volume_usd?.h24 ?? 0),
          liq: Number(d.attributes.reserve_in_usd ?? 0),
        });
      }
    } catch {}
  });
  await p.goto(SITE, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.m-lists button', { timeout: 60000 });
  await p.locator('.m-lists button', { hasText: list }).click();
  await p.waitForSelector('.m-row:not(.m-head)', { timeout: 60000 });
  await p.waitForTimeout(4000);
  if (sort) {
    const has = await p.locator(`#market-sort option[value="${sort}"]`).count();
    const use = has ? sort : sort === 'tx1' ? 'tx' : sort;
    if (!has) log(`sort ${sort} not live yet, using ${use}`);
    await p.selectOption('#market-sort', use);
    await p.waitForTimeout(1200);
  }
  const collect = async () => {
    // rows in screen order; majors (SOL, stables, LSTs) are skipped
    const rows = await p.evaluate(() =>
      [...document.querySelectorAll('.m-row:not(.m-head)')].map((r, i) => ({
        i,
        sym: r.querySelector('.m-name b')?.textContent.trim(),
        pairQuote: (r.querySelector('.m-name small')?.textContent || '').split('·')[0].trim(),
        dex: ((r.querySelector('.m-name small')?.textContent || '').split('·')[1] || '').replace('NEW', '').trim(),
        // liquidity as shown in this row (a same-ticker junk pool can't borrow the real pool's numbers)
        shownLiq: (() => {
          const m = (r.querySelector('.m-liq')?.textContent || '').replace(/Liq|[$,\s]/g, '').match(/^([\d.]+)([KMB]?)/i);
          return m ? Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : 0;
        })(),
      })),
    );
    for (const r of rows) {
      const hit = [...data.values()].find((d) => d.sym === r.sym && [...data.keys()].some((k) => k.startsWith(r.sym + '|')));
      const k = [...data.keys()].find((k) => k === `${r.sym}|${r.sym} / ${r.pairQuote}|${r.dex}`) || [...data.keys()].find((k) => k.startsWith(`${r.sym}|${r.sym} / ${r.pairQuote}|`)) || [...data.keys()].find((k) => k.startsWith(r.sym + '|'));
      Object.assign(r, k ? data.get(k) : hit || {});
    }
    // skip majors / stables (and look-alike tickers) and dead pools with no liquidity (wash-traded volume)
    const ascii = (x) => x.normalize('NFKD').replace(/[^\x20-\x7e]/g, '?').toUpperCase();
    const ok = (r) => r.sym && r.ca && !MAJORS.has(r.sym.toUpperCase()) && !/\?/.test(ascii(r.sym)) && (r.liq ?? 0) >= 20000 && r.shownLiq >= 20000;
    const seen = new Set();
    return rows.filter((r) => ok(r) && !seen.has(r.ca) && seen.add(r.ca));
  };
  let rows = await collect();
  // the 4 coins must be real: load more pages when wash-traded / major pools filled the first ones
  for (let i = 0; i < 3 && rows.length < 6; i++) {
    const more = p.locator('button', { hasText: 'Load more pairs' }).first();
    if (!(await more.count())) break;
    await more.click();
    await p.waitForTimeout(5000);
    if (sort) {
      await p.selectOption('#market-sort', 'default');
      await p.selectOption('#market-sort', (await p.locator(`#market-sort option[value="${sort}"]`).count()) ? sort : 'tx');
      await p.waitForTimeout(1000);
    }
    rows = await collect();
  }
  return { c, p, rows };
}

async function shotList(p, keep, file) {
  // the list is live and re-sorts while coins are checked: find the rows again by ticker + quote + dex, not by position
  await p.evaluate((want) => {
    const all = [...document.querySelectorAll('.m-row:not(.m-head)')];
    const key = (r) => {
      const small = (r.querySelector('.m-name small')?.textContent || '').split('·');
      return [r.querySelector('.m-name b')?.textContent.trim(), (small[0] || '').trim(), (small[1] || '').replace('NEW', '').trim()].join('|');
    };
    const show = new Set();
    for (const w of want) {
      const hit = all.find((r) => !show.has(r) && key(r) === w);
      if (hit) show.add(hit);
    }
    all.forEach((r) => (r.style.display = show.has(r) ? '' : 'none'));
    document.querySelectorAll('.install, .sticky-cta, .trial-strip, .m-more, .m-load-more').forEach((x) => (x.style.display = 'none'));
  }, keep.map((r) => [r.sym, r.pairQuote, r.dex].join('|')));
  await p.waitForTimeout(600);
  const box = await p.evaluate(() => {
    const a = document.querySelector('.m-status') || document.querySelector('.m-table');
    const z = document.querySelector('.m-table');
    const t = a.getBoundingClientRect().top + scrollY;
    const r = z.getBoundingClientRect();
    return { x: r.left, y: t - 8, width: r.width, height: r.bottom + scrollY - t + 16 };
  });
  await p.screenshot({ path: file, clip: box, fullPage: true });
}

/** Coin page on a phone, Info view loaded (report, safety, rug check, holders, dev wallet) */
async function openCoin(b, ca) {
  const c = await ctx(b, true);
  const p = await c.newPage();
  await p.goto(SITE + '?ca=' + ca, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.token-head', { timeout: 90000, state: 'attached' });
  await p.waitForTimeout(3000);
  await p.evaluate(() => [...document.querySelectorAll('.coin-bar button')].find((x) => x.textContent.trim() === 'Info')?.click());
  await p.waitForSelector('.token-head', { timeout: 30000 });
  for (let i = 0; i < 40; i++) {
    await sleep(2000);
    const busy = await p.evaluate(() => {
      const s = document.querySelector('.card.safety');
      const r = document.querySelector('.card.report .score');
      return !s || /Checking/.test(s.innerText) || !r || /Checking|Loading/.test(document.querySelector('.rugcheck')?.innerText || '');
    });
    if (!busy && i > 6) break;
  }
  await p.evaluate(() => document.querySelectorAll('.install, .sticky-cta, .demo-box, .card.trade, .coin-bar').forEach((x) => (x.style.display = 'none')));
  const info = await p.evaluate(() => {
    const t = (s) => document.querySelector(s)?.innerText.replace(/\n+/g, ' | ').trim() || null;
    return {
      sym: document.querySelector('.token-head .sym')?.textContent.trim(),
      name: document.querySelector('.token-head h2')?.childNodes[0]?.textContent.trim(),
      stats: t('section.card.token .stats'),
      score: t('.card.report .score'),
      report: t('.card.report'),
      safety: t('.card.safety'),
      rug: t('.rugcheck'),
      holders: t('section.card:has(h3)') && [...document.querySelectorAll('section.card')].find((x) => /Top holders/.test(x.innerText))?.innerText.replace(/\n+/g, ' | ').slice(0, 600),
      dev: t('.devpanel'),
    };
  });
  return { c, p, info };
}

const box = (p, sel) =>
  p.evaluate((sel) => {
    const e = [...document.querySelectorAll(sel)].find((x) => x.offsetParent);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: 0, y: r.top + scrollY, w: r.width, b: r.bottom + scrollY };
  }, sel);

async function shotEls(p, sels, file) {
  const parts = [];
  for (const s of sels) {
    const el = p.locator(s).first();
    if (!(await el.count())) {
      log('missing', s);
      continue;
    }
    await el.scrollIntoViewIfNeeded();
    // wait until the page stops moving (cards above can still grow), then cut the element out of the full page
    let a = null;
    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(700);
      const n = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        return { x: r.left, y: r.top + scrollY, width: r.width, height: r.height };
      });
      if (a && Math.abs(a.y - n.y) < 1 && Math.abs(a.height - n.height) < 1) break;
      a = n;
    }
    const f = `${file}-${parts.length}.png`;
    await p.screenshot({ path: f, fullPage: true, clip: a });
    parts.push(f);
  }
  return parts;
}

async function fullCoin(p, file) {
  const top = await box(p, 'section.card.token');
  const ends = [];
  for (const s of ['.card.report', '.card.safety', '.rugcheck', '.devpanel', '.card.insiders']) {
    const bx = await box(p, s);
    if (bx) ends.push(bx.b);
  }
  const holders = await p.evaluate(() => {
    const e = [...document.querySelectorAll('section.card')].find((x) => /Top holders/.test(x.innerText));
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return r.bottom + scrollY;
  });
  if (holders) ends.push(holders);
  const bottom = Math.max(...ends);
  await p.screenshot({ path: file, fullPage: true, clip: { x: 0, y: Math.max(0, top.y - 10), width: 390, height: bottom - top.y + 24 } });
}

async function chartDev(p, file) {
  await p.evaluate(() => [...document.querySelectorAll('.coin-bar button')].find((x) => x.textContent.trim() === 'Chart')?.click());
  await p.waitForTimeout(7000);
  for (const name of ['Structure', 'S/R zones', 'Volume profile', 'Whales', 'Fib', 'RSI', 'My demo']) {
    const btn = p.locator('.layers button', { hasText: name }).first();
    if ((await btn.count()) && (await btn.getAttribute('class'))?.includes('on')) await btn.click();
  }
  const dev = p.locator('.layers button', { hasText: 'Dev wallet' }).first();
  if ((await dev.count()) && !(await dev.getAttribute('class'))?.includes('on')) await dev.click();
  await p.waitForTimeout(3500);
  const el = p.locator('.chart-wrap').first();
  await el.scrollIntoViewIfNeeded();
  await el.screenshot({ path: file });
}

/** Final image: capture time on top, the ORBIT screens below */
async function compose(b, title, blocks, file, width = 1600) {
  const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  const html = `<html><head><style>
    body{margin:0;background:#000;color:#e9ebf2;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;width:${width}px}
    .bar{display:flex;justify-content:space-between;align-items:center;padding:22px 34px;border-bottom:1px solid #222;background:#05060a}
    .bar b{font-size:30px;letter-spacing:.32em}.clock{font-size:30px;font-variant-numeric:tabular-nums;color:#f3d9a4}
    .sub{padding:14px 34px 0;color:#9aa0b4;font-size:22px}
    .row{display:flex;gap:22px;padding:22px 34px;flex-wrap:wrap;align-items:flex-start}
    .blk{display:flex;flex-direction:column;gap:10px}.blk span{font-size:20px;color:#c9cde0;letter-spacing:.08em}
    .blk img{border:1px solid #2a2d3a;border-radius:14px;display:block}
  </style></head><body>
  <div class="bar"><b>ORBIT</b><span class="clock">${nowMyt()} MYT</span></div>
  <div class="sub">${title} · live screens from orbitonsol.com</div>
  ${blocks.map((row) => `<div class="row">${row.map((x) => `<div class="blk" style="max-width:${x.w}px">${x.label ? `<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${x.label}</span>` : ''}${(Array.isArray(x.f) ? x.f : [x.f]).map((f) => `<img src="${img(f)}" style="width:${x.w}px">`).join('')}</div>`).join('')}</div>`).join('')}
  </body></html>`;
  const c = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const p = await c.newPage();
  await p.setContent(html);
  await p.waitForTimeout(500);
  await p.screenshot({ path: file, fullPage: true });
  await c.close();
}

async function pickCa(b, pick, used = []) {
  if (pick.startsWith('ca=')) return pick.slice(3);
  const L = pick === 'active1h' ? ['Most txns', 'tx1'] : ['Top volume', null];
  const { c, rows } = await openList(b, ...L);
  await c.close();
  let list = rows.filter((r) => !used.includes(r.ca));
  if (pick === 'active1h') list = [...list].sort((a, z) => z.tx1 - a.tx1);
  const i = pick === 'volume2' ? 1 : pick === 'volume-any' ? Math.floor(Math.random() * Math.min(4, list.length)) : 0;
  log('picked', list[i]?.sym, list[i]?.ca, pick === 'active1h' ? `${list[i]?.tx1} txns in 1h` : '');
  return list[i].ca;
}

(async () => {
  const b = await chromium.launch();
  const meta = { job, at: nowMyt() };
  const [kind, pick = 'volume1'] = job.split(':');
  try {
    if (kind.startsWith('table-')) {
      const [list, sort, title] =
        kind === 'table-volume' ? ['Top volume', 'vol', 'Top volume, last 24 hours'] : kind === 'table-new' ? ['New pairs', 'tx', 'New pairs, most active today'] : ['Most txns', 'tx1', 'Most transactions, last hour'];
      const { c, p, rows } = await openList(b, list, sort);
      // the coin page is the truth: skip rugged / dead coins (liquidity under $20K or down 90%+) and take the next row
      const num = (t) => {
        const m = (t || '').replace(/[$,]/g, '').match(/^(-?[\d.]+)([KMB]?)/i);
        return m ? Number(m[1]) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : 0;
      };
      const four = [];
      const cards = [];
      meta.coins = [];
      for (const r of rows) {
        if (four.length === 4) break;
        let { c: cc, p: cp, info } = await openCoin(b, r.ca);
        // top 10 must be visible: one more try when holder data didn't load, else take the next coin
        if (/Top 10 holders \| Unavailable/.test(info.safety || '')) {
          await cc.close();
          ({ c: cc, p: cp, info } = await openCoin(b, r.ca));
          if (/Top 10 holders \| Unavailable/.test(info.safety || '')) {
            log('skip', r.sym, 'top 10 unavailable');
            await cc.close();
            continue;
          }
        }
        const liq = num(info.stats?.match(/LIQUIDITY \| ([^|]+)/)?.[1]);
        const ch = Number(info.stats?.match(/\| ([-+]?[\d.]+)% 24h/)?.[1] ?? 0);
        // the table row must be the same pool as the coin page (same ticker, other pool = wrong numbers)
        const off = r.shownLiq > 0 && liq > 0 && Math.max(r.shownLiq, liq) / Math.min(r.shownLiq, liq) > 2.5;
        if (liq < 20000 || ch <= -90 || off) {
          log('skip', r.sym, 'liq', liq, 'row liq', r.shownLiq, 'change', ch);
          await cc.close();
          continue;
        }
        const [f] = await shotEls(cp, ['.card.safety'], `${outDir}/safety-${r.sym}`);
        four.push(r);
        cards.push({ label: `${r.sym} · quick safety check`, f, w: 362 });
        meta.coins.push({ sym: r.sym, ca: r.ca, tx1h: r.tx1, tx24h: r.tx24, vol24: r.vol24, stats: info.stats, safety: info.safety });
        await cc.close();
      }
      await shotList(p, four, `${outDir}/list.png`);
      await c.close();
      await compose(b, title, [[{ f: `${outDir}/list.png`, w: 1532 }], cards], `${outDir}/slot.png`);
    } else {
      let ca;
      if (kind === 'coin-redflag') {
        // first coin with a red flag: top 10 over 30% or mint / freeze authority still active
        const seen = new Set();
        for (const [list, sort] of [['Top volume', null], ['Trending', null], ['New pairs', 'tx']]) {
          const { c, rows } = await openList(b, list, sort);
          await c.close();
          for (const r of rows.slice(0, 6)) {
            if (seen.has(r.ca)) continue;
            seen.add(r.ca);
            const o = await openCoin(b, r.ca);
            const t10 = Number((o.info.safety || '').match(/Top 10 holders \| ([\d.]+)%/)?.[1] ?? 0);
            const auth = /Mint authority ACTIVE|Freeze authority ACTIVE/.test(o.info.report || '');
            log('check', r.sym, 'top10', t10, 'auth', auth);
            await o.c.close();
            if (t10 > 30 || auth) {
              ca = r.ca;
              meta.flag = { top10: t10, authority: auth };
              break;
            }
          }
          if (ca) break;
        }
        if (!ca) throw new Error('no coin with a red flag found in the top lists');
      } else ca = await pickCa(b, pick);
      // the coin page is the truth: a dead / unsellable pick (liquidity under $20K, no sell route, down 90%+) -> next coin
      let c, p, info;
      const used = [];
      for (let tries = 0; ; tries++) {
        ({ c, p, info } = await openCoin(b, ca));
        const m = (info.stats || '').match(/LIQUIDITY \| \$?([\d.,]+)([KMB]?)/i);
        const liq = m ? Number(m[1].replace(/,/g, '')) * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] || 1) : 0;
        const ch = Number(info.stats?.match(/\| ([-+]?[\d.]+)% 24h/)?.[1] ?? 0);
        const dead = liq < 20000 || ch <= -90 || /Can you sell\? \| No/.test(info.safety || '');
        if (!dead || pick.startsWith('ca=') || kind === 'coin-redflag' || tries >= 4) break;
        log('skip', info.sym, ca, 'liq', liq, 'change', ch);
        used.push(ca);
        await c.close();
        ca = await pickCa(b, pick === 'volume-any' ? 'volume1' : pick, used);
      }
      Object.assign(meta, { ca, ...info });
      const title = `$${(info.sym || '').replace('$', '')} · ${info.name || ''}`;
      if (kind === 'coin-short') {
        const parts = await shotEls(p, ['section.card.token', '.card.safety', '.rugcheck', '.card.report'], `${outDir}/part`);
        await compose(b, title, [[{ f: parts.slice(0, 2), w: 520, label: 'Price, liquidity · quick safety' }, { f: parts.slice(2), w: 520, label: 'Rug & honeypot · ORBIT Report (red flags)' }]], `${outDir}/slot.png`, 1160);
      } else {
        await fullCoin(p, `${outDir}/full.png`);
        if (kind === 'coin-fulldev') {
          await chartDev(p, `${outDir}/chart-dev.png`);
          await compose(b, title, [[{ f: `${outDir}/full.png`, w: 560, label: 'Coin page' }, { f: `${outDir}/chart-dev.png`, w: 940, label: 'Chart · dev wallet trades marked' }]], `${outDir}/slot.png`);
        } else {
          // tall phone page: split into two columns so it stays readable
          const sz = await p.evaluate(() => 0);
          await compose(b, title, [[{ f: `${outDir}/full.png`, w: 640, label: 'Full coin page' }]], `${outDir}/slot.png`, 720);
        }
      }
      await c.close();
    }
  } catch (e) {
    meta.error = String(e && e.message);
    log('ERROR', meta.error);
  }
  fs.writeFileSync(`${outDir}/meta.json`, JSON.stringify(meta, null, 2));
  log('done', path.resolve(outDir, 'slot.png'));
  await b.close();
})();
