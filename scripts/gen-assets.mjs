import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const EXE = '/opt/pw-browsers/chromium_headless_shell-1194/chrome-linux/headless_shell';
mkdirSync('public/icons', { recursive: true });

const MONO = "'DejaVu Sans Mono','Menlo','Consolas',monospace";

function iconHTML(size, maskable) {
  const pad = maskable ? Math.round(size * 0.16) : Math.round(size * 0.06);
  const mtn = Math.round(size * (maskable ? 0.74 : 0.86));
  const face = Math.round(size * 0.30);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;width:${size}px;height:${size}px;background:#000;overflow:hidden}
    .frame{position:absolute;inset:${Math.round(size*0.03)}px;border:${Math.max(2,Math.round(size*0.012))}px solid #AA5500;border-radius:${Math.round(size*0.06)}px}
    .mtn{position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);
      font:${mtn}px ${MONO};color:#555555;line-height:1;}
    .mtn2{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);
      font:${Math.round(mtn*0.6)}px ${MONO};color:#AAAAAA;line-height:1;}
    .face{position:absolute;left:50%;top:53%;transform:translate(-50%,-50%);
      font:${face}px ${MONO};color:#FFFF55;line-height:1;text-shadow:0 0 ${Math.round(size*0.025)}px #AA5500,0 0 ${Math.round(size*0.05)}px #AA5500}
    .base{position:absolute;left:0;right:0;bottom:${maskable ? pad : Math.round(size*0.14)}px;text-align:center;
      font:${Math.round(size*0.085)}px ${MONO};color:#00AA00;letter-spacing:3px}
  </style></head><body>
    <div class="mtn">▲</div>
    <div class="mtn2">▲</div>
    <div class="face">☺</div>
    <div class="base">''''''''''''</div>
    ${maskable ? '' : '<div class="frame"></div>'}
  </body></html>`;
}

function faviconSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#000000"/>
  <text x="32" y="42" font-family="monospace" font-size="34" fill="#555555" text-anchor="middle">▲</text>
  <text x="32" y="38" font-family="monospace" font-size="21" fill="#AAAAAA" text-anchor="middle">▲</text>
  <text x="32" y="46" font-family="monospace" font-size="20" fill="#FFFF55" text-anchor="middle">☺</text>
  <text x="32" y="58" font-family="monospace" font-size="12" fill="#00AA00" text-anchor="middle">'''''</text>
</svg>`;
}

function socialHTML() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html,body{margin:0;padding:0;width:1200px;height:630px;background:#000;overflow:hidden;font-family:${MONO}}
    .wrap{position:absolute;inset:0;padding:56px 64px;box-sizing:border-box}
    .frame{position:absolute;inset:22px;border:3px solid #AA5500;border-radius:10px}
    h1{margin:0;font-size:104px;letter-spacing:6px;color:#FFFF55;text-shadow:4px 4px 0 #AA5500}
    .sub{margin:10px 0 0;font-size:30px;color:#55FFFF}
    .homage{margin:20px 0 0;font-size:22px;color:#AAAAAA}
    .glyphs{position:absolute;left:64px;bottom:120px;font-size:56px;letter-spacing:14px}
    .strike{position:absolute;left:64px;bottom:56px;font-size:26px;color:#55FF55;letter-spacing:3px}
    .scene{position:absolute;right:60px;top:150px;font-size:26px;line-height:1.15;white-space:pre;color:#555555}
    .c2{color:#AAAAAA}.cy{color:#FFFF55}.cg{color:#00AA00}.cb{color:#AA5500}.cr{color:#FF5555}.cc{color:#55FFFF}
  </style></head><body>
    <div class="wrap">
      <h1>DELVEKEEP</h1>
      <div class="sub">a small fortress about a single hill</div>
      <div class="homage">▲ a touch homage to Dwarf Fortress — 16 colors, CP437, offline</div>
      <div class="glyphs"><span class="cy">☺</span><span class="cg">♣</span><span class="c2">█</span><span class="cb">▲</span><span class="cc">♦</span><span class="cr">g</span></div>
      <div class="strike">STRIKE THE EARTH</div>
    </div>
    <div class="scene"><span class="c2">      ▲▲▲</span>
<span class="c2">    ▲█████▲</span>
<span class="cb">   ███</span><span class="cy">☺</span><span class="cb">███</span>
<span class="c2">  ██</span><span class="cy">&gt;</span><span class="c2">███</span><span class="cy">&lt;</span><span class="c2">██</span>
<span class="cg"> '''''''''''''</span>
<span class="cc">   ♦   </span><span class="cr">g g</span></div>
    <div class="frame"></div>
  </body></html>`;
}

const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox', '--force-color-profile=srgb'] });

async function shot(html, w, h, path) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.waitForTimeout(120);
  const buf = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } });
  writeFileSync(path, buf);
  await page.close();
  console.log('wrote', path);
}

await shot(iconHTML(512, false), 512, 512, 'public/icons/icon-512.png');
await shot(iconHTML(192, false), 192, 192, 'public/icons/icon-192.png');
await shot(iconHTML(180, false), 180, 180, 'public/icons/apple-touch-icon.png');
await shot(iconHTML(512, true), 512, 512, 'public/icons/maskable-512.png');
await shot(socialHTML(), 1200, 630, 'public/social.png');
writeFileSync('public/icons/favicon.svg', faviconSVG());
console.log('wrote public/icons/favicon.svg');

await browser.close();
