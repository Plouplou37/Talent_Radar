// Records the raw shots of the launch video, in real time, from the isolated app copy (5373 -> 8200).
// Usage: node shots.mjs <shot> [...]   shots: home upload profile scout (records scout + unlock) accept
//        node shots.mjs story          (reset + every shot, in story order)
// Each shot -> frames/<name>/ (frames + marks with key moments and element boxes);
// then `node frames2clip.mjs <name>` -> clips/raw/<name>.mp4, and `node cut.mjs` -> clips/01..09 + manifest.json
import { APP, launch, record, resetDemo, sleep } from './cdp.mjs';

const api = (path, init) => fetch(`${APP}/api${path}`, init).then(async r => {
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
});

// Element finders, evaluated in the page (JS expressions returning an element).
const sel = s => `document.querySelector(${JSON.stringify(s)})`;
/** The smallest element whose text contains `text` and whose height is within [minH, maxH]. */
const byText = (text, minH = 0, maxH = 99999, tags = '*') => `[...document.querySelectorAll(${JSON.stringify(tags)})].filter(e => {
  const r = e.getBoundingClientRect(); return r.height >= ${minH} && r.height <= ${maxH} && r.width > 0 && (e.innerText || '').includes(${JSON.stringify(text)}); })
  .sort((a, b) => a.innerText.length - b.innerText.length || a.getBoundingClientRect().height - b.getBoundingClientRect().height)[0]`;
/** The smallest element containing all of `texts`, with a height within [minH, maxH]. */
const byTexts = (texts, minH = 0, maxH = 99999) => `[...document.querySelectorAll('*')].filter(e => {
  const r = e.getBoundingClientRect(); const t = e.innerText || ''; return r.height >= ${minH} && r.height <= ${maxH} && r.width > 0 && ${JSON.stringify(texts)}.every(x => t.includes(x)); })
  .sort((a, b) => a.innerText.length - b.innerText.length)[0]`;
const button = text => byText(text, 1, 120, 'button, a');
const sectionOf = text => `(${byText(text, 1, 80, 'h1, h2, h3, p')}).closest('section, [class*=rounded-xl]')`;
const AI = 'section[aria-labelledby=ai-scout-title]';
/** A toast (react-hot-toast): its whole bar. */
const toast = text => `[...document.querySelectorAll('[role=status]')].find(e => e.innerText.includes(${JSON.stringify(text)}))?.parentElement`;

/** The story without the camera: reset, then the first match of FC Rive Dorée (Rayan 74 -> 77). */
async function prepareUploaded() {
  await resetDemo();
  const form = new FormData();
  for (const [k, v] of Object.entries({ club_id: '1', opponent: 'US Clairval', match_date: new Date().toISOString().slice(0, 10), competition: 'League', home: 'true', uploaded_by: 'club' })) form.append(k, v);
  const created = await api('/matches?viewer=club', { method: 'POST', body: form });
  const match = created.data ?? created;
  await api(`/matches/${match.id}/analyse?viewer=club`, { method: 'POST' });
  for (let i = 0; i < 120; i++) {
    const d = await api(`/matches/${match.id}?viewer=club`);
    if ((d.data ?? d).match?.status === 'analysed') return;
    await sleep(500);
  }
  throw new Error('analysis did not finish');
}

