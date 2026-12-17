import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));

let subsetFont = null;
let fontBuffer = null;
let simpleIcons = null;

try {
  const sf = await import('subset-font');
  subsetFont = sf.default;
  const fontCandidates = [
    path.join(rootDir, 'node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2'),
    path.join(rootDir, 'node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-400-normal.woff2')
  ];
  for (const fp of fontCandidates) {
    try {
      fontBuffer = await fs.readFile(fp);
      break;
    } catch {
      // try next
    }
  }
} catch {
  // subset-font not installed yet
}

try {
  simpleIcons = await import('simple-icons');
} catch {
  // simple-icons not installed yet
}

function escapeXml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) current = word;
    else if ((current + ' ' + word).length <= maxChars) current += ' ' + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function buildSampleData() {
  const weeks = 52;
  const calendar = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const seed = (w * 7 + d * 13) % 19;
      if (w >= 34 && w <= 36) col.push(4 + (d % 4));
      else if (seed < 7) col.push(0);
      else if (seed < 12) col.push(2);
      else if (seed < 16) col.push(5);
      else col.push(9);
    }
    calendar.push(col);
  }
  return {
    fetchedAt: new Date().toISOString().slice(0, 10),
    sample: true,
    stats: { commits: 418, prs: 29, issues: 14, stars: 24, repos: 18, followers: 32 },
    streak: {
      total: 461,
      current: 9,
      longest: 21,
      longestRange: '2026-08-18 -> 2026-09-07',
      longestStartWeek: 34,
      longestEndWeek: 36
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', percent: 42 },
      { name: 'JavaScript', color: '#F7DF1E', percent: 26 },
      { name: 'CSS', color: '#563D7C', percent: 18 },
      { name: 'HTML', color: '#E34F26', percent: 9 },
      { name: 'Shell', color: '#52B788', percent: 5 }
    ],
    recentCommits: config.recentActivity,
    calendar
  };
}

let ghData;
try {
  ghData = JSON.parse(await fs.readFile(dataPath, 'utf8'));
} catch {
  ghData = buildSampleData();
}

const FALLBACK_ICONS = {
  github: 'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z',
  linkedin: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z',
  instagram: 'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z',
  x: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'
};

function getIconPath(slug) {
  if (simpleIcons) {
    const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
    const icon = simpleIcons[key];
    if (icon?.path) return icon.path;
  }
  return FALLBACK_ICONS[slug] || null;
}

