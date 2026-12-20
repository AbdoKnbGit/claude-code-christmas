// The backdrop behind the conversation in the desktop and mobile apps: a moonlit winter night
// (a blue-hour dusk in light mode) with an aurora, layered snowy mountains, pine forests, a cabin
// with a warm window, a lit Christmas tree and snow falling at three depths. Built once.

const rnd = (n: number): number => {
  let x = (n ^ 0x9e3779b9) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0

  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

const f = (n: number): string => n.toFixed(1)

const noise = (x: number, seed: number): number => {
  const i = Math.floor(x)
  const t = x - i
  const u = t * t * (3 - 2 * t)

  return rnd(i * 7919 + seed) * (1 - u) + rnd((i + 1) * 7919 + seed) * u
}

/** The height of a mountain range at x: broad masses, then ridges, then crags. */
const ridgeY = (x: number, seed: number, base: number, amp: number): number => {
  const n = 0.55 * noise(x / 300, seed) + 0.3 * noise(x / 110, seed + 1) + 0.15 * noise(x / 38, seed + 2)

  return base - amp * Math.pow(n, 1.6) * 1.6
}

const STEP = 16

/** A range of mountains: its rock, the snow above the snowline, and the faces in shadow. */
const range = (seed: number, base: number, amp: number, snowline: number, rockClass: string, snowClass: string): string => {
  const pts: [number, number][] = []

  for (let x = -STEP; x <= 1600 + STEP; x += STEP) pts.push([x, ridgeY(x, seed, base, amp)])
  const outline = `${pts.map(([x, y]) => `${x},${f(y)}`).join(' ')} 1616,1000 -16,1000`
  const id = `r${seed}`
  // The snow: everything above a ragged snowline, inside the mountain.
  let snow = `M-16 0`
  for (let x = -16; x <= 1616; x += STEP) snow += `L${x} ${f(snowline + 26 * (noise(x / 45, seed + 9) - 0.5) + 14 * (noise(x / 13, seed + 4) - 0.5))}`
  snow += 'L1616 0Z'
  // The faces turned away from the moon (up on the right): from each summit down to the valley on its left.
  let shade = ''
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]!
    if (y > pts[i - 1]![1] || y > pts[i + 1]![1]) continue
    let j = i - 1
    while (j > 0 && pts[j - 1]![1] > pts[j]![1]) j--
    const [vx, vy] = pts[j]!
    const drop = (vy - y) * 1.8
    shade += `M${x} ${f(y)}L${vx} ${f(vy)}L${f(vx + (x - vx) * 0.55)} ${f(vy + drop * 0.6)}L${f(x + 4)} ${f(y + drop)}Z`
  }

  return `<clipPath id="${id}"><polygon points="${outline}"/></clipPath>` +
    `<polygon class="${rockClass}" points="${outline}"/>` +
    `<g clip-path="url(#${id})"><path class="${snowClass}" d="${snow}"/><path d="${shade}" fill="#0a1428" opacity="0.28"/>` +
    `<rect y="${base - amp}" width="1600" height="${amp + 60}" fill="url(#haze)"/></g>`
}

/** A pine: stacked tiers, narrowing to the tip, as one path. */
const pine = (x: number, ground: number, h: number): string => {
  const tiers = 4
  let d = ''

  for (let t = 0; t < tiers; t++) {
    const top = ground - h + (t * h) / (tiers + 0.6)
    const bottom = top + h / 2.4
    const half = (h * (0.16 + t * 0.07)) / 1
    d += `M${f(x)} ${f(top)}L${f(x + half)} ${f(bottom)}L${f(x + half * 0.25)} ${f(bottom - 4)}L${f(x - half * 0.25)} ${f(bottom - 4)}L${f(x - half)} ${f(bottom)}Z`
  }

  return d
}

