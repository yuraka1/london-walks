// Makes the page of the trial out of the app: node scripts/build_trial.mjs <folder>
// The same files; other are only the address and the public key of the test project, the names on the phone, and a mark that it is a trial.
// The folder is what goes to the site of the trial. Nothing here publishes anything. docs/TRIAL.md
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TRIAL = { url: 'https://irxwvjjonyzqsvgiycdm.supabase.co', key: 'sb_publishable_NhNQVcfDLJvFzGFo70WwbA_AM9ZrjiL', page: 'https://yuraka1.github.io/any-walks-trial/', site: '', count: { way: 'supabase', site: 'https://yuraka1.github.io/any-walks/' }, guests: true, trial: true, store: 'trial:' };
export function buildTrial(to) {
  const root = fileURLToPath(new URL('..', import.meta.url)), at = f => join(root, f);
  if (existsSync(join(to, 'supabase')) || resolve(to) === resolve(root)) throw Error('This folder is the app itself.');
  mkdirSync(to, { recursive: true });
  // The number of the copy that is in the folder already. A phone keeps the parts under it, so the next copy gets a higher one: 128, then 12801, 12802…
  const before = existsSync(join(to, 'sw.js')) ? Number(readFileSync(join(to, 'sw.js'), 'utf8').match(/-v(\d+)/)?.[1]) || 0 : 0;
  for (const f of ['index.html', 'sw.js', 'numbers.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'lib', 'assets', 'routes']) if (existsSync(at(f))) cpSync(at(f), join(to, f), { recursive: true });
  // The demo of earnings is a page of the trial only: the app itself does not have it. docs/CREATOR_EARNINGS.md
  cpSync(at('supabase/trial/page/earnings.html'), join(to, 'earnings.html'));
  // Every change has to find its place, so a change of the app cannot quietly send the trial to the live database.
  const change = (f, ...pairs) => {
    let text = readFileSync(join(to, f), 'utf8');
    for (const [from, into] of pairs) {
      if (!(from instanceof RegExp ? from.test(text) : text.includes(from))) throw Error(`${f} has changed: ${from}`);
      text = text.replace(from, into);
    }
    writeFileSync(join(to, f), text);
  };
  change('assets/js/app/config.js', [/const LW_CONFIG=\{[\s\S]*?\n\};/, `const LW_CONFIG=${JSON.stringify(TRIAL)};`]);
  change('sw.js', ["'london-walks-v", "'any-walks-trial-v"]);
  change('assets/js/services/updates.js', ['london-walks-v', 'any-walks-trial-v']);
  change('manifest.webmanifest', ['"name": "Any Walks"', '"name": "Any Walks trial"'], ['"short_name": "Any Walks"', '"short_name": "Walks trial"']);
  change('index.html', [/<title>[^<]*<\/title>/, '<title>Any Walks trial</title>\n<meta name="robots" content="noindex,nofollow">'], [/(<meta name="apple-mobile-web-app-title" content=")[^"]*"/, '$1Walks trial"']);
  const own = readFileSync(join(to, 'sw.js'), 'utf8').match(/-v(\d+)/)[1], next = String(Math.max(Number(own) * 100 + 1, before + 1));
  if (before) { change('sw.js', ['-trial-v' + own, '-trial-v' + next]); change('index.html', ['const APP_VERSION=' + own + ';', 'const APP_VERSION=' + next + ';'], [new RegExp('\\?v=' + own + '"', 'g'), '?v=' + next + '"']) }
  writeFileSync(join(to, '.nojekyll'), '');
  const live = ['index.html', 'sw.js', 'assets/js/app/config.js', 'assets/js/services/supabase.js', 'assets/js/services/cloud.js'].filter(f => readFileSync(join(to, f), 'utf8').includes('mvszvfehmexshvolvwnk'));
  if (live.length) throw Error('The live project is still named in ' + live.join(', '));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('Say where to: node scripts/build_trial.mjs <folder>');
  buildTrial(process.argv[2]);
  console.log('The trial is in ' + process.argv[2]);
}