async function embedFontCss(usedText) {
  if (!subsetFont || !fontBuffer) return '';
  try {
    const uniqueChars = [...new Set(usedText + ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:-()>/_@#&')].join('');
    const subset = await subsetFont(fontBuffer, uniqueChars, { targetFormat: 'woff2' });
    const b64 = subset.toString('base64');
    return `@font-face { font-family: 'Bricolage Grotesque Variable'; font-style: normal; font-weight: 200 800; font-display: swap; src: url(data:font/woff2;base64,${b64}) format('woff2'); }`;
  } catch {
    return '';
  }
}

async function wrapSvg({ width, height, title, css, body, textForFont, theme }) {
  const fontFace = await embedFontCss(textForFont);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
    ${fontFace}
    .font-main { font-family: ${config.font.fallback}; }
    ${css}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="16" fill="${theme.card}" stroke="${theme.border}" />
  ${body}
</svg>
`;
}

function sampleBadge(theme, x, y) {
  if (!ghData.sample) return '';
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="84" height="20" rx="5" fill="${theme.tile}" stroke="${theme.border}" />
      <text x="42" y="13.5" text-anchor="middle" font-size="9.5" font-weight="600" letter-spacing="0.06em" fill="${theme.muted}" class="font-main">Sample data</text>
    </g>
  `;
}

// 1. HEADER (1280x400) — Full-width big pixel-square name + dev & full name
function renderHeader(theme) {
  const width = 1280;
  const height = 400;

  const word = config.shortName.toUpperCase().slice(0, 8);
  const cols = word.length * 6 - 1;
  const gridCols = Math.max(cols + 6, 48);
  const gridRows = 9;
  const pSq = 20;
  const pGap = 4.6;
  const totalGridW = gridCols * (pSq + pGap) - pGap;
  const nameStartX = Math.round((width - totalGridW) / 2);
  const nameStartY = 30;
  const offsetCol = Math.floor((gridCols - cols) / 2);
  const offsetRow = 1;

  const isNameCell = (r, c) => {
    const lr = r - offsetRow;
    const lc = c - offsetCol;
    if (lr < 0 || lr >= 7 || lc < 0) return false;
    const charIdx = Math.floor(lc / 6);
    const colInChar = lc % 6;
    if (colInChar === 5 || charIdx >= word.length) return false;
    const glyph = PIXEL_FONT[word[charIdx]] || PIXEL_FONT[' '];
    return glyph[lr][colInChar] === '1';
  };

  const nameCells = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = (nameStartX + c * (pSq + pGap)).toFixed(1);
      const y = (nameStartY + r * (pSq + pGap)).toFixed(1);
      const active = isNameCell(r, c);
      const randLvl = (r * 11 + c * 7) % 3;
      const delay = ((c / gridCols) * 1.4).toFixed(2);
      if (active) {
        nameCells.push(
          `<rect x="${x}" y="${y}" width="${pSq}" height="${pSq}" rx="4" fill="${theme.squares[4]}" style="animation: nameLight 12s ease-in-out ${delay}s infinite;" />`
        );
      } else {
        nameCells.push(
          `<rect x="${x}" y="${y}" width="${pSq}" height="${pSq}" rx="4" fill="${theme.squares[randLvl === 0 ? 0 : 1]}" opacity="0.45" style="animation: bgDim 12s ease-in-out ${delay}s infinite;" />`
        );
      }
    }
  }

  const css = `
    @keyframes nameLight {
      0%, 88%, 100% { fill: ${theme.squares[4]}; opacity: 1; }
      6% { fill: ${theme.squares[1]}; opacity: 0.5; }
      18% { fill: ${theme.squares[4]}; opacity: 1; }
      48% { fill: ${theme.squares[3]}; opacity: 1; }
    }
    @keyframes bgDim {
      0%, 88%, 100% { opacity: 0.35; }
      6% { opacity: 0.8; }
      18% { opacity: 0.35; }
    }
  `;

  const body = `
    <g>${nameCells.join('')}</g>

    <text x="52" y="294" font-size="40" font-weight="700" letter-spacing="-0.02em" fill="${theme.text}" class="font-main">${escapeXml(config.devName)}</text>
    <text x="52" y="328" font-size="18" font-weight="600" fill="${theme.accent}" class="font-main">${escapeXml(config.fullName)}</text>
    <text x="1228" y="294" text-anchor="end" font-size="18" font-weight="600" fill="${theme.text}" class="font-main">${escapeXml(config.role)}</text>
    <text x="1228" y="328" text-anchor="end" font-size="14.5" font-weight="500" fill="${theme.muted}" class="font-main">${escapeXml(config.location)}</text>

    <line x1="52" y1="348" x2="1228" y2="348" stroke="${theme.border}" />
    <text x="52" y="376" font-size="13.5" font-weight="600" fill="${theme.muted}" class="font-main">IndiaSkills 2025 State Bronze Medal  ·  Targeting IndiaSkills 2027 Gold</text>
    <text x="1228" y="376" text-anchor="end" font-size="13.5" font-weight="600" fill="${theme.accent}" class="font-main">github.com/${escapeXml(config.username)}</text>
  `;

  const textForFont = `${config.devName}${config.fullName}${config.role}${config.location}${config.username}IndiaSkills 2025 State Bronze Medal Targeting 2027 Gold github.com/`;
  return wrapSvg({ width, height, title: `${config.devName} — ${config.fullName}`, css, body, textForFont, theme });
}

