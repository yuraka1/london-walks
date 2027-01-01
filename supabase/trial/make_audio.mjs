// Makes the demonstration sound of the trial: a computer voice, so that nobody's voice or work is used. Needs espeak-ng and ffmpeg.
// Writes audio/*.mp3, audio.sql and the list of files for functions/trial-audio. Run it after a change: node supabase/trial/make_audio.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { CITIES } from './demo.mjs';
const PARTS = [
  ['pr1', 'general', 'History', 'A castle with a town inside', 'Prague Castle is not one building. It is a small town of palaces, churches, gardens and lanes on a hill above the river. Kings lived here for centuries, and today the president of the country works here. Look for the tall towers in the middle. They belong to Saint Vitus Cathedral, and it took almost six hundred years to finish it.'],
  ['pr2', 'children', 'Look around', 'Statues to count', 'You are on a very old bridge made of stone. Along both sides stand thirty statues. Can you count them while you walk? Find the one with five golden stars around his head. Many people touch the picture under him and make a wish.'],
  ['lo1', 'general', 'History', 'A fortress, a prison, a safe', 'The Tower of London began almost a thousand years ago, soon after the Normans took England. The white building in the middle is the oldest part. Since then it was a palace, a prison and even a zoo. The jewels of the crown are still kept here.'],
  ['lo2', 'children', 'Look around', 'A stone with three kinds of writing', 'In this museum there is a dark grey stone that helped people read the writing of ancient Egypt. The same words are written on it in three ways. It is called the Rosetta Stone. When you find it, look closely. Which of the three has little pictures of birds?'],
  ['pa3', 'general', 'Architecture', 'The church on the island', 'Notre Dame stands on an island in the river Seine. People began to build it in the twelfth century and needed almost two hundred years. In 2019 a fire destroyed the roof and the spire. They were built again, and the church opened its doors in December 2024.'],
  ['ro1', 'general', 'History', 'Fifty thousand people and eighty doors', 'The Colosseum opened almost two thousand years ago. About fifty thousand people could sit here. There were around eighty entrances with numbers above them, so everybody found the way to the right seat, much like in a stadium today.'],
  ['ba1', 'general', 'Architecture', 'A church like a forest', 'The Sagrada Familia was started in 1882 and is still being built. Its architect, Antoni Gaudi, worked on it for more than forty years. Inside, the columns divide near the top like the branches of trees, and the light changes colour through the day.'],
];
const sql = v => "'" + String(v).replace(/'/g, "''") + "'", id = n => `d0000000-0000-4000-8000-${String(n).padStart(12, '0')}`, at = f => new URL(f, import.meta.url).pathname, rows = [], list = [];
const places = CITIES.flatMap(c => c.places);
PARTS.forEach(([place, audience, topic, title, text], i) => {
  const p = places.find(p => p.id === place), n = i + 1; if (!p) throw Error('No such place: ' + place);
  const wav = at(`audio/${n}.wav`), mp3 = at(`audio/${n}.mp3`);
  execFileSync('espeak-ng', ['-v', 'en-gb', '-s', '145', '-g', '3', '-w', wav, `This is a demonstration with a computer voice. ${text}`]);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '40k', '-map_metadata', '-1', '-fflags', '+bitexact', '-metadata', 'title=Demo', mp3]);
  const seconds = Math.round((readFileSync(wav).length - 44) / 2 / 22050); rmSync(wav); const sha = createHash('sha256').update(readFileSync(mp3)).digest('hex'), osm = 'N9000000000' + String(n).padStart(4, '0');
  list.push({ n, file: `${id(n)}/1.mp3`, sha });
  rows.push(`insert into public.places(osm, name, lat, lon, type) values ('${osm}', ${sql(p.name)}, ${p.lat}, ${p.lon}, 'tourism=attraction') on conflict (osm) do nothing;
insert into public.audio_fragments(id, osm, lang, audience, topic, title) values ('${id(n)}', '${osm}', 'en', '${audience}', ${sql(topic)}, ${sql('Demo: ' + title)}) on conflict (id) do nothing;
insert into public.audio_versions(id, fragment_id, number, terms_id, seconds, file, sha256, published_at) values ('${id(100 + n)}', '${id(n)}', 1, '${id(901)}', ${seconds}, '${id(n)}/1.mp3', '${sha}', now()) on conflict do nothing;`);
});
writeFileSync(at('audio.sql'), `-- Made by make_audio.mjs. Do not change it by hand. The demonstration sound: free, a computer voice, no real creator. Safe to run again.
-- The places have made-up numbers (N9000000000...), so that they are never taken for real ones. The files: functions/trial-audio.
begin;
insert into public.creators(id, name) values ('${id(900)}', 'Demo voice') on conflict (id) do nothing;
insert into public.creator_terms(id, creator_id, terms, terms_sha256, licence, accepted_at) values ('${id(901)}', '${id(900)}', 'Demo terms', '${createHash('sha256').update('Demo terms').digest('hex')}', 'Computer voice made for the trial. Free. Deleted after the trial.', now()) on conflict (id) do nothing;
${rows.join('\n')}
-- It belongs to no story of a guide, so it is said here that it is free for everybody with an account. Without this it stays closed.
update public.audio_fragments set free = true where id in (${list.map(x => `'${id(x.n)}'`).join(', ')}) and not free;
commit;
`);
writeFileSync(at('functions/trial-audio/files.ts'), `// Made by make_audio.mjs.\nexport const FILES = ${JSON.stringify(list, null, 2)};\n`);
