// Makes the two pages for creators as they go to the site: node scripts/release_creators.mjs <folder>
// It fills in what the drafts leave open and writes nothing while something is missing. It publishes nothing. docs/CREATOR_DEPLOYMENT.md
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const GATES = {
  lia: 'the Legitimate Interests Assessment is completed and signed',
  deletion: 'the deletion process is set up and tested',
  access: 'the access to the form, the mailbox and Drive is checked',
  adults: 'the owner has confirmed 18 and over',
  links: 'somebody has opened every link of the notice by hand',
  words: 'the owner has approved both pages',
};
const html = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function releaseCreators(to, env) {
  const root = fileURLToPath(new URL('..', import.meta.url)), open = [], get = k => (env[k] || '').trim();
  const address = get('CREATORS_ADDRESS'), state = get('CREATORS_APPLICATIONS') || 'closed', search = get('CREATORS_SEARCH') || 'hidden', said = get('CREATORS_CONFIRMED').split(/[\s,]+/);
  if (resolve(to) === resolve(root)) throw Error('This folder is the project itself.');
  if (!/^https:\/\/[^/\s]+\.[^/\s]+\/(\S*\/)?creators\/$/.test(address)) open.push('CREATORS_ADDRESS: https://…/creators/');
  for (const [k, what] of [['NOTICE_CONTROLLER', 'who runs Any Walks'], ['NOTICE_DATE', 'the day of the notice, e.g. 5 January 2027'], ['NOTICE_TRANSFER', 'the whole sentence about data that Google keeps abroad']]) if (!get(k) || /[[\]]|to be confirmed/i.test(get(k))) open.push(`${k}: ${what}`);
  for (const [k, what] of Object.entries(GATES)) if (!said.includes(k)) open.push(`CREATORS_CONFIRMED lacks "${k}": ${what}`);
  if (!['closed', 'open'].includes(state)) open.push('CREATORS_APPLICATIONS: closed or open');
  if (!['hidden', 'shown'].includes(search)) open.push('CREATORS_SEARCH: hidden or shown');
  if (state === 'open' && !said.includes('form')) open.push('CREATORS_CONFIRMED lacks "form": the whole way with the real form is tried and the owner has said to open it');
  if (open.length) throw Object.assign(Error('Not made. Still open:\n- ' + open.join('\n- ')), { open });

  const change = (text, ...pairs) => { for (const [from, into] of pairs) { if (!(from instanceof RegExp ? from.test(text) : text.includes(from))) throw Error('The page has changed: ' + from); text = text.replace(from, () => into) } return text };
  let page = readFileSync(join(root, 'creators/index.html'), 'utf8'), notice = readFileSync(join(root, 'creators/privacy/index.html'), 'utf8');
  const block = page.match(/<!-- ADDRESS\n([\s\S]*?)-->\n/)[1].replaceAll('https://PRODUCTION-ADDRESS/creators/', address);
  page = change(page, [/<!-- NOT FOR THE SITE[\s\S]*?-->\n/, ''], [/<!-- ADDRESS\n[\s\S]*?-->\n/, search === 'shown' ? block : ''], ['data-applications="closed"', `data-applications="${state}"`]);
  if (state === 'closed') page = change(page, [/data-form="[^"]*"/, 'data-form=""']); // Nobody has to find the form before it opens.
  if (search === 'shown') page = change(page, ['<meta name="robots" content="noindex">\n', '']);
  notice = change(notice, [/<!-- DRAFT[\s\S]*?-->\n/, ''], [/<p class="draft" data-draft>[^\n]*\n/, '']);
  for (const [k, name] of [['controller', 'NOTICE_CONTROLLER'], ['date', 'NOTICE_DATE'], ['transfer', 'NOTICE_TRANSFER']]) notice = change(notice, [new RegExp(`<mark data-setting="${k}">[^<]*</mark>`), html(get(name))]);
  for (const k of ['lia', 'deletion', 'access', 'adults']) notice = change(notice, [new RegExp(` <mark data-until="${k}">[^<]*</mark>`), '']);
  notice = notice.replace(/^mark\{.*\n/m, '').replace(/^\.draft\{.*\n/m, '');
  for (const [n, text] of [['page', page], ['notice', notice]]) { const left = text.match(/<mark|\[[^\]\n]*(?:Conditional|confirmed|safeguards|date)[^\]\n]*\]|PRODUCTION-ADDRESS|data-draft|not approved/i); if (left) throw Error(`Something is left open in the ${n}: ${left[0]}`) }

  mkdirSync(join(to, 'creators/privacy'), { recursive: true });
  writeFileSync(join(to, 'creators/index.html'), page); writeFileSync(join(to, 'creators/privacy/index.html'), notice); for (const f of ['share.jpg', 'mark.svg', 'icon.png']) cpSync(join(root, 'creators', f), join(to, 'creators', f));
  return { state, search };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('Say where to: node scripts/release_creators.mjs <folder>'); process.exit(1) }
  try { const r = releaseCreators(process.argv[2], process.env); console.log(`Made in ${process.argv[2]}: applications ${r.state}, search engines ${r.search}. Nothing is published.`) } catch (e) { console.error(e.message); process.exit(1) }
}