// 2. ABOUT / RECENT PROJECT LOG — git log --graph (1280x292)
function renderAbout(theme) {
  const width = 1280;
  const height = 292;
  const entries = (ghData.recentCommits?.length ? ghData.recentCommits : config.recentActivity).slice(0, 4);

  const commits = entries.map((item, i) => {
    const y = 96 + i * 48;
    const hash = item.hash || shortHash((item.repo || '') + item.message + item.date);
    const delay = (i * 0.22).toFixed(2);
    const isHead = i === 0;
    const repoLabel = item.repo || 'Profile';

    return `
      <g transform="translate(56, ${y})" style="animation: rowPop 12s ease ${delay}s infinite;">
        <rect x="-4" y="-12" width="12" height="12" rx="3" fill="${isHead ? theme.squares[4] : theme.squares[2]}" />
        <text x="24" y="-2" font-size="13.5" font-weight="700" fill="${theme.accent}" class="font-main">${escapeXml(hash)}</text>
        ${isHead ? `<rect x="94" y="-17" width="112" height="22" rx="5" fill="${theme.tile}" stroke="${theme.border}" /><text x="150" y="-2" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.accent}" class="font-main">HEAD -&gt; main</text>` : ''}
        <rect x="${isHead ? 218 : 94}" y="-17" width="154" height="22" rx="5" fill="${theme.tile}" stroke="${theme.border}" />
        <text x="${isHead ? 295 : 171}" y="-2" text-anchor="middle" font-size="11.5" font-weight="700" fill="${theme.text}" class="font-main">${escapeXml(repoLabel.slice(0, 20))}</text>
        <text x="${isHead ? 388 : 264}" y="-2" font-size="15" font-weight="500" fill="${theme.text}" class="font-main">${escapeXml(item.message)}</text>
        <text x="1176" y="-2" text-anchor="end" font-size="13" font-weight="500" fill="${theme.muted}" class="font-main">${escapeXml(item.date)}</text>
      </g>
    `;
  }).join('');

  const css = `
    @keyframes lineDraw {
      0%, 88%, 100% { stroke-dashoffset: 0; }
      6% { stroke-dashoffset: 190; }
      22% { stroke-dashoffset: 0; }
    }
    @keyframes rowPop {
      0%, 88%, 100% { opacity: 1; }
      6% { opacity: 0.15; }
      18% { opacity: 1; }
    }
  `;

  const body = `
    <text x="40" y="42" font-size="12" font-weight="700" letter-spacing="0.12em" fill="${theme.muted}" class="font-main">GIT LOG --GRAPH · RECENT PROJECT ACTIVITY</text>
    ${sampleBadge(theme, 1154, 24)}
    <line x1="58" y1="90" x2="58" y2="242" stroke="${theme.squares[3]}" stroke-width="2.5" stroke-dasharray="190" style="animation: lineDraw 12s ease infinite;" />
    ${commits}
  `;

  const textForFont = `GIT LOG --GRAPH RECENT PROJECT ACTIVITY HEAD -> main` + entries.map((a) => (a.repo || '') + a.message + a.date + (a.hash || '')).join('');
  return wrapSvg({ width, height, title: 'Recent Project Activity — Git Log', css, body, textForFont, theme });
}

// 3. STATS — half width (630x320)
function renderStats(theme) {
  const width = 630;
  const height = 320;

  const items = [
    { label: 'Commits', value: ghData.stats.commits },
    { label: 'PRs', value: ghData.stats.prs },
    { label: 'Issues', value: ghData.stats.issues },
    { label: 'Stars', value: ghData.stats.stars },
    { label: 'Repos', value: ghData.stats.repos }
  ];

  const towers = items.map((item, colIdx) => {
    const blocksCount = Math.min(11, Math.max(1, Math.round(Math.log10(item.value + 1) * 3.8)));
    const cx = 76 + colIdx * 112;
    const baseY = 248;
    const blockH = 12;
    const gap = 3;

    const blocks = [];
    for (let b = 0; b < blocksCount; b++) {
      const y = baseY - (b + 1) * (blockH + gap);
      const shadeIdx = Math.min(4, Math.max(1, Math.floor((b / 10) * 4) + 1));
      const delay = (colIdx * 0.12 + b * 0.05).toFixed(2);
      blocks.push(
        `<rect x="${cx - 24}" y="${y}" width="48" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}" style="animation: dropBlock 12s ease ${delay}s infinite;" />`
      );
    }

    const numY = baseY - blocksCount * (blockH + gap) - 10;
    return `
      <g>
        ${blocks.join('')}
        <text x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}" class="font-main">${item.value}</text>
        <text x="${cx}" y="280" text-anchor="middle" font-size="12.5" font-weight="600" fill="${theme.muted}" class="font-main">${item.label}</text>
      </g>
    `;
  }).join('');

  const css = `
    @keyframes dropBlock {
      0%, 88%, 100% { opacity: 1; transform: translateY(0); }
      6% { opacity: 0.1; transform: translateY(-10px); }
      18% { opacity: 1; transform: translateY(0); }
    }
  `;

  const body = `
    <text x="32" y="40" font-size="12" font-weight="700" letter-spacing="0.12em" fill="${theme.muted}" class="font-main">GITHUB STATS (LOG SCALE)</text>
    ${sampleBadge(theme, 514, 22)}
    ${towers}
  `;

  const textForFont = `GITHUB STATS (LOG SCALE) Commits PRs Issues Stars Repos ${items.map((i) => i.value).join('')}`;
  return wrapSvg({ width, height, title: 'GitHub Stats', css, body, textForFont, theme });
}

