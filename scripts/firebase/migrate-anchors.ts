// Rewrites the anchors of stickers stored before every item drawn from data had a name of its own
// (keyedAnchor): a way down that passes through such an item ("awards--1ul-0li-0button-2span")
// is cut to start from it ("award-isucon2026--0button-2span"). The sticker stays where it is: its
// x and y are measured in the element at the end of the way, which is the same element.
// The pages are read from a built site (`npm run build`, then `npx wrangler dev --port 8787`, or
// CHECK_ORIGIN), and the records with the Firebase CLI's login, which the rules do not hold back.
//   node scripts/firebase/migrate-anchors.ts           shows what would change, and fails if any would
//   node scripts/firebase/migrate-anchors.ts --write   changes them (only the `anchor` of each sticker)
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = process.env.CHECK_ORIGIN || 'http://127.0.0.1:8787';
const write = process.argv.includes('--write');
const firebase = ['--instance', 'cp20-platform-portfolio-stamps', '--project', 'cp20-platform'];

type Records = Record<string, Record<string, { stamps?: Record<string, { anchor: string }> }>>;
const pages: Records =
  JSON.parse(
    execFileSync('firebase', ['database:get', '/pages', ...firebase], { encoding: 'utf8' }) || '{}',
  ) ?? {};
const pathOf = (key: string) => (key === 'home' ? '/' : `/${key.replaceAll('--', '/')}`);

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
// The page's own stickers are not needed, and nothing here should touch the database.
await page.route(/firebasedatabase\.app|googleapis\.com|firebasestorage/, (route) => route.abort());

const updates: Record<string, string> = {};
const stale: string[] = [];
for (const [key, owners] of Object.entries(pages)) {
  for (const [uid, record] of Object.entries(owners)) {
    for (const [slot, stamp] of Object.entries(record.stamps ?? {})) {
      // An attendance card shows one year: open the year the anchor is on.
      const year = /^card-(\d{4})/.exec(stamp.anchor)?.[1];
      const url = `${origin}${pathOf(key)}${year && key === 'articles' ? `?year=${year}` : ''}`;
      if (page.url() !== url) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
      }
      const now = await page.evaluate((anchor) => {
        const UI =
          '.sticker-sheet,.sticker-tab,.stamp-overlay,.stamp-aim-bar,.stamp-layer,.sticker-ghost,.stamp-menu';
        const at = anchor.indexOf('--');
        if (at < 0) return anchor;
        let name = anchor.slice(0, at);
        let el = document.querySelector<HTMLElement>(`[data-stamp-anchor="${CSS.escape(name)}"]`);
        if (!el) return null;
        let rest: string[] = [];
        for (const part of anchor.slice(at + 2).split('-')) {
          const m = /^(\d+)([a-z][a-z0-9]*)$/.exec(part);
          if (!m) return null;
          rest.push(part);
          if (m[2] === 't' || m[2] === 'c') continue; // words in the element reached
          let next: Element | null | undefined = [...el.children].filter((c) => !c.matches(UI))[+m[1]];
          if (next?.localName === 'picture' && m[2] !== 'picture') next = next.querySelector(':scope > img');
          if (!(next instanceof HTMLElement) || next.localName !== m[2]) return null;
          el = next;
          if (el.dataset.stampAnchor) [name, rest] = [el.dataset.stampAnchor, []];
        }
        return rest.length ? `${name}--${rest.join('-')}` : name;
      }, stamp.anchor);
      const where = `pages/${key}/${uid}/stamps/${slot}/anchor`;
      if (now === null) stale.push(`${where}: ${stamp.anchor}`);
      else if (now !== stamp.anchor) {
        updates[where] = now;
        console.log(`${where}: ${stamp.anchor} → ${now}`);
      }
    }
  }
}
await browser.close();
for (const s of stale) console.log(`not found on the page (left as it is): ${s}`);

if (!Object.keys(updates).length) console.log('Every anchor is in the current form.');
else if (!write) {
  console.log(`${Object.keys(updates).length} anchors to rewrite; run again with --write.`);
  process.exitCode = 1;
} else {
  const file = join(await mkdtemp(join(tmpdir(), 'cp20-anchors-')), 'updates.json');
  await writeFile(file, JSON.stringify(updates));
  execFileSync('firebase', ['database:update', '/', file, '--force', ...firebase], {
    stdio: 'inherit',
  });
  console.log(`Rewrote ${Object.keys(updates).length} anchors.`);
}