const shots = {
  // 1. Home hero as a recruiter: the radar behind the featured card, then the stat tiles.
  async home() {
    const p = await launch();
    await p.goto('/?as=recruiter', 1000);
    await p.waitText('Every match builds');
    await sleep(3500); // the radar scene loads lazily
    const rec = await record(p, 'shot1-home');
    rec.mark('hero still', await p.boxes({
      headline: sel('h1'),
      featuredCard: `(${byText('Identity hidden', 250, 500)})`,
      radar: sel('canvas'),
      statTiles: byTexts(['PLAYERS', 'SPORTS'], 60, 200),
      discoverButton: button('Discover players'),
    }));
    await sleep(7000);
    rec.mark('scroll start');
    await p.scrollTo(470, 3200);
    rec.mark('scroll end: stat tiles, how it works, rising fast', await p.boxes({
      statTiles: byTexts(['PLAYERS', 'SPORTS'], 60, 200),
      howItWorks: byTexts(['STEP 1', 'STEP 3'], 100, 300),
      risingFast: `(${byText('Prospect FB-4240', 150, 400)})`,
    }));
    await sleep(3000);
    rec.mark('end');
    await rec.stop();
    await p.close();
  },

  // 2. Upload as the club, the analysis stages, then the reveal of the cards.
  async upload() {
    await resetDemo();
    const p = await launch();
    await p.goto('/matches/new?as=club', 1000);
    await p.waitText('Analyse sample footage');
    await sleep(800);
    const rec = await record(p, 'shot2-upload');
    await sleep(1200);
    rec.mark('type opponent', await p.boxes({ opponent: sel('#match-opponent'), form: sel('form'), submit: button('Analyse sample footage') }));
    await p.clickSelector('#match-opponent');
    await sleep(300);
    await p.type('US Clairval', 70);
    await sleep(900);
    rec.mark('click Analyse sample footage', await p.boxes({ submit: button('Analyse sample footage') }));
    await p.clickText('Analyse sample footage', 'button');
    await p.waitFor("location.pathname.match(/^\\/matches\\/\\d+$/)", 15000, 'match page');
    rec.mark('analysis page');
    // Each stage of the analysis, with the panel's boxes.
    let stage = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      const now = await p.eval(`(() => { if ([...document.querySelectorAll('[role=tab]')].some(t => t.innerText.includes('Cards'))) return 99;
        const m = document.body.innerText.match(/Stage (\\d) of 7/); return m ? Number(m[1]) : 0; })()`);
      if (now === 99) break;
      if (now > stage) {
        stage = now;
        rec.mark(`stage ${stage} of 7`, await p.boxes({
          pipelinePanel: `(${byText('ANALYSIS IN PROGRESS', 300, 900)})`,
          stageList: sel('ol'),
          scanFrame: `(${byText('SAMPLE FOOTAGE', 150, 400)})`,
          scoreboard: `(${byText('US Clairval', 60, 160)})`,
        }));
      }
      await sleep(60);
    }
    rec.mark('analysis complete: cards appear');
    // The count-up on Rayan's card (the hat-trick): 74 -> 77.
    const rayan = `(${byText('Rayan Morel', 250, 420)})`;
    let seen = null;
    const tc = Date.now();
    while (Date.now() - tc < 6000) {
      const n = await p.eval(`(() => { const c = ${rayan}; return c ? c.innerText.trim().split(/\\s/)[0] : null; })()`);
      if (n && n !== seen) {
        seen = n;
        rec.mark(`Rayan card shows ${n}`, await p.boxes({
          rayanCard: rayan,
          rayanCardChipsAndRating: byTexts(['Rayan Morel', 'Match rating'], 250, 500),
          cardsGrid: byTexts(['Rayan Morel', 'Malo Lefèvre', 'Nolan Schmitt'], 250, 5000),
          scoreboard: `(${byText('WON', 120, 200)})`,
          summaryTiles: byTexts(['PLAYERS RATED', 'AVERAGE RATING'], 60, 300),
          tabs: sel('[role=tablist]'),
        }));
        if (n === '77') break;
      }
      await sleep(30);
    }
    await sleep(1500);
    rec.mark('toast', await p.boxes({ toast: toast('Analysis complete') }));
    await sleep(6000);
    rec.mark('end');
    await rec.stop();
    await p.close();
  },

  // 3. Rayan's profile as his club: the card, the rating history with the new point, the heat map.
  async profile() {
    const p = await launch();
    await p.goto('/players/1?as=club', 1000);
    await p.waitText('Rating history');
    // Warm-up: render the heat map once, so the recorded scroll does not stutter.
    await p.scrollTo(1300, 600); await sleep(1500); await p.scrollTo(0, 300); await sleep(1500);
    const rec = await record(p, 'shot3-profile');
    rec.mark('card and rating history', await p.boxes({
      playerCard: `(${byText('FC Rive Dorée · U19 Men', 250, 420)})`,
      name: sel('h1'),
      ratingHistory: sectionOf('Rating history'),
      ratingChart: `(${sectionOf('Rating history')}).querySelector('svg')`,
      newPoint77: `[...document.querySelectorAll('svg text')].filter(t => t.textContent.trim() === '77').pop()`,
      rankBadge: `(${byText('RANK IN FOOTBALL', 30, 80)})`,
    }));
    await sleep(4500);
    const heat = await p.eval(`(() => { const h = [...document.querySelectorAll('h2, h3, p')].find(e => /heat map/i.test(e.innerText));
      const box = h && (h.closest('section') || h.parentElement); return box ? box.getBoundingClientRect().top + scrollY : null; })()`);
    rec.mark('scroll to heat map');
    await p.scrollTo(Math.max(0, (heat ?? 1500) - 90), 3000);
    rec.mark('heat map in view', await p.boxes({
      heatMapSection: sectionOf('Heat map'),
      pitch: `(${sectionOf('Heat map')}).querySelector('canvas, svg')`,
      zones: `(${byText('ALONG THE FIELD', 100, 600)})`,
      matchChips: `(${byText('Season', 20, 120, 'button')}).parentElement`,
      playerCard: `(${byText('FC Rive Dorée · U19 Men', 250, 420)})`,
      seasonTiles: byTexts(['MATCHES ANALYSED', 'TOP SPEED'], 60, 400),
    }));
    await sleep(5500);
    rec.mark('end');
    await rec.stop();
    await p.close();
  },

  // 4 + 5. The AI scout as a free recruiter, then the unlock (Scout Pro) and the contact request.
  async scout() {
    const p = await launch();
    await p.goto('/discover?as=recruiter', 1000);
    await p.waitText('AI scout');
    await sleep(1500);
    let rec = await record(p, 'shot4-scout');
    await sleep(1000);
    rec.mark('type brief', await p.boxes({ aiPanel: sel(AI), brief: sel('#ai-scout-brief'), anonymousBanner: `(${byText('You are browsing anonymous profiles', 40, 120)})` }));
    await p.clickSelector('#ai-scout-brief');
    await sleep(300);
    await p.type('A young striker with a big potential', 45);
    await sleep(700);
    rec.mark('submit (Enter)', await p.boxes({ brief: sel('#ai-scout-brief'), findButton: button('Find players') }));
    await p.key('Enter');
    await p.waitFor(`document.querySelector('${AI} [role=status]')`, 5000, 'loading').catch(() => {});
    rec.mark('loading steps', await p.boxes({ loading: sel(`${AI} [role=status]`), aiPanel: sel(AI) }));
    await p.waitFor(`document.querySelector('${AI} ol li a')`, 60000, 'AI result');
    const firstName = await p.eval(`document.querySelector('${AI} ol li a').closest('li').innerText`);
    if (!firstName.includes('FB-4240')) console.warn('  ! #1 is not Prospect FB-4240:', firstName.slice(0, 80));
    const resultBoxes = () => p.boxes({
      aiPanel: sel(AI),
      briefQuote: sel(`${AI} blockquote`),
      filterChips: `(${byText('Read as', 20, 140)})`,
      pick1: `document.querySelector('${AI} ol li a').closest('li')`,
      pick1Card: sel(`${AI} ol li a`),
      pick1Reason: `document.querySelector('${AI} ol li a').closest('li').querySelector(':scope > p')`,
      rank1Badge: `document.querySelector('${AI} ol li a').closest('li').querySelector(':scope > span')`,
      picks: `document.querySelector('${AI} ol li a').closest('ol')`,
    });
    rec.mark('AI result appears', await resultBoxes());
    await sleep(1200);
    const top = await p.eval(`(() => { const el = document.querySelector('#ai-scout-title'); return el ? el.closest('section').getBoundingClientRect().top + scrollY : 0; })()`);
    await p.scrollTo(Math.max(0, top + 150), 2200);
    rec.mark('scrolled onto the picks', await resultBoxes());
    await sleep(5000);
    rec.mark('end');
    await rec.stop();

    rec = await record(p, 'shot5-unlock');
    await sleep(800);
    rec.mark('open #1 profile', await p.boxes({ pick1Card: sel(`${AI} ol li a`) }));
    await p.clickSelector(`${AI} ol li a`);
    await p.waitText('Request contact');
    await sleep(1500);
    rec.mark('locked profile', await p.boxes({
      title: sel('h1'),
      requestContact: button('Request contact'),
      lockedPanel: `(${byText('part of Scout Pro', 40, 700)})`,
      playerCard: `(${byText('Identity hidden', 250, 500)})`,
    }));
    await sleep(1200);
    rec.mark('click Request contact');
    await p.clickText('Request contact', 'button');
    await p.waitText('Continue to payment');
    await sleep(600);
    rec.mark('upgrade dialog', await p.boxes({ dialog: sel('[role=dialog]'), continueButton: button('Continue to payment') }));
    await sleep(1800);
    await p.clickText('Continue to payment', 'button');
    await p.waitFor("location.pathname.startsWith('/checkout/demo')", 15000, 'checkout');
    await p.waitText('Pay ');
    await sleep(500);
    rec.mark('demo checkout (Mollie stand-in)', await p.boxes({ checkout: `(${byText('Security code', 300, 1000)})`, payButton: button('Pay '), mollie: `(${byText('Payments by', 10, 60)})` }));
    await sleep(1800);
    rec.mark('click Pay');
    await p.clickText('Pay ', 'button');
    await p.waitText('is active', 20000);
    await sleep(300);
    rec.mark('Scout Pro is active', await p.boxes({ panel: `(${byText('is active', 200, 900)})`, backButton: button('Back to the player') }));
    await sleep(1800);
    rec.mark('click Back to the player');
    await p.clickText('Back to the player', 'button');
    await p.waitFor("location.pathname.startsWith('/players/')", 15000, 'player page');
    await p.waitFor(`document.querySelector('h1') && document.querySelector('h1').innerText.includes('Rayan Morel')`, 15000, 'name in title');
    await sleep(400);
    rec.mark('name revealed: Rayan Morel', await p.boxes({
      title: sel('h1'),
      playerCard: `(${byText('FC Rive Dorée · U19 Men', 250, 420)})`,
      requestContact: button('Request contact'),
    }));
    await sleep(2800);
    rec.mark('click Request contact (Pro)');
    await p.clickText('Request contact', 'button');
    await p.waitText('Send request');
    await sleep(500);
    rec.mark('contact dialog', await p.boxes({ dialog: sel('[role=dialog]'), message: sel('[role=dialog] textarea'), send: button('Send request') }));
    await sleep(2000);
    rec.mark('click Send request');
    await p.clickText('Send request', 'button');
    await p.waitText('Contact request sent', 10000);
    rec.mark('request sent', await p.boxes({ toast: toast('Contact request sent'), statusBadge: `(${byText('Contact request:', 15, 60, 'a, span')})` }));
    await sleep(3500);
    rec.mark('end');
    await rec.stop();
    await p.close();
  },

  // 6. The player accepts.
  async accept() {
    const p = await launch();
    await p.goto('/contacts?as=player', 1000);
    await p.waitText('Accept');
    await sleep(1500);
    const rec = await record(p, 'shot6-accept');
    rec.mark('player inbox', await p.boxes({
      request: `(${button('Accept')}).closest('li, article, section, [class*=rounded-xl]')`,
      message: sel('blockquote'),
      acceptButton: button('Accept'),
      declineButton: button('Decline'),
    }));
    await sleep(2500);
    rec.mark('click Accept');
    await p.clickText('Accept', 'button');
    await p.waitText('Request accepted', 10000);
    await sleep(300);
    rec.mark('accepted', await p.boxes({
      toast: toast('Request accepted'),
      request: `(${sel('blockquote')}).closest('li, article, section, [class*=rounded-xl]')`,
      statusBadge: `(${byText('Accepted', 10, 40, 'span')})`,
    }));
    await sleep(4000);
    rec.mark('end');
    await rec.stop();
    await p.close();
  },

  prepareUploaded,
  async story() {
    await shots.home();
    await shots.upload();
    await shots.profile();
    await shots.scout();
    await shots.accept();
  },
};

for (const name of process.argv.slice(2)) {
  console.log(`== ${name}`);
  await shots[name]();
}