// 4. LANGUAGES — half width (630x320) 10x10 grid
function renderLanguages(theme) {
  const width = 630;
  const height = 320;

  const langs = ghData.languages.slice(0, 5);
  const cellsColors = [];
  for (const l of langs) {
    for (let k = 0; k < l.percent && cellsColors.length < 100; k++) {
      cellsColors.push(l.color);
    }
  }
  while (cellsColors.length < 100) cellsColors.push(theme.squares[0]);

  const sq = 17;
  const gap = 3.5;
  const startX = 34;
  const startY = 72;
  const gridCells = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = (startX + c * (sq + gap)).toFixed(1);
    const y = (startY + r * (sq + gap)).toFixed(1);
    const delay = (i * 0.014).toFixed(2);
    gridCells.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cellsColors[i]}" style="transform-box: fill-box; transform-origin: center; animation: wafflePop 12s ease ${delay}s infinite;" />`
    );
  }

  const legend = langs.map((l, i) => {
    const y = 92 + i * 38;
    return `
      <g transform="translate(274, ${y})">
        <rect x="0" y="-11" width="14" height="14" rx="3.5" fill="${l.color}" />
        <text x="24" y="0" font-size="14.5" font-weight="600" fill="${theme.text}" class="font-main">${escapeXml(l.name)}</text>
        <text x="318" y="0" text-anchor="end" font-size="14" font-weight="600" fill="${theme.muted}" class="font-main">${l.percent}%</text>
      </g>
    `;
  }).join('');

  const css = `
    @keyframes wafflePop {
      0%, 88%, 100% { opacity: 1; transform: scale(1); }
      6% { opacity: 0.15; transform: scale(0.75); }
      18% { opacity: 1; transform: scale(1); }
    }
  `;

  const body = `
    <text x="32" y="40" font-size="12" font-weight="700" letter-spacing="0.12em" fill="${theme.muted}" class="font-main">LANGUAGES · 100 SQUARES</text>
    ${sampleBadge(theme, 514, 22)}
    <g>${gridCells.join('')}</g>
    ${legend}
  `;

  const textForFont = `LANGUAGES · 100 SQUARES` + langs.map((l) => l.name + l.percent + '%').join('');
  return wrapSvg({ width, height, title: 'Languages Breakdown', css, body, textForFont, theme });
}

