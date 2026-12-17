// Generates stylised, self-contained SVG food illustrations for the demo menu.
// Run with: npm run generate:food
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../public/food');
mkdirSync(outDir, { recursive: true });

const W = 480;
const H = 360;

const shadow = (cx = 240, cy = 282, rx = 150, ry = 24) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#0b1226" opacity=".22" filter="url(#blur)"/>`;

const steam = (x, y, color = '#ffffff', opacity = 0.6) => `
  <g fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" opacity="${opacity}" filter="url(#soft)">
    <path d="M${x} ${y} c-12 -18 12 -28 0 -48 c-9 -15 7 -24 3 -38"/>
    <path d="M${x + 38} ${y + 6} c-10 -15 10 -24 0 -42 c-8 -12 6 -20 2 -32" opacity=".8"/>
    <path d="M${x + 74} ${y + 12} c-8 -13 8 -21 0 -36" opacity=".55"/>
  </g>`;

function wrap({ bg1, bg2, glow, body, deco = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="60%">
      <stop offset="0" stop-color="${glow}" stop-opacity=".85"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <filter id="drop" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#0b1226" flood-opacity=".25"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <circle cx="60" cy="52" r="88" fill="#fff" opacity=".07"/>
  <circle cx="430" cy="300" r="120" fill="#fff" opacity=".06"/>
  <circle cx="404" cy="64" r="34" fill="#fff" opacity=".09"/>
  <circle cx="42" cy="296" r="18" fill="#fff" opacity=".1"/>
  ${deco}
  ${body}
</svg>
`;
}

const plate = (cx = 240, cy = 226, rx = 150, ry = 62, rim = '#ffffff', inner = '#eef1f8') => `
  <ellipse cx="${cx}" cy="${cy + 10}" rx="${rx}" ry="${ry}" fill="#0b1226" opacity=".18" filter="url(#blur)"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${rim}"/>
  <ellipse cx="${cx}" cy="${cy - 2}" rx="${rx - 20}" ry="${ry - 12}" fill="${inner}"/>
  <ellipse cx="${cx}" cy="${cy - 4}" rx="${rx - 44}" ry="${ry - 24}" fill="#ffffff" opacity=".7"/>`;

const bowl = (cx, cy, rx, color, rim = '#ffffff', depth = 70) => `
  <path d="M${cx - rx} ${cy} C${cx - rx + 8} ${cy + depth} ${cx - rx * 0.45} ${cy + depth + 18} ${cx} ${cy + depth + 18}
           C${cx + rx * 0.45} ${cy + depth + 18} ${cx + rx - 8} ${cy + depth} ${cx + rx} ${cy} Z" fill="${rim}" filter="url(#drop)"/>
  <path d="M${cx - rx + 18} ${cy + 20} C${cx - rx + 34} ${cy + depth - 6} ${cx - rx * 0.4} ${cy + depth + 4} ${cx} ${cy + depth + 4}
           C${cx + rx * 0.4} ${cy + depth + 4} ${cx + rx - 34} ${cy + depth - 6} ${cx + rx - 18} ${cy + 20} Z" fill="#0b1226" opacity=".07"/>
  <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${rx * 0.34}" fill="${rim}"/>
  <ellipse cx="${cx}" cy="${cy + 1}" rx="${rx - 13}" ry="${rx * 0.34 - 9}" fill="${color}"/>`;

const leaf = (x, y, s = 1, rot = 0, fill = '#2f9e63') =>
  `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
    <path d="M0 0 C10 -14 26 -16 36 -4 C26 8 10 10 0 0 Z" fill="${fill}"/>
    <path d="M3 -1 C14 -3 24 -6 33 -4" stroke="#d7f5e3" stroke-width="1.6" fill="none" opacity=".7"/>
  </g>`;

const onionRing = (x, y, r, fill = '#f7d7f0') =>
  `<g><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.5}" fill="${fill}"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.62}" ry="${r * 0.28}" fill="#8e4f9a" opacity=".55"/></g>`;

const lemon = (x, y, r = 26, rot = -20) => `
  <g transform="translate(${x} ${y}) rotate(${rot})">
    <path d="M${-r} 0 A${r} ${r} 0 0 1 ${r} 0 Z" fill="#ffe066"/>
    <path d="M${-r + 5} 0 A${r - 5} ${r - 5} 0 0 1 ${r - 5} 0 Z" fill="#fff3a6"/>
    <g stroke="#ffe066" stroke-width="2.4">
      <line x1="0" y1="0" x2="0" y2="${-r + 7}"/><line x1="0" y1="0" x2="${-r * 0.62}" y2="${-r * 0.62}"/>
      <line x1="0" y1="0" x2="${r * 0.62}" y2="${-r * 0.62}"/><line x1="0" y1="0" x2="${-r * 0.86}" y2="${-r * 0.24}"/>
      <line x1="0" y1="0" x2="${r * 0.86}" y2="${-r * 0.24}"/>
    </g>
  </g>`;

const chick = (x, y, c = '#f6c76b', hi = '#ffe2a3') => `
  <g><ellipse cx="${x}" cy="${y}" rx="34" ry="24" fill="${c}"/><ellipse cx="${x - 8}" cy="${y - 8}" rx="18" ry="9" fill="${hi}" opacity=".85"/>
  <g stroke="#8b4a1f" stroke-width="4" stroke-linecap="round" opacity=".55">
    <path d="M${x - 18} ${y - 2} l12 8"/><path d="M${x + 2} ${y - 8} l14 7"/><path d="M${x - 6} ${y + 8} l10 4"/>
  </g></g>`;

const kinds = {
  curry: ({ sauce = '#e8662c', sauce2 = '#c2410c', garnish = '#3fa86a', bowlColor = '#ffffff' }) => `
    ${shadow(240, 292, 140, 22)}
    ${steam(206, 150)}
    <ellipse cx="240" cy="266" rx="120" ry="34" fill="#0b1226" opacity=".12" filter="url(#blur)"/>
    <path d="M126 232 C132 292 186 322 240 322 C294 322 348 292 354 232 Z" fill="#f4f6fb"/>
    <path d="M148 246 C160 288 200 306 240 306 C280 306 320 288 332 246 Z" fill="#dfe4f0" opacity=".7"/>
    <ellipse cx="240" cy="228" rx="116" ry="46" fill="#ffffff"/>
    <ellipse cx="240" cy="230" rx="102" ry="37" fill="url(#curry${sauce.slice(1)})" style="fill:${sauce}"/>
    <ellipse cx="240" cy="236" rx="96" ry="31" fill="${sauce2}" opacity=".55"/>
    <path d="M168 224 C196 206 282 204 318 222 C296 214 202 214 168 224 Z" fill="#ffffff" opacity=".28"/>
    <path d="M182 234 C206 250 236 222 262 238 C284 252 304 234 312 224" fill="none" stroke="#fff3e0" stroke-width="7" stroke-linecap="round" opacity=".85"/>
    <path d="M190 244 C214 256 238 236 258 246" fill="none" stroke="#fff3e0" stroke-width="5" stroke-linecap="round" opacity=".6"/>
    <g fill="${garnish}"><circle cx="212" cy="222" r="4"/><circle cx="226" cy="230" r="3.4"/><circle cx="268" cy="226" r="4"/><circle cx="252" cy="218" r="3"/></g>
    ${leaf(268, 232, 0.7, -30, '#4fbf7f')}
  `,

  tikka: () => `
    ${shadow(240, 280, 160, 22)}
    ${plate(240, 224, 168, 68)}
    ${steam(196, 142)}
    ${chick(190, 204)}${chick(252, 190)}${chick(304, 212)}${chick(226, 232)}${chick(282, 234)}
    <g stroke="#c98a3c" stroke-width="5" stroke-linecap="round"><line x1="140" y1="222" x2="340" y2="180"/></g>
    ${onionRing(168, 250, 28)}${onionRing(196, 258, 22)}
    ${lemon(326, 252, 24, 14)}
    ${leaf(160, 196, 0.65, -24, '#3fa86a')}
  `,

  biryani: () => `
    ${shadow(240, 280, 160, 22)}
    ${plate(240, 222, 170, 70, '#ffffff', '#f6f1e7')}
    ${steam(196, 136)}
    <path d="M150 226 C150 168 190 132 240 132 C292 132 334 168 334 226 C306 248 176 248 150 226 Z" fill="#f7e7c6"/>
    <path d="M168 212 C176 168 208 146 248 146 C286 150 314 176 318 214 C284 232 200 234 168 212 Z" fill="#f2d7a4"/>
    <g fill="#ffffff" opacity=".92">
      <rect x="186" y="186" width="9" height="24" rx="4.5" transform="rotate(-28 190 198)"/>
      <rect x="208" y="168" width="9" height="26" rx="4.5" transform="rotate(22 212 181)"/>
      <rect x="238" y="160" width="9" height="26" rx="4.5" transform="rotate(-14 242 173)"/>
      <rect x="264" y="178" width="9" height="24" rx="4.5" transform="rotate(38 268 190)"/>
      <rect x="290" y="192" width="9" height="22" rx="4.5" transform="rotate(-32 294 203)"/>
      <rect x="220" y="200" width="9" height="24" rx="4.5" transform="rotate(64 224 212)"/>
      <rect x="250" y="204" width="9" height="22" rx="4.5" transform="rotate(-58 254 215)"/>
    </g>
    <g fill="#f2a531"><rect x="196" y="200" width="8" height="22" rx="4" transform="rotate(40 200 211)"/><rect x="274" y="186" width="8" height="24" rx="4" transform="rotate(-40 278 198)"/></g>
    <g fill="#5aa84f"><circle cx="210" cy="190" r="4.2"/><circle cx="246" cy="182" r="4.2"/><circle cx="276" cy="210" r="4.2"/><circle cx="232" cy="216" r="4"/></g>
    <g fill="#9c5a2c"><path d="M218 164 c10 -8 26 -6 34 2 c-10 2 -22 2 -34 -2 Z"/><path d="M260 174 c10 -6 22 -4 28 2 c-8 2 -18 2 -28 -2 Z"/></g>
    ${leaf(296, 176, 0.7, -36, '#2f9e63')}
  `,

  roll: () => `
    ${shadow(240, 280, 150, 22)}
    ${plate(240, 226, 162, 66)}
    ${[0, 1, 2].map((i) => {
      const x = 150 + i * 46;
      const y = 232 - i * 14;
      return `<g transform="rotate(-24 ${x + 40} ${y})" filter="url(#drop)">
        <rect x="${x}" y="${y - 26}" width="132" height="48" rx="24" fill="#e9a23b"/>
        <rect x="${x}" y="${y - 26}" width="132" height="48" rx="24" fill="none" stroke="#c77a1c" stroke-width="3" opacity=".5"/>
        <ellipse cx="${x + 132}" cy="${y - 2}" rx="15" ry="22" fill="#f3c26b"/>
        <ellipse cx="${x + 132}" cy="${y - 2}" rx="9" ry="15" fill="#7fae4a"/>
        <ellipse cx="${x + 132}" cy="${y - 6}" rx="5" ry="8" fill="#ef8b4a"/>
        <path d="M${x + 18} ${y - 14} H${x + 100}" stroke="#ffe0a1" stroke-width="5" stroke-linecap="round" opacity=".65"/>
      </g>`;
    }).join('')}
    ${bowl(338, 252, 42, '#d6452b', '#ffffff', 30)}
    ${leaf(136, 208, 0.6, -30, '#3fa86a')}
  `,

  papad: () => `
    ${shadow(240, 280, 156, 22)}
    ${plate(240, 228, 164, 66)}
    <g filter="url(#drop)">
      <ellipse cx="212" cy="212" rx="88" ry="46" fill="#f0bf6a" transform="rotate(-8 212 212)"/>
      <ellipse cx="270" cy="222" rx="86" ry="44" fill="#eab055" transform="rotate(10 270 222)"/>
      <ellipse cx="238" cy="236" rx="78" ry="36" fill="#f7cf85" transform="rotate(2 238 236)"/>
    </g>
    <g fill="#b97a2a" opacity=".55">
      <circle cx="196" cy="206" r="3"/><circle cx="236" cy="202" r="2.4"/><circle cx="262" cy="214" r="3"/><circle cx="286" cy="226" r="2.6"/>
      <circle cx="222" cy="236" r="2.6"/><circle cx="252" cy="244" r="3"/><circle cx="290" cy="240" r="2.2"/><circle cx="176" cy="220" r="2.4"/>
    </g>
    <g fill="#4c9a52" opacity=".8"><circle cx="248" cy="220" r="2.4"/><circle cx="208" cy="232" r="2.2"/><circle cx="276" cy="206" r="2.2"/></g>
    ${bowl(340, 246, 40, '#3f9a52', '#ffffff', 30)}
    ${lemon(140, 244, 22, -18)}
  `,

  dosa: () => `
    ${shadow(240, 284, 160, 22)}
    ${plate(240, 226, 172, 68, '#ffffff', '#eef1f8')}
    ${steam(200, 130)}
    <g filter="url(#drop)">
      <path d="M138 236 C142 170 190 128 248 128 C310 130 350 176 348 232 C300 252 190 254 138 236 Z" fill="#f0b451"/>
      <path d="M160 222 C170 174 204 146 250 146 C296 148 326 180 330 218 C288 234 202 236 160 222 Z" fill="#e39a2f"/>
      <path d="M210 214 C232 172 272 156 306 172 C302 202 268 222 226 226 Z" fill="#c97c1f" opacity=".65"/>
      <g fill="#8f5316" opacity=".55"><ellipse cx="230" cy="196" rx="12" ry="5" transform="rotate(-30 230 196)"/><ellipse cx="270" cy="182" rx="10" ry="4" transform="rotate(-20 270 182)"/><ellipse cx="190" cy="214" rx="9" ry="4"/></g>
      <path d="M168 210 C190 168 226 146 258 146" fill="none" stroke="#ffe0a1" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    </g>
    ${bowl(150, 256, 38, '#f4f1e6', '#ffffff', 26)}
    ${bowl(332, 256, 38, '#e0782f', '#ffffff', 26)}
    ${leaf(316, 160, 0.62, -30, '#2f9e63')}
  `,

  naan: () => `
    ${shadow(240, 282, 156, 22)}
    ${plate(240, 228, 166, 66)}
    ${steam(214, 136)}
    <g filter="url(#drop)">
      <path d="M128 232 C118 186 160 142 226 136 C270 132 322 142 342 178 C362 214 334 254 282 262 C226 272 142 264 128 232 Z" fill="#f2c777"/>
      <path d="M150 226 C146 190 180 158 230 152 C270 150 308 158 322 184 C336 212 314 240 276 246 C232 254 162 250 150 226 Z" fill="#f8d896"/>
      <g fill="#b8742a" opacity=".6"><ellipse cx="190" cy="196" rx="14" ry="7" transform="rotate(-24 190 196)"/><ellipse cx="256" cy="172" rx="12" ry="6" transform="rotate(14 256 172)"/><ellipse cx="292" cy="216" rx="14" ry="7" transform="rotate(28 292 216)"/><ellipse cx="220" cy="236" rx="10" ry="5"/></g>
      <ellipse cx="232" cy="186" rx="40" ry="16" fill="#ffffff" opacity=".4" transform="rotate(-14 232 186)"/>
    </g>
    <g fill="#4fae6a"><circle cx="210" cy="176" r="3.4"/><circle cx="242" cy="160" r="3"/><circle cx="272" cy="196" r="3.2"/><circle cx="192" cy="220" r="3"/><circle cx="252" cy="228" r="2.8"/></g>
  `,

  burger: ({ patty = '#7a4320', veg = false }) => `
    ${shadow(240, 318, 130, 20)}
    <g filter="url(#drop)">
      <path d="M128 308 C128 320 140 326 156 326 H324 C340 326 352 320 352 308 Z" fill="#e3a04a"/>
      <rect x="118" y="282" width="244" height="34" rx="17" fill="${patty}"/>
      ${veg
        ? `<rect x="114" y="270" width="252" height="22" rx="11" fill="#c98a3d"/>`
        : `<rect x="112" y="270" width="256" height="22" rx="11" fill="#6b3416"/>`}
      <path d="M108 262 L146 232 H214 L182 268 H276 L246 236 H330 L300 272 H372 V276 C372 284 362 286 352 286 H128 C118 286 108 280 108 274 Z" fill="#ffc83d"/>
      <path d="M104 256 C104 244 120 238 136 242 C150 232 172 236 180 246 C194 236 216 240 224 250 C238 240 262 242 270 252 C286 242 308 244 318 254 C334 244 356 248 362 258 C376 258 380 268 372 272 H112 C104 272 100 264 104 256 Z" fill="#5bb85c"/>
      <path d="M112 252 C120 236 150 232 166 244 C190 228 226 232 240 246 C262 232 300 236 316 248 C340 236 368 244 368 258 H112 Z" fill="#3f9e4e" opacity=".55"/>
      <g fill="#e84b3c"><circle cx="150" cy="248" r="16"/><circle cx="336" cy="250" r="15"/><circle cx="244" cy="240" r="14" opacity=".9"/></g>
      <ellipse cx="150" cy="244" rx="9" ry="5" fill="#ff8a7a" opacity=".6"/>
      <path d="M104 236 C104 168 162 122 240 122 C318 122 376 168 376 236 C376 242 370 246 362 246 H118 C110 246 104 242 104 236 Z" fill="#eaa04d"/>
      <path d="M120 226 C126 170 174 136 240 136 C306 136 354 170 360 226 C320 212 300 214 282 220 C250 206 216 206 188 218 C166 210 142 214 120 226 Z" fill="#f6bd6c"/>
      <g fill="#fff7e0">
        <ellipse cx="196" cy="166" rx="8" ry="4.5" transform="rotate(-24 196 166)"/>
        <ellipse cx="240" cy="150" rx="8" ry="4.5" transform="rotate(-4 240 150)"/>
        <ellipse cx="286" cy="166" rx="8" ry="4.5" transform="rotate(24 286 166)"/>
        <ellipse cx="164" cy="196" rx="7" ry="4" transform="rotate(-38 164 196)"/>
        <ellipse cx="318" cy="196" rx="7" ry="4" transform="rotate(38 318 196)"/>
        <ellipse cx="262" cy="184" rx="7" ry="4" transform="rotate(10 262 184)"/>
        <ellipse cx="212" cy="190" rx="7" ry="4" transform="rotate(-12 212 190)"/>
      </g>
    </g>
    ${veg ? `<g transform="translate(240 96)"><circle r="20" fill="#fff"/><circle r="14" fill="none" stroke="#16a34a" stroke-width="2.5"/><circle r="5" fill="#16a34a"/></g>` : ''}
  `,

  pizza: () => `
    ${shadow(240, 286, 160, 22)}
    <g filter="url(#drop)">
      <circle cx="228" cy="206" r="128" fill="#e3a04a"/>
      <circle cx="228" cy="206" r="112" fill="#f8d08a"/>
      <circle cx="228" cy="206" r="100" fill="#e34b36"/>
      <circle cx="228" cy="206" r="92" fill="#f6c453"/>
      <path d="M228 206 L142 136 A96 96 0 0 1 300 124 Z" fill="#fbe08c" opacity=".55"/>
    </g>
    <g fill="#c9372a" stroke="#a52a20" stroke-width="2">
      <circle cx="196" cy="164" r="17"/><circle cx="270" cy="176" r="17"/><circle cx="176" cy="228" r="16"/><circle cx="256" cy="244" r="17"/><circle cx="302" cy="228" r="15"/>
    </g>
    <g fill="#b52d22" opacity=".7"><circle cx="191" cy="160" r="4"/><circle cx="265" cy="172" r="4"/><circle cx="251" cy="240" r="4"/></g>
    ${leaf(222, 198, 0.75, -34, '#2f8f52')}${leaf(222, 198, 0.7, 62, '#3aa663')}${leaf(286, 136, 0.6, 20, '#2f8f52')}
    <g fill="#fff" opacity=".85"><ellipse cx="210" cy="242" rx="9" ry="5" transform="rotate(24 210 242)"/><ellipse cx="292" cy="192" rx="8" ry="4" transform="rotate(-30 292 192)"/></g>
    <g transform="translate(350 286) rotate(18)">
      <path d="M0 0 L74 -14 A76 76 0 0 0 44 62 Z" fill="#f8d08a"/>
      <path d="M8 6 L68 -6 A66 66 0 0 0 42 54 Z" fill="#e9b25f" opacity=".7"/>
    </g>
  `,

  fries: () => `
    ${shadow(240, 316, 120, 18)}
    <g stroke-linecap="round" filter="url(#drop)">
      ${[-52, -36, -20, -4, 12, 28, 44].map((dx, i) => {
        const x = 240 + dx;
        const top = 104 + (i % 3) * 14;
        return `<path d="M${x} 218 L${x + dx * 0.18} ${top}" stroke="#f2c14a" stroke-width="20"/>
                <path d="M${x} 218 L${x + dx * 0.18} ${top}" stroke="#f9d776" stroke-width="11"/>`;
      }).join('')}
    </g>
    <path d="M164 204 C160 250 176 312 192 322 H288 C304 312 320 250 316 204 Z" fill="#e2453a" filter="url(#drop)"/>
    <path d="M180 216 C180 260 190 300 200 310 H280 C290 300 300 260 300 216 Z" fill="#c7322a" opacity=".5"/>
    <path d="M164 204 H316 L308 236 C280 252 200 252 172 236 Z" fill="#f25a4b"/>
    <circle cx="240" cy="262" r="34" fill="#fff" opacity=".93"/>
    <text x="240" y="272" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="800" fill="#e2453a">RF</text>
    <ellipse cx="338" cy="304" rx="42" ry="16" fill="#d9372b"/><ellipse cx="336" cy="300" rx="30" ry="10" fill="#f25a4b" opacity=".7"/>
  `,

  sandwich: () => `
    ${shadow(240, 300, 150, 20)}
    ${plate(240, 252, 160, 56)}
    <g filter="url(#drop)">
      <path d="M128 242 L238 132 L352 242 Z" fill="#f0c06a"/>
      <path d="M128 242 L238 132 L352 242 Z" fill="none" stroke="#d99c42" stroke-width="6" stroke-linejoin="round"/>
      <path d="M150 240 L238 152 L330 240" fill="none" stroke="#8ecf6a" stroke-width="12" stroke-linejoin="round"/>
      <path d="M162 240 L238 166 L318 240" fill="none" stroke="#e9563f" stroke-width="10" stroke-linejoin="round"/>
      <path d="M176 240 L238 180 L304 240" fill="none" stroke="#ffd34d" stroke-width="12" stroke-linejoin="round"/>
      <path d="M140 246 L238 148 L342 246 Z" fill="#f6cf82" opacity=".28"/>
      <g fill="#a8c96a"><circle cx="192" cy="228" r="7"/><circle cx="290" cy="226" r="6"/><circle cx="240" cy="238" r="5"/></g>
    </g>
    <g filter="url(#drop)">
      <path d="M176 286 L268 198 L360 286 Z" fill="#eeb85e"/>
      <path d="M196 286 L268 214 L344 286" fill="none" stroke="#7cc45f" stroke-width="11" stroke-linejoin="round"/>
      <path d="M210 286 L268 228 L330 286" fill="none" stroke="#f1e2b8" stroke-width="12" stroke-linejoin="round"/>
      <path d="M224 286 L268 244 L316 286" fill="none" stroke="#e9563f" stroke-width="9" stroke-linejoin="round"/>
    </g>
    ${leaf(150, 170, 0.6, -40, '#3fa86a')}
  `,

  drink: ({ c1 = '#8b5a3c', c2 = '#c58b5e', straw = '#f25a4b', foam = '#f7ead8', bubbles = false }) => `
    ${shadow(240, 322, 100, 16)}
    <g filter="url(#drop)">
      <path d="M172 96 H308 L292 318 C291 328 280 332 240 332 C200 332 189 328 188 318 Z" fill="#ffffff" opacity=".28"/>
      <path d="M180 116 H300 L286 312 C285 320 276 322 240 322 C204 322 195 320 194 312 Z" fill="${c2}"/>
      <path d="M180 116 H300 L286 312 C285 320 276 322 240 322 C204 322 195 320 194 312 Z" fill="url(#drinkGrad)" style="fill:${c1}" opacity=".55"/>
      <path d="M186 140 H294 L288 184 H192 Z" fill="${foam}" opacity=".85"/>
      <path d="M190 200 H290 L286 260 C260 268 220 268 194 260 Z" fill="#ffffff" opacity=".16"/>
      <path d="M172 96 H308 L306 116 H174 Z" fill="#ffffff" opacity=".55"/>
      <path d="M186 126 C196 112 210 112 216 124 C222 110 240 108 248 122 C256 110 274 112 280 124" fill="none" stroke="${foam}" stroke-width="12" stroke-linecap="round" opacity=".9"/>
    </g>
    ${bubbles ? `<g fill="#ffffff" opacity=".55"><circle cx="212" cy="240" r="7"/><circle cx="272" cy="212" r="6"/><circle cx="232" cy="286" r="5"/><circle cx="264" cy="270" r="8"/><circle cx="204" cy="192" r="4"/></g>
      <g transform="translate(304 128) rotate(20)"><circle r="34" fill="#9ed34f"/><circle r="27" fill="#c9ec7a"/><g stroke="#9ed34f" stroke-width="3"><line x1="0" y1="0" x2="0" y2="-25"/><line x1="0" y1="0" x2="22" y2="-12"/><line x1="0" y1="0" x2="22" y2="12"/><line x1="0" y1="0" x2="0" y2="25"/><line x1="0" y1="0" x2="-22" y2="12"/><line x1="0" y1="0" x2="-22" y2="-12"/></g></g>` : ''}
    <path d="M262 52 L236 196" stroke="${straw}" stroke-width="16" stroke-linecap="round"/>
    <path d="M262 52 L274 38" stroke="${straw}" stroke-width="16" stroke-linecap="round"/>
    <path d="M252 60 L230 178" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".45"/>
    ${c1 === '#5b3a29' || foam === '#f7ead8' ? `<g fill="#ffffff" opacity=".4"><circle cx="204" cy="250" r="6"/><circle cx="276" cy="238" r="5"/></g>` : ''}
  `,

  chai: () => `
    ${shadow(240, 300, 140, 20)}
    ${steam(212, 128, '#ffffff', 0.7)}
    <g filter="url(#drop)">
      <ellipse cx="240" cy="292" rx="140" ry="34" fill="#ffffff"/>
      <ellipse cx="240" cy="288" rx="108" ry="24" fill="#e8ecf5"/>
      <path d="M156 168 H324 L306 270 C300 288 264 296 240 296 C216 296 180 288 174 270 Z" fill="#fff7ef"/>
      <path d="M172 222 H308 L302 268 C296 282 264 288 240 288 C216 288 184 282 178 268 Z" fill="#d99a63" opacity=".55"/>
      <ellipse cx="240" cy="168" rx="84" ry="26" fill="#ffffff"/>
      <ellipse cx="240" cy="170" rx="72" ry="20" fill="#b56b3d"/>
      <ellipse cx="240" cy="172" rx="62" ry="15" fill="#96522b" opacity=".7"/>
      <path d="M292 190 C350 190 352 262 292 258" fill="none" stroke="#fff7ef" stroke-width="18" stroke-linecap="round"/>
      <path d="M318 132 C328 118 346 116 356 128" fill="none" stroke="#fff7ef" stroke-width="12" stroke-linecap="round" opacity=".8"/>
    </g>
    <g fill="#4a2a16" opacity=".65"><ellipse cx="222" cy="172" rx="26" ry="8"/></g>
  `,

  dessert: () => `
    ${shadow(240, 300, 140, 20)}
    ${bowl(240, 216, 136, '#b8672c', '#ffffff', 74)}
    <ellipse cx="240" cy="220" rx="112" ry="34" fill="#8a4a1c"/>
    <ellipse cx="240" cy="222" rx="102" ry="28" fill="#6e3713" opacity=".7"/>
    <g filter="url(#drop)">
      <circle cx="200" cy="206" r="44" fill="#a85a22"/><circle cx="286" cy="212" r="42" fill="#9a4e1c"/>
      <ellipse cx="186" cy="190" rx="16" ry="9" fill="#e0a05e" opacity=".65" transform="rotate(-24 186 190)"/>
      <ellipse cx="272" cy="196" rx="15" ry="8" fill="#e0a05e" opacity=".6" transform="rotate(-24 272 196)"/>
      <ellipse cx="244" cy="228" rx="38" ry="34" fill="#b8672c"/>
      <ellipse cx="232" cy="212" rx="13" ry="7" fill="#e0a05e" opacity=".6" transform="rotate(-24 232 212)"/>
    </g>
    <g fill="#7ec46a"><circle cx="222" cy="178" r="4"/><circle cx="240" cy="172" r="3.6"/><circle cx="258" cy="180" r="4"/></g>
    <g fill="#f3c64f"><circle cx="236" cy="186" r="2.6"/><circle cx="250" cy="190" r="2.4"/></g>
    ${steam(212, 140, '#ffffff', 0.35)}
  `,

  brownie: () => `
    ${shadow(240, 296, 150, 20)}
    ${plate(240, 250, 164, 58, '#ffffff', '#eef1f8')}
    <g filter="url(#drop)">
      <path d="M150 236 L286 196 L340 232 L204 278 Z" fill="#5a3220"/>
      <path d="M150 236 L204 278 L204 306 L150 262 Z" fill="#3f2216"/>
      <path d="M204 278 L340 232 L340 262 L204 306 Z" fill="#4c2a1a"/>
      <path d="M160 238 L284 202 L326 230 L204 270 Z" fill="#6b3e28"/>
      <path d="M178 242 C216 218 250 228 286 210 C298 218 300 226 288 232 C252 248 220 240 190 258 Z" fill="#3a1e12" opacity=".55"/>
      <g fill="#3a1e12" opacity=".7"><circle cx="212" cy="236" r="5"/><circle cx="252" cy="222" r="4.4"/><circle cx="282" cy="240" r="4.4"/><circle cx="234" cy="258" r="4"/></g>
    </g>
    <g filter="url(#drop)">
      <ellipse cx="304" cy="176" rx="54" ry="34" fill="#fff4dc"/>
      <path d="M258 178 C262 148 292 132 318 142 C342 150 356 168 356 180 C340 198 288 202 258 178 Z" fill="#fdf0d2"/>
      <ellipse cx="296" cy="156" rx="24" ry="10" fill="#ffffff" opacity=".8" transform="rotate(-14 296 156)"/>
      <path d="M268 184 C290 198 330 196 352 182 C340 200 286 204 268 184 Z" fill="#ecd6a8"/>
    </g>
    ${leaf(316, 148, 0.72, -38, '#2f9e63')}
    <path d="M176 226 C206 234 232 220 266 214" fill="none" stroke="#c78a4f" stroke-width="6" stroke-linecap="round" opacity=".8"/>
  `,

  rasmalai: () => `
    ${shadow(240, 300, 140, 20)}
    ${bowl(240, 212, 140, '#fbe3b3', '#ffffff', 70)}
    <ellipse cx="240" cy="214" rx="118" ry="36" fill="#f8d89c"/>
    <ellipse cx="212" cy="206" rx="50" ry="26" fill="#fffaf0"/>
    <ellipse cx="278" cy="206" rx="48" ry="25" fill="#fff6e4"/>
    <ellipse cx="246" cy="230" rx="46" ry="23" fill="#fffaf0"/>
    <g fill="#f2b544"><circle cx="196" cy="200" r="3"/><circle cx="224" cy="212" r="2.6"/><circle cx="270" cy="198" r="2.8"/><circle cx="292" cy="212" r="2.6"/><circle cx="244" cy="226" r="2.8"/></g>
    <g fill="#7cc06a"><circle cx="220" cy="196" r="3.6"/><circle cx="286" cy="200" r="3.4"/><circle cx="254" cy="238" r="3.2"/></g>
    <path d="M182 188 C204 176 232 176 252 184" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".8"/>
    ${steam(210, 138, '#ffffff', 0.35)}
  `,

  thali: () => `
    ${shadow(240, 290, 172, 22)}
    <g filter="url(#drop)">
      <ellipse cx="240" cy="222" rx="178" ry="86" fill="#d9deea"/>
      <ellipse cx="240" cy="214" rx="178" ry="82" fill="#f4f6fb"/>
      <ellipse cx="240" cy="214" rx="152" ry="66" fill="#e6eaf3"/>
      <ellipse cx="240" cy="214" rx="142" ry="60" fill="#f7f9fd"/>
    </g>
    ${steam(178, 130, '#ffffff', 0.45)}
    ${bowl(180, 186, 42, '#e05f2c', '#ffffff', 26)}
    ${bowl(300, 186, 40, '#4f9a4c', '#ffffff', 26)}
    ${bowl(176, 236, 38, '#e8b04e', '#ffffff', 22)}
    ${bowl(304, 238, 38, '#f5f0e2', '#ffffff', 22)}
    <g filter="url(#drop)">
      <path d="M212 240 C206 210 224 186 250 188 C272 190 284 210 276 234 C264 250 222 252 212 240 Z" fill="#f3d9a9"/>
      <g fill="#b8742a" opacity=".6"><ellipse cx="238" cy="206" rx="9" ry="4"/><ellipse cx="258" cy="224" rx="10" ry="4.4"/><ellipse cx="228" cy="230" rx="8" ry="3.6"/></g>
      <path d="M232 194 C242 190 256 190 266 196" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
    </g>
    <circle cx="240" cy="180" r="20" fill="#a85a22"/><ellipse cx="234" cy="174" rx="8" ry="5" fill="#e0a05e" opacity=".6"/>
    <g fill="#f6c453"><circle cx="184" cy="180" r="2.6"/><circle cx="298" cy="182" r="2.6"/></g>
  `,

  platter: () => `
    ${shadow(240, 288, 172, 22)}
    <g filter="url(#drop)">
      <ellipse cx="240" cy="222" rx="182" ry="82" fill="#2b3555"/>
      <ellipse cx="240" cy="212" rx="182" ry="80" fill="#3a466e"/>
      <ellipse cx="240" cy="212" rx="156" ry="64" fill="#2f3a5e"/>
      <ellipse cx="240" cy="212" rx="144" ry="57" fill="#3f4c76"/>
    </g>
    ${steam(200, 128, '#ffffff', 0.5)}
    ${chick(168, 196, '#f0b45e')}${chick(218, 180, '#e9a14a')}${chick(268, 186, '#f0b45e')}${chick(312, 204, '#e9a14a')}${chick(196, 236, '#f4c072')}${chick(256, 234, '#e9a14a')}
    ${onionRing(142, 236, 26, '#f3d9f0')}${onionRing(330, 242, 24, '#f3d9f0')}
    ${lemon(300, 258, 24, 12)}
    ${bowl(240, 244, 38, '#3f9a52', '#ffffff', 20)}
    ${leaf(148, 180, 0.6, -30, '#4fbf7f')}${leaf(340, 196, 0.55, 150, '#4fbf7f')}
    <g stroke="#c98a3c" stroke-width="5" stroke-linecap="round"><line x1="150" y1="206" x2="330" y2="174"/></g>
  `,
};

const dishes = [
  { slug: 'paneer-tikka', kind: 'tikka', bg1: '#7c2d12', bg2: '#c2410c', glow: '#fb923c' },
  { slug: 'chicken-tikka', kind: 'tikka', bg1: '#5b1a12', bg2: '#9f2d1c', glow: '#fb7185' },
  { slug: 'veg-spring-rolls', kind: 'roll', bg1: '#14532d', bg2: '#3f7d3b', glow: '#86efac' },
  { slug: 'masala-papad', kind: 'papad', bg1: '#713f12', bg2: '#b45309', glow: '#fcd34d' },
  { slug: 'veg-biryani', kind: 'biryani', bg1: '#78350f', bg2: '#c2711a', glow: '#fde68a' },
  { slug: 'chicken-biryani', kind: 'biryani', bg1: '#6b1f0e', bg2: '#b23a18', glow: '#fdba74' },
  { slug: 'dal-tadka', kind: 'curry', params: { sauce: '#f2b33d', sauce2: '#d98b1c', garnish: '#3fa86a' }, bg1: '#78350f', bg2: '#ca8a04', glow: '#fef08a' },
  { slug: 'butter-chicken', kind: 'curry', params: { sauce: '#ea6a2c', sauce2: '#c2410c', garnish: '#fde68a' }, bg1: '#7f1d1d', bg2: '#d4521e', glow: '#fdba74' },
  { slug: 'paneer-butter-masala', kind: 'curry', params: { sauce: '#f08a35', sauce2: '#c9551a', garnish: '#fff7ed' }, bg1: '#7c2d12', bg2: '#ea8a2e', glow: '#fed7aa' },
  { slug: 'masala-dosa', kind: 'dosa', bg1: '#78350f', bg2: '#d99a2b', glow: '#fef3c7' },
  { slug: 'butter-naan', kind: 'naan', bg1: '#713f12', bg2: '#c88a3d', glow: '#fef3c7' },
  { slug: 'veg-burger', kind: 'burger', params: { patty: '#b9772e', veg: true }, bg1: '#14532d', bg2: '#4d8a44', glow: '#bbf7d0' },
  { slug: 'chicken-burger', kind: 'burger', params: { patty: '#7a4320', veg: false }, bg1: '#7c2d12', bg2: '#d97706', glow: '#fde68a' },
  { slug: 'margherita-pizza', kind: 'pizza', bg1: '#7f1d1d', bg2: '#dc4b32', glow: '#fecaca' },
  { slug: 'french-fries', kind: 'fries', bg1: '#7f1d1d', bg2: '#e0642c', glow: '#fed7aa' },
  { slug: 'veg-grilled-sandwich', kind: 'sandwich', bg1: '#14532d', bg2: '#5a9a4f', glow: '#bbf7d0' },
  { slug: 'cold-coffee', kind: 'drink', params: { c1: '#6b4226', c2: '#b98052', foam: '#f3e3cd', straw: '#f25a4b' }, bg1: '#3b2417', bg2: '#8a5a3a', glow: '#fde68a' },
  { slug: 'fresh-lime-soda', kind: 'drink', params: { c1: '#a7d94f', c2: '#d9f28a', foam: '#f7fee7', straw: '#0ea5a4', bubbles: true }, bg1: '#14532d', bg2: '#3f8f4f', glow: '#d9f99d' },
  { slug: 'masala-chai', kind: 'chai', bg1: '#7c2d12', bg2: '#c27a3d', glow: '#fde68a' },
  { slug: 'mango-lassi', kind: 'drink', params: { c1: '#f6b73c', c2: '#fbd46b', foam: '#fff7e0', straw: '#f97316' }, bg1: '#92400e', bg2: '#eab308', glow: '#fef08a' },
  { slug: 'gulab-jamun', kind: 'dessert', bg1: '#581c0f', bg2: '#b4532a', glow: '#fdba74' },
  { slug: 'chocolate-brownie', kind: 'brownie', bg1: '#3b1f14', bg2: '#7a452c', glow: '#fcd9a8' },
  { slug: 'rasmalai', kind: 'rasmalai', bg1: '#92400e', bg2: '#e3b04b', glow: '#fef3c7' },
  { slug: 'chefs-special-thali', kind: 'thali', bg1: '#3b2a5a', bg2: '#7b5aa6', glow: '#e9d5ff' },
  { slug: 'royal-feast-platter', kind: 'platter', bg1: '#1e1b4b', bg2: '#4338ca', glow: '#c7d2fe' },
];

for (const d of dishes) {
  const fn = kinds[d.kind];
  const body = fn(d.params || {});
  const svg = wrap({ bg1: d.bg1, bg2: d.bg2, glow: d.glow, body });
  writeFileSync(resolve(outDir, `${d.slug}.svg`), svg.trim() + '\n', 'utf8');
}
console.log(`Generated ${dishes.length} food illustrations in ${outDir}`);
