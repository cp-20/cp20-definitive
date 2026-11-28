// The picture of a shared link (og:image, src/Document.tsx): the avatar, the name and the Twitter
// and GitHub handles, laid out like a page of the site's sticker book: a loose-leaf sheet on the
// clover desk with the index tabs on its right edge (home's pulled out), the avatar as a perforated round sticker taped down, the name under a highlighter,
// the accounts as its pill buttons and two of the visitors' stickers (Twemoji). Kept to who it is;
// each page's description says the rest.
// Drawn at build time from the same data the pages show, so it never says anything they do not.
// The text is set in the site's Yusei Magic by HarfBuzz and drawn as outlines, so the picture does
// not depend on the fonts of the machine that builds it.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import { Blob, Buffer as GlyphBuffer, Face, Font, shape } from 'harfbuzzjs';
import { FileText, Folder, Grid2x2, UserRound, type IconNode } from 'lucide';
import profile from '../../src/data/profile.json' with { type: 'json' };
import { OG_IMAGE } from '../../src/site/pages.ts';

const INK = '#2d2a33';

/** A line of text in Zen Maru Gothic 700, or (`hand`) in Yusei Magic, as the pages set them. */
type Run = { text: string; size: number; hand?: true };
const FACES = {
  round: '../../fonts/zen-maru-gothic/zen-maru-gothic-500.woff2',
  hand: '../../fonts/yusei-magic/yusei-magic-400.woff2',
};
const faceOf = (run: Run) => (run.hand ? 'hand' : 'round');

/** Outlines of the lines of text, each with its width, in one face per font. */
async function typesetter(runs: Run[]) {
  const fonts = new Map<keyof typeof FACES, { font: Font; upem: number }>();
  for (const key of ['round', 'hand'] as const) {
    const text = runs
      .filter((r) => faceOf(r) === key)
      .map((r) => r.text)
      .join('');
    if (!text) continue;
    const woff2 = await readFile(new URL(FACES[key], import.meta.url));
    const ttf = await subsetFont(woff2, text, { targetFormat: 'truetype' });
    const face = new Face(new Blob(ttf));
    fonts.set(key, { font: new Font(face), upem: face.upem });
  }
  /** The text's outline with its baseline's left end at (x, y), and its advance width. */
  return (run: Run, x: number, y: number, fill = INK) => {
    const { font, upem } = fonts.get(faceOf(run))!;
    const buffer = new GlyphBuffer();
    buffer.addText(run.text);
    buffer.guessSegmentProperties();
    shape(font, buffer);
    const scale = run.size / upem;
    let pen = 0,
      paths = '';
    for (const g of buffer.getGlyphInfosAndPositions()) {
      const d = font.glyphToPath(g.codepoint);
      if (d)
        paths += `<path transform="translate(${(x + (pen + (g.xOffset ?? 0)) * scale).toFixed(2)} ${y}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})" d="${d}"/>`;
      pen += g.xAdvance ?? 0;
    }
    return { svg: `<g fill="${fill}">${paths}</g>`, width: pen * scale };
  };
}

/** A Lucide icon (24×24) drawn `size` wide with its top left at (x, y), in ink. */
const icon = (node: IconNode, x: number, y: number, size: number) =>
  `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${node
    .map(
      ([tag, attrs]) =>
        `<${tag} ${Object.entries(attrs)
          .map(([k, v]) => `${k}="${v}"`)
          .join(' ')}/>`,
    )
    .join('')}</g>`;

/** The index tabs of the sheet's right edge, as src/site/Shell.tsx labels them (the profile's
    short label, as a phone shows it) in their pages' colours (--tab-bg in app.css). */
const TABS = [
  { label: 'ホーム', icon: Grid2x2, fill: '#d9f2dc' },
  { label: '作品', icon: Folder, fill: '#ffe5ec' },
  { label: '記事', icon: FileText, fill: '#e0f0fd' },
  { label: 'プロフ', icon: UserRound, fill: '#fff1c1' },
];

/** An SVG file from public/, as an inner <svg> drawn `size` wide with its top left at (x, y). */
async function inline(file: string, x: number, y: number, size: number) {
  const source = await readFile(new URL(`../../public/${file}`, import.meta.url), 'utf8');
  return source.replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
}

/** The accounts the home page links (Twitter and GitHub), each with its handle. */
const ACCOUNTS = profile.links
  .filter((l) => l.name === 'Twitter' || l.name === 'GitHub')
  .map((l) => {
    const id = new URL(l.url).pathname.split('/')[1];
    return {
      icon: `images/brands/${l.name.toLowerCase()}.svg`,
      handle: l.name === 'Twitter' ? `@${id}` : id,
    };
  });