// 5. STREAK — full width (1280x260)
function renderStreak(theme) {
  const width = 1280;
  const height = 260;

  const weeks = ghData.calendar.slice(-52);
  const sq = 14.5;
  const gap = 4.2;
  const startX = 40;
  const startY = 74;

  const levelFor = (n) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4);
  const sW = ghData.streak.longestStartWeek ?? 34;
  const eW = ghData.streak.longestEndWeek ?? 36;

  const cells = [];
  for (let w = 0; w < weeks.length; w++) {
    for (let d = 0; d < weeks[w].length; d++) {
      const count = weeks[w][d];
      const lvl = levelFor(count);
      const isStreak = w >= sW && w <= eW && count > 0;
      const x = (startX + w * (sq + gap)).toFixed(1);
      const y = (startY + d * (sq + gap)).toFixed(1);
      const delay = isStreak ? ((w - sW) * 0.25 + d * 0.04).toFixed(2) : (w * 0.02).toFixed(2);
      const anim = isStreak ? `style="animation: streakGlow 12s ease ${delay}s infinite;"` : '';
      cells.push(`<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[isStreak ? 4 : lvl]}" ${anim} />`);
    }
  }

  const css = `
    @keyframes streakGlow {
      0%, 88%, 100% { opacity: 1; }
      10% { opacity: 0.25; }
      28% { opacity: 1; }
    }
  `;

  const body = `
    <text x="40" y="42" font-size="12" font-weight="700" letter-spacing="0.12em" fill="${theme.muted}" class="font-main">YEARLY CONTRIBUTIONS &amp; LONGEST STREAK</text>
    ${sampleBadge(theme, 1154, 24)}
    <g>${cells.join('')}</g>

    <g transform="translate(1036, 72)">
      <rect x="0" y="0" width="204" height="142" rx="12" fill="${theme.tile}" stroke="${theme.border}" />
      <text x="18" y="28" font-size="11" font-weight="600" fill="${theme.muted}" class="font-main">TOTAL CONTRIBUTIONS</text>
      <text x="18" y="52" font-size="22" font-weight="700" fill="${theme.text}" class="font-main">${ghData.streak.total}</text>

      <text x="18" y="80" font-size="11" font-weight="600" fill="${theme.muted}" class="font-main">CURRENT: <tspan fill="${theme.text}">${ghData.streak.current} days</tspan></text>
      <text x="18" y="106" font-size="11" font-weight="600" fill="${theme.muted}" class="font-main">LONGEST: <tspan fill="${theme.accent}" font-weight="700">${ghData.streak.longest} days</tspan></text>
      <text x="18" y="126" font-size="10.5" fill="${theme.muted}" class="font-main">${escapeXml(ghData.streak.longestRange)}</text>
    </g>
  `;

  const textForFont = `YEARLY CONTRIBUTIONS & LONGEST STREAK TOTAL CONTRIBUTIONS CURRENT LONGEST days ${ghData.streak.total}${ghData.streak.current}${ghData.streak.longest}${ghData.streak.longestRange}`;
  return wrapSvg({ width, height, title: 'Contribution Streak', css, body, textForFont, theme });
}

// 6a. PROJECTS HEADING (1280x64)
function renderProjectsHeading(theme) {
  const width = 1280;
  const height = 64;
  const body = `
    <rect x="32" y="24" width="14" height="14" rx="3.5" fill="${theme.squares[4]}" />
    <text x="58" y="36" font-size="14" font-weight="700" letter-spacing="0.1em" fill="${theme.text}" class="font-main">FEATURED PROJECTS</text>
    <text x="1244" y="36" text-anchor="end" font-size="12.5" font-weight="500" fill="${theme.muted}" class="font-main">Click any card to open repository</text>
  `;
  return wrapSvg({ width, height, title: 'Featured Projects', css: '', body, textForFont: 'FEATURED PROJECTS Click any card to open repository', theme });
}

// 6b. PROJECT CARD — half width (630x192)
function renderProject(theme, project) {
  const width = 630;
  const height = 192;
  const descLines = wrapText(project.description, 58).slice(0, 2);

  const tags = project.tags.slice(0, 3).map((t, i) => {
    const x = 180 + i * 94;
    return `
      <g transform="translate(${x}, 140)">
        <rect x="0" y="0" width="84" height="24" rx="6" fill="${theme.tile}" stroke="${theme.border}" />
        <text x="42" y="16" text-anchor="middle" font-size="11" font-weight="600" fill="${theme.muted}" class="font-main">${escapeXml(t)}</text>
      </g>
    `;
  }).join('');

  const body = `
    <rect x="28" y="32" width="12" height="12" rx="3" fill="${theme.squares[3]}" />
    <text x="50" y="43" font-size="20" font-weight="700" fill="${theme.text}" class="font-main">${escapeXml(project.name)}</text>
    <text x="600" y="43" text-anchor="end" font-size="18" font-weight="700" fill="${theme.accent}" class="font-main">-&gt;</text>

    <text x="28" y="80" font-size="15" fill="${theme.muted}" class="font-main">${escapeXml(descLines[0] || '')}</text>
    <text x="28" y="102" font-size="15" fill="${theme.muted}" class="font-main">${escapeXml(descLines[1] || '')}</text>

    <line x1="28" y1="124" x2="602" y2="124" stroke="${theme.border}" />
    <circle cx="34" cy="152" r="5" fill="${project.languageColor || theme.squares[3]}" />
    <text x="48" y="156" font-size="13" font-weight="600" fill="${theme.text}" class="font-main">${escapeXml(project.language)}</text>
    ${tags}
  `;

  const textForFont = `${project.name} -> ${project.description} ${project.language} ${project.tags.join(' ')}`;
  return wrapSvg({ width, height, title: `Project: ${project.name}`, css: '', body, textForFont, theme });
}