const forest = (seed: number, ground: number, minH: number, maxH: number, gap: number): string => {
  let d = ''
  let x = -20

  while (x < 1620) {
    const h = minH + (maxH - minH) * rnd(seed + x * 7)
    d += pine(x, ground + 10 * rnd(seed + x), h)
    x += gap * (0.5 + rnd(seed * 5 + x))
  }

  return d
}

const STARS = Array.from({ length: 90 }, (_, i) => {
  const x = rnd(i * 31 + 1) * 1600
  const y = rnd(i * 17 + 2) * 430
  const r = 0.6 + rnd(i * 13 + 3) * 1.3
  const delay = -(rnd(i * 7) * 7)

  return `<circle class="star" cx="${f(x)}" cy="${f(y)}" r="${f(r)}" style="animation-delay:${f(delay)}s"/>`
}).join('')

/** One layer of snow: flakes of one size, falling at one speed, the whole layer swaying. */
const snowLayer = (seed: number, count: number, r: number, fall: number, sway: number, cls: string): string => {
  const flakes = Array.from({ length: count }, (_, i) => {
    const x = rnd(seed + i * 11) * 1600
    const y = rnd(seed + i * 23) * 1000
    const rr = r * (0.7 + 0.6 * rnd(seed + i * 5))
    const delay = -(rnd(seed + i * 3) * fall)
    const dur = fall * (0.85 + 0.3 * rnd(seed + i * 9))

    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" style="animation-duration:${f(dur)}s;animation-delay:${f(delay)}s"/>`
  }).join('')

  return `<g class="sway" style="animation-duration:${sway}s"><g class="${cls}">${flakes}</g></g>`
}

// The Christmas tree, bottom right: tiers of branches, a garland, glowing bulbs and a star.
const TREE_X = 1380
const TREE_BASE = 930
const treeTiers = Array.from({ length: 6 }, (_, t) => {
  const top = 560 + t * 58
  const bottom = top + 110
  const half = 48 + t * 26
  const tip = TREE_X + (rnd(t * 9) - 0.5) * 6

  return `<path d="M${f(tip)} ${top} Q${TREE_X + half * 0.45} ${top + 60} ${TREE_X + half} ${bottom} Q${TREE_X} ${bottom - 16} ${TREE_X - half} ${bottom} Q${TREE_X - half * 0.45} ${top + 60} ${f(tip)} ${top}Z" fill="url(#treeG)"/>` +
    `<path d="M${TREE_X - half} ${bottom} Q${TREE_X} ${bottom - 16} ${TREE_X + half} ${bottom}" stroke="#e9f0fb" stroke-opacity="0.55" stroke-width="5" fill="none" stroke-linecap="round"/>`
}).join('')

const BULB_COLORS = ['#ff5a5a', '#ffd25a', '#6ee08c', '#6ab4ff', '#e48cff', '#ffb36a']
const treeBulbs = Array.from({ length: 34 }, (_, i) => {
  const t = rnd(i * 41 + 7)
  const y = 600 + t * 300
  const half = 48 + ((y - 560) / 58) * 26 * 0.9
  const x = TREE_X + (rnd(i * 13 + 2) * 2 - 1) * half * 0.8
  const c = BULB_COLORS[i % BULB_COLORS.length]
  const delay = -(rnd(i * 3) * 5)

  return `<circle class="bulb" cx="${f(x)}" cy="${f(y)}" r="6" fill="${c}" style="animation-delay:${f(delay)}s"/>`
}).join('')

const smoke = Array.from({ length: 5 }, (_, i) => `<circle class="smoke" cx="0" cy="0" r="${10 + i * 3}" style="animation-delay:${-i * 1.6}s"/>`).join('')

const CABIN_X = 980
const CABIN_Y = 842

