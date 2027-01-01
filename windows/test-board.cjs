// node test-board.cjs <local Encore HTML path or file: URL> [menu.png]
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
const { existsSync } = require('node:fs');
const { chromium } = require(require.resolve('playwright', { paths: [__dirname, process.cwd()] }));
const colors = ['#24e584', '#ff4c60', '#ffd74c', '#3698ff', '#ff8b32'];
const source = process.argv[2];
assert(source, 'Pass the local HTML path as argument 1');
const target = /^file:/i.test(source) ? new URL(source) : pathToFileURL(resolve(source));
assert(target.protocol === 'file:' && !target.hostname, 'Expected a local file');
const shot = process.argv[3];
const launch = {
  headless: true,
  args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
};
if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
  launch.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
} else if (!existsSync(chromium.executablePath()) && process.platform === 'win32') {
  // windows-latest includes stable Chrome even without a separate browser install.
  launch.channel = 'chrome';
}

async function run() {
  const browser = await chromium.launch(launch);
  let page;
  const exceptions = [];
  try {
    page = await browser.newPage({ viewport: { width: 1600, height: 900 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(25000);
    await page.route(/^https?:\/\//, route => route.abort());
    page.on('console', m=>{if(m.type()==='error')console.log('Console',m.text().slice(0,320))});
    page.on('pageerror', e => {
      exceptions.push(e.message.slice(0, 400));
      console.error('Page error:', exceptions.at(-1));
    });
    page.on('crash', () => exceptions.push('Renderer crashed'));
    await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 120000 });

    async function check(n) {
      await page.locator('#keyhelp kbd').first().waitFor({ state: 'visible' });
      await page.waitForFunction(lanes =>
        document.title.includes('ENCORE [' + lanes + ']') &&
        document.querySelectorAll('#keyhelp kbd').length === lanes, n);
      const visibleColors = await page.locator('#keyhelp kbd').evaluateAll(nodes =>
        nodes.map(node => {
          const rgb = getComputedStyle(node).color.match(/\d+/g);
          return '#' + rgb.slice(0, 3).map(v => Number(v).toString(16).padStart(2, '0')).join('');
        }));
      assert.deepEqual(visibleColors, colors.slice(0, n), 'Incorrect left-to-right key colors');
      assert.deepEqual(exceptions, [], 'JavaScript errors');
      console.log('PASS:', await page.title(), visibleColors.join(' '));
    }

    async function switchLanes(n) {
      const settings = page.getByRole('button', { name: /options|settings/i })
        .or(page.locator('#options, #settings, #opts, #menu [title*="options" i]')).first();
      await settings.click();
      const toggle = page.locator('#five');
      await toggle.waitFor({ state: 'attached' });
      assert.equal(await toggle.isChecked(), n !== 5, 'Unexpected initial lane switch');
      // Use the visible label even if the checkbox itself is custom-styled.
      await toggle.click();
      assert.equal(await toggle.isChecked(), n === 5, 'Lane switch did not change');
      await page.locator('#modal').getByRole('button', { name: /back/i }).first().click();
      await check(n);
    }

    await check(5);
    if (shot) {
      await page.screenshot({ path: shot, animations: 'disabled', timeout: 30000 });
      console.log('Saved menu screenshot');
    }
    await switchLanes(4);
    await switchLanes(5);
    console.log('Playable catalog',await page.locator('.take').count());
    assert.equal(await page.locator('.take').count(),16);
    for (let index of [13,14,15]) {
      await page.evaluate(i=>document.querySelectorAll('#dots button')[i].click(),index);
      await page.waitForTimeout(500);
      await page.locator('#start').click();
      await page.waitForFunction(()=>document.getElementById('tuning').hidden,{},{timeout:120000});
      const st=await page.evaluate(()=>({state:typeof state==='string'?state:'unknown',
        paused:!document.getElementById('pause').hidden, title:document.querySelector('#readyTitle').textContent,
        error:document.querySelector('#modal').hidden?null:document.querySelector('#sheet').innerText}));
      console.log('Startup',st);
      assert.equal(st.error,null);assert(st.paused);assert.equal(st.state,'playing');
      const sync=await page.evaluate(()=>({
        track:buffers[cfg.choice].duration,duration:trackEnd,
        musicClock:clock(),audio:ac.state,isPlaying:source.buffer===buffers[cfg.choice]
      }));
      assert(Math.abs(sync.duration-sync.track)<.025);
      assert.equal(sync.audio,'running');assert(sync.isPlaying);
      await page.waitForTimeout(3400);
      assert((await page.evaluate(()=>clock()))>sync.musicClock+2.5,'Audio clock did not advance');
      assert.deepEqual(exceptions,[]);
      await page.screenshot({path:'scene-'+index+'.png',timeout:40000});
      await page.keyboard.press('Escape');
      await page.locator('#modal').getByRole('button',{name:/^Menu$/i}).click();
    }

    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    assert.deepEqual(exceptions, [], 'JavaScript errors after layout change');
    await require('./test-live.cjs')(page);
    assert.deepEqual(exceptions,[],'Stage exceptions');
  } catch (error) {
    if (page && !page.isClosed()) {
      await page.evaluate(() => ({
        title: document.title, keyCount: document.querySelectorAll('#keyhelp kbd').length,
        controls: [...document.querySelectorAll('button')].filter(x => x.offsetWidth && !x.matches('.take'))
          .slice(-18).map(x => [x.id, x.innerText.slice(0, 36), x.getAttribute('aria-label')]),
      })).then(state => console.error('Menu diagnostics:', state)).catch(() => {});
    }
    throw error;
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(String(error).slice(0, 1400)); process.exitCode = 1; });