// 7. LINKS — 4 buttons (300x74)
function renderLink(theme, link) {
  const width = 300;
  const height = 74;
  const iconPath = getIconPath(link.slug);
  const iconEl = iconPath
    ? `<g transform="translate(22, 24) scale(1.1)"><path d="${iconPath}" fill="${theme.accent}" /></g>`
    : `<rect x="22" y="25" width="22" height="22" rx="6" fill="${theme.squares[4]}" />`;

  const body = `
    ${iconEl}
    <text x="62" y="34" font-size="16" font-weight="700" fill="${theme.text}" class="font-main">${escapeXml(link.name)}</text>
    <text x="62" y="54" font-size="12.5" font-weight="500" fill="${theme.muted}" class="font-main">${escapeXml(link.handle)}</text>
  `;

  return wrapSvg({ width, height, title: `${link.name} — ${link.handle}`, css: '', body, textForFont: `${link.name} ${link.handle}`, theme });
}

// 8. FOOTER (1280x110)
function renderFooter(theme) {
  const width = 1280;
  const height = 110;
  const totalSq = 28;
  const barSquares = Array.from({ length: totalSq }, (_, i) => {
    const x = 280 + i * 24;
    const delay = (i * 0.06).toFixed(2);
    return `<rect x="${x}" y="47" width="16" height="16" rx="3.5" fill="${theme.squares[4]}" style="animation: barFill 12s ease ${delay}s infinite;" />`;
  }).join('');

  const css = `
    @keyframes barFill {
      0%, 88%, 100% { fill: ${theme.squares[4]}; opacity: 1; }
      6% { fill: ${theme.squares[0]}; opacity: 0.4; }
      26% { fill: ${theme.squares[4]}; opacity: 1; }
    }
  `;

  const body = `
    <text x="40" y="60" font-size="15" font-weight="700" fill="${theme.text}" class="font-main">$ git push origin main</text>
    <g>${barSquares}</g>
    <text x="1240" y="60" text-anchor="end" font-size="14.5" font-weight="600" fill="${theme.accent}" class="font-main">Everything up-to-date</text>
  `;

  return wrapSvg({ width, height, title: 'Footer — git push origin main', css, body, textForFont: '$ git push origin main Everything up-to-date', theme });
}

await fs.rm(cardsDir, { recursive: true, force: true });
await fs.mkdir(cardsDir, { recursive: true });

const cardSpecs = [
  { id: 'header', fn: (t) => renderHeader(t) },
  { id: 'about', fn: (t) => renderAbout(t) },
  { id: 'stats', fn: (t) => renderStats(t) },
  { id: 'languages', fn: (t) => renderLanguages(t) },
  { id: 'streak', fn: (t) => renderStreak(t) },
  { id: 'projects-heading', fn: (t) => renderProjectsHeading(t) },
  ...config.projects.map((p, idx) => ({ id: `project-${idx}`, fn: (t) => renderProject(t, p) })),
  ...config.links.map((l, idx) => ({ id: `link-${idx}`, fn: (t) => renderLink(t, l) })),
  { id: 'footer', fn: (t) => renderFooter(t) }
];

for (const spec of cardSpecs) {
  for (const mode of ['light', 'dark']) {
    const svg = await spec.fn(config.themes[mode]);
    await fs.writeFile(path.join(cardsDir, `${spec.id}-${mode}.svg`), svg, 'utf8');
  }
}

function pictureBlock(cardId, alt, widthAttr) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${cardId}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${cardId}-light.svg" />
  <img alt="${escapeXml(alt)}" src="profile/cards/${cardId}-light.svg" width="${widthAttr}" />
</picture>`;
}

const projectRows = [
  config.projects.slice(0, 2).map((p, i) => `<a href="${p.url}">\n${pictureBlock(`project-${i}`, `${p.name} — ${p.description}`, '49%')}\n</a>`).join('\n'),
  config.projects.slice(2, 4).map((p, i) => `<a href="${p.url}">\n${pictureBlock(`project-${i + 2}`, `${p.name} — ${p.description}`, '49%')}\n</a>`).join('\n')
].join('\n<br />\n');

const socialLinksHtml = config.links.map((l, i) => `<a href="${l.url}">\n${pictureBlock(`link-${i}`, `${l.name} (${l.handle})`, '23%')}\n</a>`).join('\n');

const readmeContent = `<div align="center">

