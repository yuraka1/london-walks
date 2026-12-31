// Real places of five towns for the stand-in, so that a plan made without a model looks and behaves like one. Positions are real; the lengths of
// the visits are guesses. The same places as the demonstration data in supabase/trial/demo.mjs, which nobody deploys.
// town | how people write it, then: name | kind | lat | lon | minutes | words
const LIST = `
# Prague | prague, praha, прага, praga, prag
Prague Castle|castle|50.0909|14.4005|120|castle, history, view
Charles Bridge|sight|50.0865|14.4114|30|bridge, view, photos, children
Old Town Square|sight|50.0875|14.4213|30|square, history, photos
Old Town Hall with the Astronomical Clock|sight|50.087|14.4207|45|clock, tower, view, history, children
Klementinum|museum|50.0867|14.4163|60|library, tower, history, architecture
Petřín Lookout Tower|sight|50.0835|14.3951|60|tower, park, view, children
National Museum|museum|50.0789|14.4308|120|museum, nature, science, children
National Technical Museum|museum|50.0973|14.425|120|museum, technology, trains, cars, children
Letná Park|park|50.096|14.42|45|park, view, playground, children
Vyšehrad|park|50.0645|14.418|90|fortress, park, view, history, quiet
Wallenstein Garden|park|50.09|14.406|30|garden, peacocks, quiet, children
Municipal House|sight|50.0878|14.4281|45|architecture, art nouveau, music
Example café, Old Town|food|50.086|14.4235|60|lunch, coffee, cakes, vegetarian
Example café, Lesser Town|food|50.0875|14.4047|60|lunch, dinner, Czech food
Example café, New Town|food|50.081|14.426|60|breakfast, lunch, vegetarian, children
# London | london, лондон, londres, londyn
Tower of London|castle|51.5081|-0.0759|150|castle, history, crown jewels, children
British Museum|museum|51.5194|-0.127|120|museum, history, mummies, free, children
Natural History Museum|museum|51.4967|-0.1764|120|museum, dinosaurs, science, free, children
Tower Bridge|sight|51.5055|-0.0754|60|bridge, view, engines, photos
Tate Modern|museum|51.5076|-0.0994|90|modern art, view, free
St James's Park|park|51.5025|-0.1348|40|park, birds, playground, quiet, children
National Gallery|museum|51.5089|-0.1283|90|paintings, art, free
St Paul's Cathedral|church|51.5138|-0.0984|75|church, dome, view, history, architecture
Westminster Abbey|church|51.4993|-0.1273|90|church, kings, history
Covent Garden|shop|51.5117|-0.124|45|market, street artists, shops, children
London Transport Museum|museum|51.5119|-0.1214|90|museum, buses, trains, children
Borough Market|food|51.5055|-0.091|60|market, street food, lunch
Example café, Covent Garden|food|51.5125|-0.1262|60|lunch, dinner, vegetarian
Example café, South Kensington|food|51.4945|-0.174|60|breakfast, lunch, cakes, children
# Paris | paris, париж, parigi, parís, paryż
Eiffel Tower|sight|48.8584|2.2945|120|tower, view, photos, children
Louvre Museum|museum|48.8606|2.3376|180|museum, art, history
Notre-Dame de Paris|church|48.853|2.3499|60|cathedral, history, architecture
Sainte-Chapelle|church|48.8554|2.345|45|stained glass, church, history
Musée d'Orsay|museum|48.86|2.3266|120|museum, paintings, art
Luxembourg Gardens|park|48.8462|2.3372|45|park, playground, boats, quiet, children
Arc de Triomphe|sight|48.8738|2.295|60|arch, view, history
Panthéon|sight|48.8462|2.3464|60|history, architecture, dome
Sacré-Cœur|church|48.8867|2.3431|45|church, view, photos
Place des Vosges|sight|48.8556|2.3655|30|square, quiet, history
Jardin des Plantes|park|48.844|2.3596|60|garden, plants, quiet, children
Cité des sciences|museum|48.8957|2.3879|150|science, museum, children, technology
Example café, Latin Quarter|food|48.851|2.344|60|lunch, dinner, crêpes, children
Example café, Le Marais|food|48.8575|2.36|60|lunch, falafel, vegetarian
Example café, near the Eiffel Tower|food|48.857|2.301|60|breakfast, lunch, dinner
# Rome | rome, roma, рим, rzym, rom
Colosseum|sight|41.8902|12.4922|90|ancient Rome, history, gladiators, children
Roman Forum|sight|41.8925|12.4853|90|ancient Rome, history, ruins
Vatican Museums|museum|41.9065|12.4536|180|museum, art, Sistine Chapel
Castel Sant'Angelo|castle|41.9031|12.4663|75|castle, view, history, children
Pantheon|church|41.8986|12.4769|45|ancient Rome, dome, architecture
Trevi Fountain|sight|41.9009|12.4833|20|fountain, photos, children
Piazza Navona|sight|41.8992|12.4731|30|square, fountains, street artists
Borghese Gallery|museum|41.9142|12.4921|120|sculpture, paintings, art
Villa Borghese gardens|park|41.9128|12.485|60|park, boats, bicycles, quiet, children
Spanish Steps|sight|41.9058|12.4823|20|stairs, view, photos
St Peter's Basilica|church|41.9022|12.4539|90|church, dome, art, view
Explora children's museum|museum|41.9149|12.4757|105|museum, play, children, science
Example trattoria, Monti|food|41.8955|12.4935|60|lunch, dinner, pasta
Example trattoria, near the Pantheon|food|41.8975|12.4752|60|lunch, dinner, pizza, vegetarian
Example café, Prati|food|41.907|12.462|60|breakfast, lunch, ice cream, children
# Barcelona | barcelona, барселона, barcelone, barcellona
Sagrada Família|church|41.4036|2.1744|90|church, Gaudí, architecture, view
Park Güell|park|41.4145|2.1527|90|park, Gaudí, view, mosaics, children
Casa Batlló|sight|41.3917|2.1649|75|Gaudí, architecture, house
Barcelona Cathedral|church|41.384|2.1762|45|cathedral, geese, history
Picasso Museum|museum|41.3853|2.1809|90|museum, paintings, art
Ciutadella Park|park|41.3881|2.186|60|park, boats, fountain, playground, children
CosmoCaixa|museum|41.4131|2.1313|150|science, museum, rainforest, children
Barcelona Aquarium|fun|41.3765|2.1845|90|aquarium, sharks, sea, children
Barceloneta Beach|outside|41.3784|2.1925|60|beach, sea, quiet, children
Montjuïc Castle|castle|41.3634|2.166|75|castle, view, history
Plaça Reial|sight|41.38|2.1753|20|square, evening, photos
La Boqueria market|food|41.3817|2.1716|45|market, fruit, street food, lunch
Example café, Gothic Quarter|food|41.3828|2.177|60|lunch, dinner, tapas, vegetarian
Example café, Eixample|food|41.395|2.169|60|breakfast, lunch, dinner
`;
export type MockPlace = { name: string; kind: string; lat: number; lon: number; minutes: number; about: string };
export type MockTown = { name: string; also: string[]; places: MockPlace[] };
export const TOWNS: MockTown[] = LIST.trim().split(/^# /m).filter(Boolean).map((part) => {
  const [head, ...rows] = part.trim().split("\n"), [name, also] = head.split("|").map((x) => x.trim());
  return { name, also: also.split(",").map((x) => x.trim()), places: rows.map((r) => r.split("|")).map(([n, kind, lat, lon, minutes, about]) => ({ name: n, kind, lat: Number(lat), lon: Number(lon), minutes: Number(minutes), about })) };
});
export const townOf = (where: string) => TOWNS.find((t) => t.also.some((a) => where.toLowerCase().includes(a)));
