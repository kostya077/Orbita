/* Графіка ORBITA: тимчасові SVG за скриншотом макета. Замінити на експорт із Figma. */
import { memo, useMemo } from 'react';

let n = 0;
const uid = () => 'g' + ++n;
const I = {
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  mega: '<path d="m3 11 18-5v12L3 14zM11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  forum: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16 8-2 6-6 2 2-6z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 11a7 7 0 0 1-14 0M12 18v4"/>',
  micoff: '<path d="m2 2 20 20M9 9v2a3 3 0 0 0 5 2.2M15 9.3V5a3 3 0 0 0-5.9-.7M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.6 2.8M12 18v4"/>',
  head: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>',
  headoff: '<path d="m2 2 20 20M3 14v-2a9 9 0 0 1 2.6-6.4M9 3.500a9 9 0 0 1 12 8.500v3"/><rect x="2" y="14" width="5" height="7" rx="2"/>',
  cam: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 11 6-4v10l-6-4z"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  gear: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  phone: '<path d="m2 2 20 20M10.700 13.300a16 16 0 0 0 3.400 2.600l1.300-1.300a2 2 0 0 1 2.100-.4 13 13 0 0 0 2.800.7 2 2 0 0 1 1.700 2v3a2 2 0 0 1-2.200 2A19.800 19.800 0 0 1 8 16M5.200 12.800A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700 13 13 0 0 0 .7 2.800 2 2 0 0 1-.4 2.100L8.100 9.900"/>',
  addu: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M19 8v6M22 11h-6"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.300 21a2 2 0 0 0 3.400 0"/>',
  pin: '<path d="M12 17v5M5 17h14l-3-5V5h1V2H7v3h1v7z"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.300-4.300"/>',
  clip: '<path d="m21.400 11-9.200 9.200a6 6 0 0 1-8.500-8.500l9.200-9.200a4 4 0 0 1 5.700 5.700l-9.200 9.200a2 2 0 0 1-2.800-2.800l8.500-8.500"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.500 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
  users: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.100a4 4 0 0 1 0 7.800M22 21v-2a4 4 0 0 0-3-3.900"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  brush: '<path d="M12 22a10 10 0 1 1 10-10c0 3-2 4-4 4h-2a2 2 0 0 0-1.500 3.300c.8 1-.5 2.700-2.500 2.700z"/><path d="M7 12h.01M9 7.500h.01M15 7.500h.01"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
} as const;
export type IconName = keyof typeof I;
export const Icon = ({ name, size = 18 }: { name: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[name] }} />
);

