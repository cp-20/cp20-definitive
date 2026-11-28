// The picture of a shared link (og:image, src/Document.tsx): the avatar, the name and the Twitter
// and GitHub handles, laid out like a page of the site's sticker book: a loose-leaf sheet on the
// clover desk with the index tabs on its right edge (home's pulled out), the avatar as a perforated
// round sticker held by a strip of washi tape across its top, the name under a highlighter,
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

/** The index tabs of the sheet's right edge (ホーム, 作品, 記事, プロフィール), by their icons in
    src/site/Shell.tsx and their pages' colours (--tab-bg in app.css). */
const TABS = [
  { icon: Grid2x2, fill: '#d9f2dc' },
  { icon: Folder, fill: '#ffe5ec' },
  { icon: FileText, fill: '#e0f0fd' },
  { icon: UserRound, fill: '#fff1c1' },
];

/** A strip of yellow washi tape, `length` long, centred on (x, y) and turned `angle` degrees:
    torn ends, the paper under it showing through, faint fibres along it and a thin shadow. */
function tape(x: number, y: number, angle: number, length: number) {
  const h = 42;
  const teeth = 6;
  const end = (side: 1 | -1) =>
    Array.from({ length: teeth + 1 }, (_, i) => {
      const ty = -h / 2 + (h * i) / teeth;
      const tx = side * (length / 2 - (i % 2 ? 4 : 0));
      return `${tx.toFixed(1)},${ty.toFixed(1)}`;
    });
  const points = [...end(-1).reverse(), ...end(1)].join(' ');
  const fibres = Array.from({ length: 5 }, (_, i) => {
    const fy = -h / 2 + 6 + i * 7.5;
    return `<path d="M${-length / 2 + 6} ${fy}H${length / 2 - 6}"/>`;
  }).join('');
  return `<g transform="translate(${x} ${y}) rotate(${angle})">
<polygon points="${points}" transform="translate(1.5 2.5)" fill="${INK}" fill-opacity="0.1"/>
<polygon points="${points}" fill="#ffd54f" fill-opacity="0.72"/>
<g stroke="#fff" stroke-opacity="0.14" stroke-width="1">${fibres}</g>
<polygon points="${points}" fill="none" stroke="#e0b52e" stroke-opacity="0.35" stroke-width="1"/>
</g>`;
}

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
  const set = await typesetter([name, site, ...handles]);

  const { width, height } = OG_IMAGE;
  // The loose-leaf sheet as the site draws it: ruled in 28px squares, a pink margin line, punched
  // holes down the binding edge, and its hard shadow on the clover desk.
  const tab = { w: 58, h: 66, pull: 7 };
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

  // The index tabs, as the site cuts them: the others tucked under the sheet, its edge's line
  // running over them; the home tab pulled out, its root running into the paper with no line
  // between (shaded from the paper to the tab's colour) and its top and bottom lines meeting the
  // sheet's edge.
  const right = sheet.x + sheet.w;
  const tabs = TABS.map((t, i) => {
    const current = i === 0;
    const y = sheet.y + 30 + i * (tab.h + 8);
    const x = right + (current ? tab.pull : 0);
    const end = x + tab.w;
    const outline = (from: number) =>
      `M${from} ${y}H${end - 16}a16 16 0 0 1 16 16V${y + tab.h - 16}a16 16 0 0 1 -16 16H${from}`;
    const mark = icon(t.icon, x + tab.w / 2 - 14, y + tab.h / 2 - 14, 28);
    if (!current)
      return (
        `<path d="${outline(right - 20)}Z" transform="translate(3 3)" fill="${INK}"/>` +
        `<path d="${outline(right - 20)}Z" fill="${t.fill}" stroke="${INK}" stroke-width="3"/>` +
        mark
      );
    return (
      `<path d="${outline(right + 1.5)}Z" transform="translate(3 3)" fill="${INK}"/>` +
      `<linearGradient id="root" gradientUnits="userSpaceOnUse" x1="${right}" x2="${end}" y1="0" y2="0"><stop offset="0" stop-color="#fffcf3"/><stop offset="0.65" stop-color="${t.fill}"/></linearGradient>` +
      `<path d="M${right - 1.5} ${y + 1.5}H${end - 16}a14.5 14.5 0 0 1 14.5 14.5V${y + tab.h - 16}a14.5 14.5 0 0 1 -14.5 14.5H${right - 1.5}Z" fill="url(#root)"/>` +
      `<path d="${outline(right - 1.5)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
      mark
    );
  });

  // The avatar, a round sticker with a perforated edge like a stamp, tilted and taped down.
  const avatar = { cx: 316, cy: 316, r: 164 };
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
  const nameY = 282;
  const nameText = set(name, textX, nameY);
  // The accounts, as the home page's pill buttons: brand mark and handle, ink outline, hard shadow.
  let pillX = textX;
  const pills = [];
  for (const [i, a] of ACCOUNTS.entries()) {
    const text = set(handles[i], 0, 0);
    const w = 28 + 36 + 12 + text.width + 30;
    const y = nameY + 98;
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
<rect x="${sheet.x + 7}" y="${sheet.y + 7}" width="${sheet.w}" height="${sheet.h}" rx="30" fill="${INK}"/>
<rect x="${sheet.x + 5}" y="${sheet.y + 5}" width="${sheet.w - 2}" height="${sheet.h - 2}" rx="29" fill="#f6f0e1"/>
${tabs.slice(1).join('')}
<rect x="${sheet.x}" y="${sheet.y}" width="${sheet.w}" height="${sheet.h}" rx="30" fill="#fffcf3" stroke="${INK}" stroke-width="3"/>
<g clip-path="url(#sheet)" stroke="rgb(86 150 100 / 0.12)" stroke-width="1.5">${grid}</g>
<path d="M${marginX} ${sheet.y + 1.5}V${sheet.y + sheet.h - 1.5}" stroke="rgb(255 120 150 / 0.4)" stroke-width="2.5"/>
${holes}
${tabs[0]}
<g transform="rotate(-6 ${avatar.cx} ${avatar.cy})">
<g filter="url(#lift)"><rect x="${avatar.cx - avatar.r}" y="${avatar.cy - avatar.r}" width="${avatar.r * 2}" height="${avatar.r * 2}" fill="#fff" mask="url(#perforated)"/></g>
<image x="${avatar.cx - faceR}" y="${avatar.cy - faceR}" width="${faceR * 2}" height="${faceR * 2}" clip-path="url(#face)" xlink:href="data:image/png;base64,${face.toString('base64')}"/>
<circle cx="${avatar.cx}" cy="${avatar.cy}" r="${faceR}" fill="none" stroke="#56c271" stroke-width="5"/>
</g>
${tape(avatar.cx + 6, avatar.cy - avatar.r + 14, -5, 168)}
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