/** The picture as a PNG. */
export async function ogImage() {
  const name: Run = { text: 'しーぴー', size: 140, hand: true };
  const site: Run = { text: 'cp20.dev', size: 30, hand: true };
  const handles: Run[] = ACCOUNTS.map((a) => ({ text: a.handle, size: 34, hand: true }));
  const tabSize = 25;
  const set = await typesetter([
    name,
    site,
    ...handles,
    { text: TABS.map((t) => t.label).join(''), size: tabSize, hand: true },
  ]);

  const { width, height } = OG_IMAGE;
  // The loose-leaf sheet as the site draws it: ruled in 28px squares, a pink margin line, punched
  // holes down the binding edge, and its hard shadow on the clover desk.
  const tab = { w: 60, pull: 7 };
  const sheet = { x: 48, y: 44, w: width - 96 - tab.w - tab.pull, h: height - 92 };
  const grid = Array.from({ length: Math.ceil(sheet.w / 28) }, (_, i) => sheet.x + 28 * (i + 1))
    .map((gx) => `<path d="M${gx} ${sheet.y}V${sheet.y + sheet.h}"/>`)
    .concat(
      Array.from({ length: Math.ceil(sheet.h / 28) }, (_, i) => sheet.y + 28 * (i + 1)).map(
        (gy) => `<path d="M${sheet.x} ${gy}H${sheet.x + sheet.w}"/>`,
      ),
    )
    .join('');
  const holes = Array.from({ length: Math.floor((sheet.h - 60) / 56) + 1 }, (_, i) => {
    const cy = sheet.y + 40 + i * 56;
    return `<circle cx="${sheet.x + 28}" cy="${cy}" r="9" fill="#cfe7c4" stroke="${INK}" stroke-width="2.5"/>`;
  }).join('');
  const marginX = sheet.x + 68;

  // The index tabs, their labels set upright down the tab (vertical-rl, the long vowel turned).
  const right = sheet.x + sheet.w;
  const step = tabSize * 1.02;
  let tabY = sheet.y + 18;
  const tabs = TABS.map((t, i) => {
    const current = i === 0;
    const x = right + (current ? tab.pull : 0);
    const h = 14 + 24 + 8 + t.label.length * step + 12;
    const cx = x + tab.w / 2;
    const label = [...t.label]
      .map((ch, j) => {
        const run: Run = { text: ch, size: tabSize, hand: true };
        const top = tabY + 14 + 24 + 8 + j * step;
        const glyph = set(run, cx - set(run, 0, 0).width / 2, top + tabSize * 0.86).svg;
        return ch === 'ー' ? `<g transform="rotate(90 ${cx} ${top + step / 2 - 2})">${glyph}</g>` : glyph;
      })
      .join('');
    const shape = `<path d="M${x - 20} ${tabY}H${x + tab.w - 16}a16 16 0 0 1 16 16V${tabY + h - 16}a16 16 0 0 1 -16 16H${x - 20}Z"`;
    const svg =
      `${shape.replace(`M${x - 20}`, `M${x - 17}`).replace(/d="/, `transform="translate(3 3)" d="`)} fill="${INK}"/>` +
      `${shape} fill="${t.fill}" stroke="${INK}" stroke-width="3"/>` +
      icon(t.icon, cx - 12, tabY + 14, 24) +
      label;
    tabY += h + 6;
    return { svg, current, y: tabY - h - 6, h };
  });
  const home = tabs[0];

  // The avatar, a round sticker with a perforated edge like a stamp, tilted and taped down.
  const avatar = { cx: 316, cy: 300, r: 168 };
  const perforations = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2;
    return `<circle cx="${(avatar.cx + Math.cos(a) * avatar.r).toFixed(2)}" cy="${(avatar.cy + Math.sin(a) * avatar.r).toFixed(2)}" r="6.5"/>`;
  }).join('');
  const faceR = avatar.r * 0.84;
  const face = await sharp(new URL('../../public/images/avatar-384.webp', import.meta.url).pathname)
    .resize(Math.round(faceR * 2))
    .png()
    .toBuffer();

  // The name, with the home page's clover highlighter across its lower half.
  const textX = 540;
  const nameY = 254;
  const nameText = set(name, textX, nameY);
  // The accounts, as the home page's pill buttons: brand mark and handle, ink outline, hard shadow.
  let pillX = textX;
  const pills = [];
  for (const [i, a] of ACCOUNTS.entries()) {
    const text = set(handles[i], 0, 0);
    const w = 28 + 36 + 12 + text.width + 30;
    const y = 352;
    pills.push(
      `<rect x="${pillX + 4}" y="${y + 4}" width="${w}" height="68" rx="34" fill="${INK}"/>` +
        `<rect x="${pillX}" y="${y}" width="${w}" height="68" rx="34" fill="#fffcf3" stroke="${INK}" stroke-width="3"/>` +
        (await inline(a.icon, pillX + 28, y + 16, 36)) +
        set(handles[i], pillX + 28 + 36 + 12, y + 46).svg,
    );
    pillX += w + 24;
  }
  const siteText = set(site, 0, 0);
  const siteX = sheet.x + sheet.w - 48 - siteText.width;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>
<pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="2" fill="#bcdcae"/></pattern>
<clipPath id="sheet"><rect x="${sheet.x}" y="${sheet.y}" width="${sheet.w}" height="${sheet.h}" rx="30"/></clipPath>
<mask id="perforated"><circle cx="${avatar.cx}" cy="${avatar.cy}" r="${avatar.r}" fill="#fff"/><g fill="#000">${perforations}</g></mask>
<clipPath id="face"><circle cx="${avatar.cx}" cy="${avatar.cy}" r="${faceR}"/></clipPath>
<filter id="lift" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="4" dy="6" stdDeviation="2" flood-color="${INK}" flood-opacity="0.18"/></filter>
<filter id="sticker" x="-30%" y="-30%" width="160%" height="160%">
<feMorphology in="SourceAlpha" operator="dilate" radius="4" result="edge"/>
<feFlood flood-color="#fff"/><feComposite in2="edge" operator="in" result="white"/>
<feDropShadow in="white" dx="2" dy="4" stdDeviation="2" flood-color="${INK}" flood-opacity="0.28" result="lifted"/>
<feMerge><feMergeNode in="lifted"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
</defs>
<rect width="${width}" height="${height}" fill="#cfe7c4"/>
<rect width="${width}" height="${height}" fill="url(#dots)"/>
${tabs
  .filter((t) => !t.current)
  .map((t) => t.svg)
  .join('')}
<rect x="${sheet.x + 7}" y="${sheet.y + 7}" width="${sheet.w}" height="${sheet.h}" rx="30" fill="${INK}"/>
<rect x="${sheet.x + 5}" y="${sheet.y + 5}" width="${sheet.w - 2}" height="${sheet.h - 2}" rx="29" fill="#f6f0e1"/>
<rect x="${sheet.x}" y="${sheet.y}" width="${sheet.w}" height="${sheet.h}" rx="30" fill="#fffcf3" stroke="${INK}" stroke-width="3"/>
<g clip-path="url(#sheet)" stroke="rgb(86 150 100 / 0.12)" stroke-width="1.5">${grid}</g>
<path d="M${marginX} ${sheet.y + 1.5}V${sheet.y + sheet.h - 1.5}" stroke="rgb(255 120 150 / 0.4)" stroke-width="2.5"/>
${holes}
${home.svg}
<rect x="${right - 2}" y="${home.y + 1.5}" width="${tab.pull + 6}" height="${home.h - 3}" fill="${TABS[0].fill}"/>
<rect x="${right - 8}" y="${home.y + 1.5}" width="6" height="${home.h - 3}" fill="#fffcf3"/>
<g transform="rotate(-6 ${avatar.cx} ${avatar.cy})">
<g filter="url(#lift)"><rect x="${avatar.cx - avatar.r}" y="${avatar.cy - avatar.r}" width="${avatar.r * 2}" height="${avatar.r * 2}" fill="#fff" mask="url(#perforated)"/></g>
<image x="${avatar.cx - faceR}" y="${avatar.cy - faceR}" width="${faceR * 2}" height="${faceR * 2}" clip-path="url(#face)" xlink:href="data:image/png;base64,${face.toString('base64')}"/>
<circle cx="${avatar.cx}" cy="${avatar.cy}" r="${faceR}" fill="none" stroke="#56c271" stroke-width="5"/>
</g>
<rect x="${avatar.cx - 70}" y="${avatar.cy - avatar.r - 22}" width="140" height="40" fill="#ffd54f" fill-opacity="0.6" transform="rotate(4 ${avatar.cx} ${avatar.cy - avatar.r})"/>
<g filter="url(#sticker)" transform="rotate(-12 ${avatar.cx - 140} ${avatar.cy + 140})">${await inline('stamps/sparkles.svg', avatar.cx - 182, avatar.cy + 98, 84)}</g>
<path d="M${textX - 4} ${nameY - 14}H${textX + nameText.width + 6}" stroke="#56c271" stroke-opacity="0.3" stroke-width="40" stroke-linecap="round"/>
${nameText.svg}
<g filter="url(#sticker)" transform="rotate(14 ${sheet.x + sheet.w - 82} ${sheet.y + 78})">${await inline('stamps/clover.svg', sheet.x + sheet.w - 120, sheet.y + 40, 76)}</g>
${pills.join('\n')}
${set(site, siteX, sheet.y + sheet.h - 38, 'rgb(45 42 51 / 0.6)').svg}
</svg>`;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9, palette: true }).toBuffer();
}

/** Writes the picture to `file` (prerender.ts puts it in dist/client). */
export async function writeOgImage(file: string) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, await ogImage());
}