const P: Record<string, [string, string, string]> = {
  mars: ['#ffb184', '#f0603f', '#a8302f'], saturn: ['#b9ecff', '#58b4ea', '#2563a8'], violet: ['#d9b2ff', '#8d4fe0', '#43208c'], galaxy: ['#4a4fa8', '#22265f', '#10122f'],
};
function planetG(k: string, cx: number, cy: number, r: number): string {
  const id = uid(), c = P[k] ?? P.mars!;
  const ring = (sweep: number, col: string, w: number) => `<path d="M${cx - r * 1.55} ${cy}A${r * 1.55} ${r * .5} 0 0 ${sweep} ${cx + r * 1.55} ${cy}" fill="none" stroke="${col}" stroke-width="${w}" transform="rotate(-28 ${cx} ${cy})"/>`;
  const body = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id})"/>`;
  const defs = `<defs><radialGradient id="${id}" cx=".34" cy=".28" r=".85"><stop stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></radialGradient></defs>`;
  if (k === 'saturn') return defs + ring(1, '#7fb9d8', r * .14) + body + ring(0, '#d3efff', r * .14);
  if (k === 'mars') return defs + body + `<g fill="none" stroke="#ffd0ae" stroke-opacity=".6" stroke-width="${r * .1}" stroke-linecap="round"><path d="M${cx - r * .8} ${cy - r * .25}q${r * .8} ${r * .3} ${r * 1.6} 0M${cx - r * .75} ${cy + r * .3}q${r * .7} ${r * .3} ${r * 1.4} -${r * .02}"/></g>`;
  if (k === 'galaxy') return defs + body + `<g transform="rotate(-28 ${cx} ${cy})"><ellipse cx="${cx}" cy="${cy}" rx="${r * .85}" ry="${r * .32}" fill="none" stroke="#a98bff" stroke-width="${r * .12}"/><ellipse cx="${cx}" cy="${cy}" rx="${r * .42}" ry="${r * .16}" fill="#8ff5e2"/></g><circle cx="${cx - r * .4}" cy="${cy - r * .55}" r="${r * .06}" fill="#fff"/>`;
  return defs + body;
}
export const Planet = memo(({ kind, size = 40 }: { kind: string; size?: number }) => {
  const html = useMemo(() => planetG(kind, 24, 24, kind === 'saturn' ? 14 : 21), [kind]);
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

export const isImage = (s: string) => /^\/api\/files\//.test(s);
const stars = (w: number, h: number, q: number) => Array.from({ length: q }, (_, i) => `<circle cx="${(i * 73 + 31) % w}" cy="${(i * 47 + 13) % h}" r="${.6 + i % 3 * .4}" fill="#fff" opacity="${.25 + i % 4 * .15}"/>`).join('');
export function bannerBody(k: string): string {
  const a = uid(), b = uid(), c = uid();
  const grad = (id: string, x: number, y: number, r: number, col: string) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}"><stop stop-color="${col}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
  const fill = (id: string) => `<rect width="320" height="124" fill="url(#${id})"/>`;
  const body: Record<string, string> = {
    nebula: `<defs>${grad(a, .05, .9, .7, '#6a32d6')}${grad(b, .75, .1, .6, '#0c8f98')}${grad(c, .5, 1.1, .5, '#a13a94')}</defs><rect width="320" height="124" fill="#1a1448"/>${fill(a)}${fill(b)}${fill(c)}${stars(320, 124, 14)}${planetG('violet', 256, 46, 23)}<ellipse cx="256" cy="46" rx="48" ry="13" fill="none" stroke="#6fd6cf" stroke-width="1.500" transform="rotate(-28 256 46)" stroke-dasharray="78 24 200"/>`,
    mars: `<defs>${grad(a, .75, 1, .7, '#d2742f')}${grad(b, 1, .2, .5, '#8e2f3b')}${grad(c, 0, .3, .5, '#5a1f82')}</defs><rect width="320" height="124" fill="#43194f"/>${fill(a)}${fill(b)}${fill(c)}${stars(320, 124, 12)}${planetG('mars', 74, 46, 27)}`,
    aurora: `<defs>${grad(a, .25, .2, .6, '#2f9a80')}${grad(b, .9, .2, .6, '#1d5c86')}</defs><rect width="320" height="124" fill="#0b2c38"/>${fill(a)}${fill(b)}${stars(320, 60, 10)}<path d="M0 92q60-24 120-6t110-12 90 4v46H0z" fill="#0b2a38"/><path d="M0 106q80-20 160-4t160-10v32H0z" fill="#071a24"/>`,
    orbits: `<defs>${grad(a, .5, .5, .7, '#31407f')}${grad(b, 1, 1, .6, '#57408c')}</defs><rect width="320" height="124" fill="#171c46"/>${fill(a)}${fill(b)}${stars(320, 124, 22)}<g fill="none" stroke="#8d9be0" stroke-opacity=".35"><ellipse cx="160" cy="62" rx="50" ry="20"/><ellipse cx="160" cy="62" rx="95" ry="38"/><ellipse cx="160" cy="62" rx="145" ry="58"/></g>${planetG('mars', 160, 62, 13)}<circle cx="208" cy="56" r="5" fill="#3fe0c5"/><circle cx="68" cy="72" r="5" fill="#9b7dff"/><circle cx="290" cy="36" r="5" fill="#45a8ff"/>`
  };
  return body[k] ?? "";
}
export const Banner = memo(({ kind }: { kind: string }) => {
  const html = useMemo(() => bannerBody(kind), [kind]);
  if (isImage(kind)) return <img className="art" src={kind} alt="" />;
  return <svg className="art" viewBox="0 0 320 124" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

const F: Record<string, [string, string, string, string, string, number]> = {
  comet: ['#2a8f9c', '#4fd0cb', '#3a2622', '#f2b48c', '#1d3a52', 0], luna: ['#6b3fe0', '#a97bff', '#efe6ff', '#f6c9a8', '#3b2380', 1],
  orion: ['#123f78', '#2470c8', '#191d2c', '#d99a72', '#0d2340', 2], vesper: ['#8a3f7c', '#d57fb0', '#17131f', '#f3c3a4', '#3a1b3c', 1],
  cyber: ['#3a1f8c', '#7a3fe0', '#1c1440', '#6a5aa8', '#20124a', 2], nika: ['#d93a68', '#ff8f94', '#ffc0c4', '#f6c9a8', '#7a1f42', 1],
  alex: ['#3d7fd0', '#86c0f5', '#4a2f22', '#eeb088', '#24446e', 0]
};
function faceBody(k: string): string {
  const f = F[k] ?? F.comet!, id = uid(), cl = uid();
  const long = f[5] === 1, visor = f[5] === 2;
  return `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${f[0]}"/><stop offset="1" stop-color="${f[1]}"/></linearGradient><clipPath id="${cl}"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#${cl})"><rect width="64" height="64" fill="url(#${id})"/>${long ? `<path d="M17 30a15 16 0 0 1 30 0v20H17z" fill="${f[2]}"/>` : ''}<path d="M10 66q2-17 22-17t22 17z" fill="${f[4]}"/><rect x="27" y="40" width="10" height="12" rx="5" fill="${f[3]}"/><ellipse cx="32" cy="32" rx="11.500" ry="13" fill="${f[3]}"/><path d="M20 30q0-15 12-15t12 15q-4-8-12-8t-12 8z" fill="${f[2]}"/>${visor ? '<rect x="21" y="28" width="22" height="7" rx="3.500" fill="#46e0d8"/>' : '<circle cx="27.500" cy="33" r="1.500" fill="#1c1722"/><circle cx="36.500" cy="33" r="1.500" fill="#1c1722"/>'}<path d="M28.500 39.500q3.500 2.500 7 0" fill="none" stroke="#7a3b34" stroke-width="1.500" stroke-linecap="round"/></g>`;
}
export const Face = memo(({ kind }: { kind: string }) => {
  const html = useMemo(() => faceBody(kind), [kind]);
  return <svg viewBox="0 0 64 64" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

export const Space = memo(() => {
  const html = useMemo(() => {
    const el = (rx: number, ry: number) => `M${412 - rx} 160a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0`;
    const sat = (rx: number, ry: number, r: number, col: string, dur: number, at: number) => `<circle class="sat" r="${r}" fill="${col}" style="offset-path:path('${el(rx, ry)}');offset-distance:${at}%;offset-rotate:0deg;animation-duration:${dur}s;animation-delay:-${dur * at / 100}s"/>`;
    return `${stars(824, 320, 34)}<g fill="none" stroke="#5fb8c4" stroke-opacity=".3"><path d="${el(120, 41)}" stroke-opacity=".6"/><path d="${el(215, 72)}" stroke-dasharray="3 6"/><path d="${el(306, 100)}"/></g>${planetG('violet', 412, 160, 27)}${sat(120, 41, 5.5, '#3fe0c5', 26, 46)}${sat(215, 72, 5, '#9b7dff', 44, 3)}`;
  }, []);
  return <svg viewBox="0 0 824 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
});

const bars = (x: number, y: number, w: number, c: string, h = 7) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}"/>`;
const THUMB = { cosmos: ["#0c0e14", "#12151d", "#1a1e29", "#6b7285"], black: ["#000", "#0a0a0a", "#141414", "#777"], light: ["#dfe3ee", "#eceff7", "#fff", "#a3a9b8"] } as const;
export type Theme = keyof typeof THUMB;
export const ThemeThumb = memo(({ kind }: { kind: Theme }) => {
  const [r, s, m, t] = THUMB[kind];
  let o = `<rect width="216" height="112" fill="${m}"/><rect width="24" height="112" fill="${r}"/><rect x="24" width="58" height="112" fill="${s}"/>`;
  for (let i = 0; i < 3; i++) o += `<circle cx="12" cy="${15 + i * 18}" r="5" fill="${i === 1 ? 'var(--accent)' : t}"/><circle cx="98" cy="${22 + i * 25}" r="7" fill="${t}"/>` + bars(112, 15 + i * 25, 38, 'var(--accent)', 5) + bars(112, 23 + i * 25, [78, 64, 50][i]!, t, 5);
  for (let i = 0; i < 5; i++) o += bars(32, 13 + i * 14, i % 2 ? 30 : 38, i === 2 ? 'var(--accent)' : t, 4);
  return <svg viewBox="0 0 216 112" aria-hidden="true" dangerouslySetInnerHTML={{ __html: o }} />;
});
