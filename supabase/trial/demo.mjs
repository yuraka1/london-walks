// The demonstration data of the trial. Places and their positions are real, so that the map makes sense.
// Hours, prices and visit lengths are EXAMPLES, nobody has checked them, and the app says "Demo" next to them.
// The places to eat are invented: "Example café" stands where something to eat is easy to find.
// `node supabase/trial/make_seed.mjs` turns this file into seed.sql.
// place: id | name | kind of the app | lat | lon | minutes | hours | closed on (0 is Sunday) | adult | child | what it is
const read = text => text.trim().split('\n').map(line => {
  const [id, name, kind, lat, lon, minutes, hours, closed, adult, child, about] = line.split('|').map(x => x.trim());
  return { id, name, kind, lat: Number(lat), lon: Number(lon), minutes: Number(minutes), hours, closed: closed ? closed.split(',').map(Number) : [], adult: Number(adult), child: Number(child), about };
});
export const CITIES = [
  { id: 'prague', name: 'Prague', country: 'Czechia', currency: 'CZK', lat: 50.0866, lon: 14.4206, aliases: ['prague', 'praha', 'прага', 'praga', 'prag'], ride: [120, 60], pass: { name: 'Demo Prague pass', adult: 1900, child: 1000, covers: ['pr1', 'pr4', 'pr5', 'pr6', 'pr7', 'pr10'] }, example: { title: 'Old Prague in one day', stops: ['pr1', 'pr11', 'pr2', 'pr14', 'pr5', 'pr4', 'pr3'] }, places: read(`
pr1|Prague Castle|castle|50.0909|14.4005|120|09:00-17:00||450|300|castle, history, view
pr2|Charles Bridge|sight|50.0865|14.4114|30|00:00-23:59||0|0|bridge, view, photos, children
pr3|Old Town Square|sight|50.0875|14.4213|30|00:00-23:59||0|0|square, history, photos
pr4|Old Town Hall with the Astronomical Clock|sight|50.0870|14.4207|45|09:00-19:00||350|250|clock, tower, view, history, children
pr5|Klementinum|museum|50.0867|14.4163|60|10:00-18:00||300|200|library, tower, history, architecture
pr6|Petřín Lookout Tower|sight|50.0835|14.3951|60|10:00-18:00||220|150|tower, park, view, children
pr7|National Museum|museum|50.0789|14.4308|120|10:00-18:00||280|0|museum, nature, science, children
pr8|National Technical Museum|museum|50.0973|14.4250|120|09:00-18:00|1|280|130|museum, technology, trains, cars, children
pr9|Letná Park|park|50.0960|14.4200|45|00:00-23:59||0|0|park, view, playground, children
pr10|Vyšehrad|park|50.0645|14.4180|90|08:00-18:00||60|40|fortress, park, view, history, quiet
pr11|Wallenstein Garden|park|50.0900|14.4060|30|10:00-18:00||0|0|garden, peacocks, quiet, children
pr12|Municipal House|sight|50.0878|14.4281|45|10:00-20:00||290|0|architecture, art nouveau, music
pr13|Example café, Old Town|food|50.0860|14.4235|60|10:00-22:00||320|180|lunch, coffee, cakes, vegetarian
pr14|Example café, Lesser Town|food|50.0875|14.4047|60|10:00-22:00||350|190|lunch, dinner, Czech food
pr15|Example café, New Town|food|50.0810|14.4260|60|09:00-21:00||290|170|breakfast, lunch, vegetarian, children
pr16|Example café, by the river|food|50.0715|14.4143|60|11:00-22:00||300|170|lunch, dinner, river, street food`) },
  { id: 'london', name: 'London', country: 'United Kingdom', currency: 'GBP', lat: 51.5074, lon: -0.1278, aliases: ['london', 'лондон', 'londres', 'londyn'], ride: [9, 4], pass: { name: 'Demo London pass', adult: 95, child: 60, covers: ['lo1', 'lo4', 'lo9', 'lo10', 'lo12'] }, example: { title: 'London classics', stops: ['lo10', 'lo7', 'lo15', 'lo8', 'lo11', 'lo12'] }, places: read(`
lo1|Tower of London|castle|51.5081|-0.0759|150|10:00-16:30||35|18|castle, history, crown jewels, children
lo2|British Museum|museum|51.5194|-0.1270|120|10:00-17:00||0|0|museum, history, mummies, free, children
lo3|Natural History Museum|museum|51.4967|-0.1764|120|10:00-17:50||0|0|museum, dinosaurs, science, free, children
lo4|Tower Bridge|sight|51.5055|-0.0754|60|09:30-18:00||14|7|bridge, view, engines, photos
lo5|Tate Modern|museum|51.5076|-0.0994|90|10:00-18:00||0|0|modern art, view, free
lo6|Borough Market|food|51.5055|-0.0910|60|10:00-17:00|1|15|10|market, street food, lunch
lo7|St James's Park|park|51.5025|-0.1348|40|05:00-23:59||0|0|park, birds, playground, quiet, children
lo8|National Gallery|museum|51.5089|-0.1283|90|10:00-18:00||0|0|paintings, art, free
lo9|St Paul's Cathedral|church|51.5138|-0.0984|75|08:30-16:00|0|25|10|church, dome, view, history, architecture
lo10|Westminster Abbey|church|51.4993|-0.1273|90|09:30-15:30|0|30|13|church, kings, history
lo11|Covent Garden|shop|51.5117|-0.1240|45|10:00-20:00||0|0|market, street artists, shops, children
lo12|London Transport Museum|museum|51.5119|-0.1214|90|10:00-18:00||24|0|museum, buses, trains, children
lo13|Example café, Covent Garden|food|51.5125|-0.1262|60|09:00-22:00||18|10|lunch, dinner, vegetarian
lo14|Example café, South Kensington|food|51.4945|-0.1740|60|08:00-20:00||16|9|breakfast, lunch, cakes, children
lo15|Example café, Westminster|food|51.5010|-0.1300|60|08:00-20:00||17|9|breakfast, lunch, coffee
lo16|Example café, Tower Hill|food|51.5100|-0.0770|60|08:00-21:00||17|9|lunch, dinner, river`) },
  { id: 'paris', name: 'Paris', country: 'France', currency: 'EUR', lat: 48.8566, lon: 2.3522, aliases: ['paris', 'париж', 'parigi', 'parís', 'paryż'], ride: [12, 6], pass: { name: 'Demo Paris pass', adult: 70, child: 0, covers: ['pa2', 'pa4', 'pa5', 'pa7', 'pa8'] }, example: { title: 'Paris by the Seine', stops: ['pa3', 'pa4', 'pa13', 'pa6', 'pa8'] }, places: read(`
pa1|Eiffel Tower|sight|48.8584|2.2945|120|09:30-23:00||29|15|tower, view, photos, children
pa2|Louvre Museum|museum|48.8606|2.3376|180|09:00-18:00|2|22|0|museum, art, history
pa3|Notre-Dame de Paris|church|48.8530|2.3499|60|08:00-18:45||0|0|cathedral, history, architecture
pa4|Sainte-Chapelle|church|48.8554|2.3450|45|09:00-17:00||13|0|stained glass, church, history
pa5|Musée d'Orsay|museum|48.8600|2.3266|120|09:30-18:00|1|16|0|museum, paintings, art
pa6|Luxembourg Gardens|park|48.8462|2.3372|45|08:00-18:00||0|0|park, playground, boats, quiet, children
pa7|Arc de Triomphe|sight|48.8738|2.2950|60|10:00-22:30||16|0|arch, view, history
pa8|Panthéon|sight|48.8462|2.3464|60|10:00-18:00||13|0|history, architecture, dome
pa9|Sacré-Cœur|church|48.8867|2.3431|45|06:30-22:30||0|0|church, view, photos
pa10|Place des Vosges|sight|48.8556|2.3655|30|00:00-23:59||0|0|square, quiet, history
pa11|Jardin des Plantes|park|48.8440|2.3596|60|08:00-17:30||0|0|garden, plants, quiet, children
pa12|Cité des sciences|museum|48.8957|2.3879|150|10:00-18:00|1|13|10|science, museum, children, technology
pa13|Example café, Latin Quarter|food|48.8510|2.3440|60|08:00-23:00||20|11|lunch, dinner, crêpes, children
pa14|Example café, Le Marais|food|48.8575|2.3600|60|09:00-22:00||19|11|lunch, falafel, vegetarian
pa15|Example café, near the Eiffel Tower|food|48.8570|2.3010|60|08:00-22:00||22|12|breakfast, lunch, dinner
pa16|Example café, Montmartre|food|48.8848|2.3385|60|09:00-23:00||20|11|lunch, dinner, view`) },
  { id: 'rome', name: 'Rome', country: 'Italy', currency: 'EUR', lat: 41.9028, lon: 12.4964, aliases: ['rome', 'roma', 'рим', 'rzym', 'rom'], ride: [8, 8], pass: { name: 'Demo Rome pass', adult: 59, child: 20, covers: ['ro1', 'ro2', 'ro3', 'ro4', 'ro8'] }, example: { title: 'Ancient Rome', stops: ['ro1', 'ro2', 'ro13', 'ro5', 'ro7', 'ro6'] }, places: read(`
ro1|Colosseum|sight|41.8902|12.4922|90|08:30-18:30||18|0|ancient Rome, history, gladiators, children
ro2|Roman Forum|sight|41.8925|12.4853|90|09:00-18:30||18|0|ancient Rome, history, ruins
ro3|Vatican Museums|museum|41.9065|12.4536|180|08:00-18:00|0|20|10|museum, art, Sistine Chapel
ro4|Castel Sant'Angelo|castle|41.9031|12.4663|75|09:00-19:30|1|16|0|castle, view, history, children
ro5|Pantheon|church|41.8986|12.4769|45|09:00-19:00||5|0|ancient Rome, dome, architecture
ro6|Trevi Fountain|sight|41.9009|12.4833|20|00:00-23:59||0|0|fountain, photos, children
ro7|Piazza Navona|sight|41.8992|12.4731|30|00:00-23:59||0|0|square, fountains, street artists
ro8|Borghese Gallery|museum|41.9142|12.4921|120|09:00-19:00|1|15|2|sculpture, paintings, art
ro9|Villa Borghese gardens|park|41.9128|12.4850|60|06:00-23:59||0|0|park, boats, bicycles, quiet, children
ro10|Spanish Steps|sight|41.9058|12.4823|20|00:00-23:59||0|0|stairs, view, photos
ro11|St Peter's Basilica|church|41.9022|12.4539|90|07:00-18:30||0|0|church, dome, art, view
ro12|Explora children's museum|museum|41.9149|12.4757|105|10:00-18:00|1|12|12|museum, play, children, science
ro13|Example trattoria, Monti|food|41.8955|12.4935|60|12:00-22:30||18|11|lunch, dinner, pasta
ro14|Example trattoria, near the Pantheon|food|41.8975|12.4752|60|11:30-23:00||20|12|lunch, dinner, pizza, vegetarian
ro15|Example café, Prati|food|41.9070|12.4620|60|08:00-21:00||15|9|breakfast, lunch, ice cream, children
ro16|Example trattoria, Trastevere|food|41.8890|12.4700|75|12:00-23:00||19|11|lunch, dinner, evening`) },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', currency: 'EUR', lat: 41.3874, lon: 2.1686, aliases: ['barcelona', 'барселона', 'barcelone', 'barcellona'], ride: [12, 12], pass: { name: 'Demo Barcelona pass', adult: 60, child: 32, covers: ['ba2', 'ba3', 'ba5', 'ba7', 'ba8'] }, example: { title: 'Gaudí and the old town', stops: ['ba1', 'ba3', 'ba14', 'ba4', 'ba12', 'ba6'] }, places: read(`
ba1|Sagrada Família|church|41.4036|2.1744|90|09:00-18:00||26|0|church, Gaudí, architecture, view
ba2|Park Güell|park|41.4145|2.1527|90|09:30-17:30||18|13|park, Gaudí, view, mosaics, children
ba3|Casa Batlló|sight|41.3917|2.1649|75|09:00-20:00||29|0|Gaudí, architecture, house
ba4|Barcelona Cathedral|church|41.3840|2.1762|45|09:30-18:30||14|8|cathedral, geese, history
ba5|Picasso Museum|museum|41.3853|2.1809|90|10:00-19:00|1|14|0|museum, paintings, art
ba6|Ciutadella Park|park|41.3881|2.1860|60|10:00-22:00||0|0|park, boats, fountain, playground, children
ba7|CosmoCaixa|museum|41.4131|2.1313|150|10:00-20:00||8|0|science, museum, rainforest, children
ba8|Barcelona Aquarium|fun|41.3765|2.1845|90|10:00-20:00||25|18|aquarium, sharks, sea, children
ba9|La Boqueria market|food|41.3817|2.1716|45|08:00-20:30|0|14|9|market, fruit, street food, lunch
ba10|Barceloneta Beach|outside|41.3784|2.1925|60|00:00-23:59||0|0|beach, sea, quiet, children
ba11|Montjuïc Castle|castle|41.3634|2.1660|75|10:00-18:00||12|0|castle, view, history
ba12|Plaça Reial|sight|41.3800|2.1753|20|00:00-23:59||0|0|square, evening, photos
ba13|Example café, Gothic Quarter|food|41.3828|2.1770|60|09:00-23:00||17|10|lunch, dinner, tapas, vegetarian
ba14|Example café, Eixample|food|41.3950|2.1690|60|08:00-22:00||16|10|breakfast, lunch, dinner
ba15|Example café, Gràcia|food|41.4030|2.1570|60|09:00-22:00||15|9|lunch, vegetarian, children
ba16|Example café, by the sea|food|41.3800|2.1890|60|11:00-23:00||21|12|lunch, dinner, fish, sea`) },
];