${pictureBlock('header', `${config.devName} (${config.fullName}) — ${config.role}`, '100%')}

<br />

${pictureBlock('about', 'Recent Project Activity — git log --graph', '100%')}

<br />

${pictureBlock('stats', 'GitHub Stats', '49%')}
${pictureBlock('languages', 'Languages Breakdown', '49%')}

<br />

${pictureBlock('streak', 'Yearly Contributions & Longest Streak', '100%')}

<br />

${pictureBlock('projects-heading', 'Featured Projects', '100%')}

${projectRows}

<br />

${socialLinksHtml}

<br />

${pictureBlock('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;

await fs.writeFile(path.join(rootDir, 'README.md'), readmeContent, 'utf8');
await fs.writeFile(path.join(rootDir, 'portfolio.readme.md'), readmeContent, 'utf8');

const cacheBust = Date.now();
const previewHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXml(config.devName)} — Profile README Preview</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..700&display=swap" rel="stylesheet" />
  <style>
    body { margin: 0; font-family: 'Bricolage Grotesque', system-ui, sans-serif; background: #E5E0D8; padding: 32px 16px; }
    .stack { max-width: 896px; margin: 0 auto 48px; padding: 28px; border-radius: 20px; }
    .light { background: #FAF7F2; color: #14221B; border: 1px solid #DFD7C8; }
    .dark { background: #0B120E; color: #FAF7F2; border: 1px solid #213329; }
    h2 { margin: 0 0 18px; font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.7; }
    .row { display: flex; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
    .full { width: 100%; display: block; margin-bottom: 12px; }
    .half { width: 49%; }
    .quarter { width: 23.5%; }
    img { width: 100%; height: auto; display: block; }
  </style>
</head>
<body>
  ${['light', 'dark'].map((mode) => `
    <section class="stack ${mode}">
      <h2>${mode} mode preview (GitHub README width)</h2>
      <img class="full" src="cards/header-${mode}.svg?v=${cacheBust}" alt="Header" />
      <img class="full" src="cards/about-${mode}.svg?v=${cacheBust}" alt="Recent Project Activity" />
      <div class="row">
        <img class="half" src="cards/stats-${mode}.svg?v=${cacheBust}" alt="Stats" />
        <img class="half" src="cards/languages-${mode}.svg?v=${cacheBust}" alt="Languages" />
      </div>
      <img class="full" src="cards/streak-${mode}.svg?v=${cacheBust}" alt="Streak" />
      <img class="full" src="cards/projects-heading-${mode}.svg?v=${cacheBust}" alt="Projects Heading" />
      <div class="row">
        <a class="half" href="${config.projects[0].url}"><img src="cards/project-0-${mode}.svg?v=${cacheBust}" alt="${escapeXml(config.projects[0].name)}" /></a>
        <a class="half" href="${config.projects[1].url}"><img src="cards/project-1-${mode}.svg?v=${cacheBust}" alt="${escapeXml(config.projects[1].name)}" /></a>
      </div>
      <div class="row">
        <a class="half" href="${config.projects[2].url}"><img src="cards/project-2-${mode}.svg?v=${cacheBust}" alt="${escapeXml(config.projects[2].name)}" /></a>
        <a class="half" href="${config.projects[3].url}"><img src="cards/project-3-${mode}.svg?v=${cacheBust}" alt="${escapeXml(config.projects[3].name)}" /></a>
      </div>
      <div class="row">
        ${config.links.map((l, i) => `<a class="quarter" href="${l.url}"><img src="cards/link-${i}-${mode}.svg?v=${cacheBust}" alt="${escapeXml(l.name)}" /></a>`).join('')}
      </div>
      <img class="full" src="cards/footer-${mode}.svg?v=${cacheBust}" alt="Footer" />
    </section>
  `).join('')}
</body>
</html>
`;

await fs.writeFile(path.join(__dirname, 'preview.html'), previewHtml, 'utf8');
console.log(`Rendered ${cardSpecs.length * 2} SVG cards, README.md, portfolio.readme.md, and profile/preview.html`);
