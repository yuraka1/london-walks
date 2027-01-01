// Makes assets/css/dark.css: the look of the app for a phone that is set to dark. Run after every change of a style: node scripts/build_dark.mjs
// Nobody writes that file by hand. Every rule that has to do with colour is taken from the styles of the day, in the same order, and its
// colours are changed by what they are for: paper becomes the night blue of the first screen, ink becomes light, green words become mint.
// Orange, yellow and the evening sky stay. So a new button has its dark look at once. What cannot be worked out stands in OWN below.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = f => fileURLToPath(new URL('../' + f, import.meta.url));
export const NIGHT = { page: '#1c2840', card: '#25334f', chip: '#2e3e5e', line: '#42516e', ink: '#edf1f7', quiet: '#b9c4d6', mint: '#93dcba', green: '#24705b', deep: '#0f1829' };
const ROLE = [[/^(color|caret-color|fill|stroke|-webkit-text-fill-color|text-decoration(-color)?)$/, 'word'], [/^(background(-color|-image)?)$/, 'paper'], [/^(border.*|outline(-color)?|box-shadow|column-rule.*)$/, 'edge']];
const ABOUT = /^(color|caret-color|fill|stroke|-webkit-text-fill-color|text-decoration(-color)?|background(-color|-image|-size|-position|-repeat)?|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|box-shadow)$/;
const NAMES = { white: '#ffffff', black: '#000000' };
const parse = c => { let h = (NAMES[c.toLowerCase()] || c).slice(1); if (h.length < 5) h = [...h].map(x => x + x).join(''); const n = [0, 2, 4, 6].map(i => h.length > i ? parseInt(h.slice(i, i + 2), 16) : 255), [r, g, b] = n.map(x => x / 255), max = Math.max(r, g, b), min = Math.min(r, g, b); return { r, g, b, a: h.length > 6 ? h.slice(6) : '', light: (max + min) / 2, chroma: max - min, kind: max - min < .035 ? 'grey' : g >= r && g >= b - .02 && g - r > .02 ? 'green' : b > r ? 'blue' : r - g > .35 && b > g * .5 ? 'red' : 'amber' } };
export function colour(c, role) {
  const p = parse(c), N = NIGHT, put = x => x + p.a, bright = p.chroma > .36;
  if (role === 'paper') {
    if (p.light > .72) { if (bright) return c; if (p.light > .995) return put(N.card); if (p.kind === 'amber' && p.chroma > .05) return put('#4b4247'); if (p.kind === 'red') return put('#573a48'); if (p.kind === 'green' && p.chroma > .025) return put('#2c4c52'); if (p.kind === 'blue' && p.chroma > .05) return put('#2f4668'); return put(p.light > .955 && p.chroma < .02 ? N.page : p.light > .86 ? N.chip : N.line) }
    if (p.light < .13 && p.chroma < .11 && p.kind !== 'blue') return put(N.deep);
    return p.kind === 'green' && p.light > .12 && p.light < .45 && p.chroma > .1 ? put(N.green) : c;
  }
  if (p.light > .6) return role !== 'edge' || bright ? c : p.a === '' ? p.light > .97 ? c : N.line : p.light > .97 ? '#ffffff2e' : c;
  if (bright && p.light > .42) return c;
  if (p.a) return role === 'edge' && p.r + p.g + p.b > 0 && p.kind !== 'grey' ? put(N.ink) : c;
  if (p.kind === 'green' && p.chroma > .1) return N.mint; if (p.kind === 'red' || p.r - p.g > .3 && p.g < .4 && p.b > .1) return '#ffb3a6'; if (p.kind === 'amber' && p.chroma > .12) return '#ffcf9c'; if (p.kind === 'blue' && p.chroma > .3) return '#a5c9f3';
  return role === 'edge' ? N.quiet : p.light < .22 ? N.ink : N.quiet;
}
const split = (s, by) => { const out = []; let deep = 0, q = '', from = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === q && s[i - 1] !== '\\') q = '' } else if (c === '"' || c === "'") q = c; else if (c === '(') deep++; else if (c === ')') deep--; else if (c === by && !deep) { out.push(s.slice(from, i)); from = i + 1 } } out.push(s.slice(from)); return out };
const VARS = { word: { accent: NIGHT.mint }, edge: { accent: NIGHT.mint }, paper: { accent: NIGHT.green, ink: NIGHT.deep, muted: NIGHT.line } };
function declarations(body) {
  const all = split(body, ';').map(d => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim()] }).filter(([k, v]) => k && v), paper = all.filter(([k]) => /^background/.test(k)).map(x => x[1]).join(' ');
  // Words on orange or yellow stay dark, at night as by day.
  const sunny = (paper.match(/#[0-9a-f]{3,8}\b/gi) || []).some(c => { const p = parse(c); return p.light > .45 && p.chroma > .36 }) && !/gradient/.test(paper);
  return all.filter(([k]) => ABOUT.test(k)).map(([k, v]) => { const role = ROLE.find(([r]) => r.test(k))[1]; if (sunny && role === 'word') return [k, v.replace(/var\(--ink\)/g, '#12262b')];
    if (k === 'box-shadow') return [k, split(v, ',').map(x => /inset|(^|\s)0 0 0 /.test(x) ? paint(x, k, role) : x.replace(/#[0-9a-f]{3,8}\b/gi, '#0006')).join(',')];
    return [k, paint(v, k, role)] });
}
const paint = (v, k, role) => v.replace(/url\([^)]*\)|var\(--(\w+)\)|#[0-9a-f]{3,8}\b|\b(white|black)\b/gi, (m, name) => /^url/i.test(m) ? m : name ? VARS[role]?.[name] || m : role === 'word' && k === 'fill' && parse(m).light > .6 ? m : colour(m, role));
function rules(css) {
  let out = '', i = 0;
  while (i < css.length) {
    const open = css.indexOf('{', i); if (open < 0) break; const head = css.slice(i, open).trim(); let deep = 1, j = open + 1; while (deep && j < css.length) { if (css[j] === '{') deep++; if (css[j] === '}') deep--; j++ } const body = css.slice(open + 1, j - 1); i = j;
    if (/^@(media|supports|container)/.test(head)) { const inner = rules(body); if (inner) out += head + '{\n' + inner + '}\n' }
    // The man of the icon keeps his coat.
    else if (head[0] !== '@' && head !== ':root' && !/\.pin-coat/.test(head)) { const d = declarations(body); if (d.length) out += head + '{' + d.map(x => x.join(':')).join(';') + '}\n' }
  }
  return out;
}
// Not in the styles of the app, or not to be worked out from the colour alone.
const OWN = `
.on-walk .flip-dots i.on{background:#ffc72e}
dialog{background:${NIGHT.card};color:${NIGHT.ink}}
.on-walk #visitProgress .walk-guide.to-make{color:${NIGHT.ink}}
#accountMenu{background:${NIGHT.card}!important}
input,select,textarea{background-color:${NIGHT.page}!important;color:${NIGHT.ink}}
.leaflet-popup-content-wrapper,.leaflet-popup-tip,.leaflet-bar a{background:${NIGHT.card};color:${NIGHT.ink}}.leaflet-bar a{border-color:${NIGHT.line}}.leaflet-container .leaflet-control-attribution{background:#1c2840cc;color:${NIGHT.quiet}}.leaflet-container .leaflet-control-attribution a{color:${NIGHT.ink}}
/* The same map with every name, turned to night: light and dark change places, the colours stay, and the night blue shines through. */
.leaflet-gl-layer,.leaflet-tile{filter:invert(.92) hue-rotate(180deg);opacity:.72}.leaflet-container{background:${NIGHT.card}!important}.leaflet-container:has(.leaflet-gl-layer,.leaflet-tile-loaded){background:#3d548a!important}
.leaflet-overlay-pane path[stroke="#14684E"]{stroke:${NIGHT.mint}}.leaflet-overlay-pane path[stroke="#8a6d3b"]{stroke:#ffcf9c}
`;
export function darkCss() {
  const parts = [...readFileSync(at('index.html'), 'utf8').matchAll(/href="(assets\/css\/[^"?]+)/g)].map(m => m[1]).filter(f => !f.endsWith('dark.css'));
  return `/* Made by scripts/build_dark.mjs from the styles of the day. Do not write here: the next run takes it away. */\n:root{color-scheme:dark;--bg:${NIGHT.page};--ink:${NIGHT.ink};--muted:${NIGHT.quiet};--line:${NIGHT.line};--accent:${NIGHT.mint};--ask:${NIGHT.chip};--ask-ink:${NIGHT.ink};--ask-go:${NIGHT.mint}}\n` + parts.map(f => rules(readFileSync(at(f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))).join('') + OWN.trim() + '\n';
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const css = darkCss(); if (process.argv[2] === '--check') { if (readFileSync(at('assets/css/dark.css'), 'utf8') !== css) { console.error('assets/css/dark.css is older than the styles. Run: node scripts/build_dark.mjs'); process.exit(1) } } else { writeFileSync(at('assets/css/dark.css'), css); console.log('assets/css/dark.css: ' + css.length + ' letters') } }