export const NIGHT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.s1{stop-color:#7d93b8}.s2{stop-color:#c9cfe0}.s3{stop-color:#f1d9c8}
.m1{fill:#8ea1c0}.m2{fill:#6f84a8}.cap1{fill:#f4f7fc}.cap2{fill:#e6edf7}
.forestFar{fill:#3d5470}.forestNear{fill:#1d3242}.ground{fill:#eef3fa}
.star{fill:#fff;opacity:0}.aur{opacity:0}.moon{opacity:0.35}
.sf{fill:#ffffff}
.fall circle{animation-name:fall;animation-timing-function:linear;animation-iteration-count:infinite}
.sway{animation:sway ease-in-out infinite alternate}
.bulb{animation:glow 3.2s ease-in-out infinite}
.smoke{fill:#b8c4d6;opacity:0;animation:smoke 8s linear infinite}
@media (prefers-color-scheme: dark){
.s1{stop-color:#03060f}.s2{stop-color:#0b1730}.s3{stop-color:#20375e}
.m1{fill:#2e4363}.m2{fill:#243852}.cap1{fill:#c9d6ea}.cap2{fill:#9fb2cf}
.forestFar{fill:#13233a}.forestNear{fill:#07121c}.ground{fill:#cfdbec}
.star{opacity:0.85;animation:twinkle 5s ease-in-out infinite}
.aur{opacity:0.55;animation:aurora 26s ease-in-out infinite alternate}
.moon{opacity:1}
}
@keyframes fall{from{transform:translateY(-1000px)}to{transform:translateY(0px)}}
@keyframes sway{from{transform:translateX(-18px)}to{transform:translateX(18px)}}
@keyframes glow{0%,100%{opacity:1}50%{opacity:0.35}}
@keyframes twinkle{0%,100%{opacity:0.85}50%{opacity:0.25}}
@keyframes aurora{from{transform:translateX(-60px) scaleY(0.9)}to{transform:translateX(60px) scaleY(1.1)}}
@keyframes smoke{0%{opacity:0;transform:translate(0px,0px)}15%{opacity:0.45}100%{opacity:0;transform:translate(70px,-170px) scale(2.4)}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="s1"/><stop offset="0.55" class="s2"/><stop offset="1" class="s3"/></linearGradient>
<radialGradient id="moonGlow"><stop offset="0" stop-color="#fff8e1" stop-opacity="0.9"/><stop offset="0.12" stop-color="#e9eeff" stop-opacity="0.45"/><stop offset="1" stop-color="#9fb4ff" stop-opacity="0"/></radialGradient>
<radialGradient id="moonFace" cx="0.4" cy="0.38"><stop offset="0" stop-color="#fffdf2"/><stop offset="0.8" stop-color="#ece6cf"/><stop offset="1" stop-color="#d4cdb3"/></radialGradient>
<linearGradient id="aurG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5cff" stop-opacity="0"/><stop offset="0.45" stop-color="#4dffb0" stop-opacity="0.55"/><stop offset="1" stop-color="#2bd99a" stop-opacity="0"/></linearGradient>
<linearGradient id="treeG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c3a22"/><stop offset="0.55" stop-color="#1c6a3c"/><stop offset="1" stop-color="#0f4528"/></linearGradient>
<radialGradient id="warm"><stop offset="0" stop-color="#ffb347" stop-opacity="0.7"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
<radialGradient id="treeGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity="0.35"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="groundShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#7d93bd" stop-opacity="0.45"/></linearGradient>
<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb2d6" stop-opacity="0"/><stop offset="1" stop-color="#9fb2d6" stop-opacity="0.35"/></linearGradient>
<filter id="blur2"><feGaussianBlur stdDeviation="2"/></filter>
<filter id="blur6"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="blur30"><feGaussianBlur stdDeviation="30"/></filter>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<g>${STARS}</g>
<g class="aur" filter="url(#blur30)"><path d="M-100 300 C200 120 420 260 700 160 S1200 60 1700 200 L1700 330 C1300 200 1000 320 700 280 S200 300 -100 420 Z" fill="url(#aurG)"/></g>
<g class="moon"><circle cx="1210" cy="170" r="260" fill="url(#moonGlow)"/><circle cx="1210" cy="170" r="44" fill="url(#moonFace)"/>
<circle cx="1196" cy="160" r="9" fill="#d8d1b8" opacity="0.6"/><circle cx="1224" cy="186" r="6" fill="#d8d1b8" opacity="0.5"/><circle cx="1218" cy="150" r="4" fill="#d8d1b8" opacity="0.5"/></g>
<g filter="url(#blur2)" opacity="0.9">${range(11, 640, 360, 430, 'm1', 'cap1')}</g>
${range(29, 760, 300, 590, 'm2', 'cap2')}
<path class="forestFar" d="${forest(51, 790, 40, 80, 26)}"/>
<path class="ground" d="M0 840 Q300 800 640 836 T1240 822 T1600 810 L1600 1000 L0 1000 Z"/>
<path d="M0 840 Q300 800 640 836 T1240 822 T1600 810 L1600 1000 L0 1000 Z" fill="url(#groundShade)"/>
<path class="forestNear" d="${forest(97, 850, 70, 150, 60)}"/>
<!-- the cabin with a warm window and a smoking chimney -->
<ellipse cx="${CABIN_X + 60}" cy="${CABIN_Y + 50}" rx="170" ry="60" fill="url(#warm)"/>
<g transform="translate(${CABIN_X} ${CABIN_Y - 80})">
<rect x="0" y="40" width="120" height="70" fill="#4a2e1c"/>
<path d="M0 52H120M0 66H120M0 80H120M0 94H120" stroke="#2e1b10" stroke-width="3"/>
<rect x="22" y="58" width="24" height="22" fill="#ffc26a"/><rect x="74" y="58" width="24" height="22" fill="#ffc26a"/>
<rect x="22" y="58" width="24" height="22" fill="#ffdc96" filter="url(#blur6)"/><rect x="74" y="58" width="24" height="22" fill="#ffdc96" filter="url(#blur6)"/>
<rect x="88" y="-4" width="14" height="34" fill="#3a2a22"/>
<path d="M-14 46 L60 -6 L134 46 Z" fill="#3a2418"/>
<path d="M-18 48 Q20 30 60 -10 Q100 30 138 48 Q120 42 60 6 Q0 42 -18 48Z" fill="#f2f6fc"/>
<g transform="translate(95 -10)">${smoke}</g>
</g>
<!-- the Christmas tree with its glow, lights, star and presents -->
<circle cx="${TREE_X}" cy="780" r="260" fill="url(#treeGlow)"/>
<rect x="${TREE_X - 12}" y="${TREE_BASE - 40}" width="24" height="46" fill="#3b2416"/>
${treeTiers}
<g>${treeBulbs}</g>
<g filter="url(#blur6)">${treeBulbs}</g>
<path d="M${TREE_X} 520 l9 20 22 2 -17 14 6 22 -20 -12 -20 12 6 -22 -17 -14 22 -2Z" fill="#ffd84a"/>
<circle cx="${TREE_X}" cy="545" r="30" fill="#ffe38a" opacity="0.5" filter="url(#blur6)"/>
<rect x="${TREE_X - 150}" y="${TREE_BASE - 40}" width="70" height="52" rx="3" fill="#a3202a"/><rect x="${TREE_X - 120}" y="${TREE_BASE - 40}" width="10" height="52" fill="#e9c46a"/>
<rect x="${TREE_X + 60}" y="${TREE_BASE - 30}" width="60" height="42" rx="3" fill="#1f4f8f"/><rect x="${TREE_X + 85}" y="${TREE_BASE - 30}" width="9" height="42" fill="#f1f1f1"/>
<!-- snow at three depths: far, middle and a few soft near flakes -->
${snowLayer(1000, 120, 1.4, 34, 9, 'fall sf')}
${snowLayer(2000, 70, 2.6, 22, 7, 'fall sf')}
<g filter="url(#blur2)" opacity="0.85">${snowLayer(3000, 22, 5.5, 13, 5, 'fall sf')}</g>
</svg>`
