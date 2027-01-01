// The cities that have a page. A new one: an entry here, its walks in routes/, and the same id in TOWN_LINKS of assets/js/features/home.js; tests/site.mjs compares them.
// Only what stays true: no prices, no opening hours. Every place has its official page.
const ps = (...l) => l.map(t => `<p>${t}</p>`).join('');
// days: how to split the city, the first thing on its page.
export const CITIES = {
  london: {
    bare: 'London', walks: ['london-along-the-thames', 'london-museums-and-park'], title: 'London trip plan: places, walks and savings | Any Walks', h1: 'Plan a trip to London',
    description: 'Plan a London trip that fits: a good first day by the Thames, free museums, two ready-made walks, what’s worth booking, and tips for going with children.',
    lead: 'London is huge. Don’t try to see all of it. Pick one part each day and walk there.',
    short: 'Free museums, a river walk past the big sights, and far too much for one weekend. We’ll help you choose.',
    days: [['If you’ve got one day', ps('Stay by the river. Between Westminster and Tower Bridge there’s a wide path along the south bank, and a lot of the London you know from pictures is right beside it.', 'Choose two places to go inside, and enjoy the rest from the path. Borough Market is a good spot for lunch.')],
      ['If you’ve got two or three', ps('Give each day its own part of town.') + `<dl class="rows"><div><dt>By the river</dt><dd>Westminster, Tate Modern, Borough Market, Tower Bridge.</dd></div><div><dt>Museums and a park</dt><dd>South Kensington, then Kensington Gardens.</dd></div><div><dt>The old city</dt><dd>St Paul’s and the Tower of London. Go to the Tower early and give it half a day.</dd></div></dl>` + ps('Try to do all three in one day and you’ll mostly see the Underground.')]],
    walksNote: 'All six stops of the Thames walk make a very full day. Take one or two out and see what happens to the times.',
    places: [
      { name: 'Tower of London', text: 'A castle, a prison and the Crown Jewels. Go early and give it half a day.', link: 'https://www.hrp.org.uk/tower-of-london/' },
      { name: 'British Museum', text: 'Two million years of history. Pick three rooms, not thirty.', free: 'Free, except special exhibitions', link: 'https://www.britishmuseum.org/' },
      { name: 'Westminster Abbey', text: 'Where kings and queens are crowned, and where many of them are buried.', link: 'https://www.westminster-abbey.org/' },
      { name: 'St Paul’s Cathedral', text: 'That famous dome. You can climb it.', link: 'https://www.stpauls.co.uk/' },
      { name: 'Tate Modern', text: 'Modern art in an old power station. Go in for the enormous Turbine Hall, even if art isn’t your thing.', free: 'Free, except special exhibitions', link: 'https://www.tate.org.uk/visit/tate-modern' },
      { name: 'National Gallery', text: 'Van Gogh, Turner and Leonardo, right on Trafalgar Square.', free: 'Free, except special exhibitions', link: 'https://www.nationalgallery.org.uk/' },
      { name: 'Natural History Museum', text: 'Dinosaurs, and a blue whale over your head.', free: 'Free, except special exhibitions', link: 'https://www.nhm.ac.uk/' },
      { name: 'Tower Bridge', text: 'The one everybody thinks is London Bridge. Walk across for nothing, or pay to go up to the glass floor.', free: 'Free to walk across', link: 'https://www.towerbridge.org.uk/' },
      { name: 'Borough Market', text: 'Cheese, bread and hot lunches under the railway arches. Go hungry, and try to avoid Saturday lunchtime.', free: 'Free to walk through', link: 'https://boroughmarket.org.uk/' },
    ],
    ticketsTitle: 'What’s free, and what isn’t',
    tickets: t => ps('Start with the free things, because there are lots. You can see the main collections at the British Museum, National Gallery, Tate Modern, Natural History Museum, Science Museum and V&amp;A without paying. When it’s busy you may need to book a free slot.', 'The Tower, the Abbey, St Paul’s and the London Eye all cost money, and it adds up fast.', `Thinking about a pass? Count only the places you’d pay for. Don’t count the free museums. ${t.a('save-money/#pass', 'Is a pass worth it?')}`),
    family: t => ps('South Kensington is a good place to start. The museums are free, so nobody minds if you leave after an hour. Then there’s Kensington Gardens to run around in.', `The Diana Memorial Playground is there too, rebuilt in 2026 around a big wooden ship. Check the ${t.out('https://www.royalparks.org.uk/visit/parks/kensington-gardens', 'Royal Parks page')} before you promise it to anybody.`, `Up to four children under 11 travel free with a paying adult on the Tube, DLR, Overground and Elizabeth line. ${t.out('https://tfl.gov.uk/fares/free-and-discounted-travel', 'Transport for London')} has the details. ${t.a('family-city-trips/', 'More ideas for families')}`),
    around: () => ps('Tap in with a bank card or phone, one for each adult. There’s a daily limit on what you pay, so you don’t need to work out which ticket to buy.', 'In the centre, look at the map before you get on a train. Covent Garden and Leicester Square are only a few minutes apart on foot.'),
  },
  prague: {
    bare: 'Prague', walks: ['prague-castle-to-old-town', 'prague-petrin-with-children'], title: 'Prague trip plan: places, walks and savings | Any Walks', h1: 'Plan a trip to Prague',
    description: 'Plan a Prague trip on foot: start at the castle and walk down to the Old Town. Two ready-made walks, quieter places, city passes and tips for families.',
    lead: 'There’s a castle on one side, an old town on the other and a bridge in the middle. You can do most of it on foot, and if you start at the top, it’s nearly all downhill.',
    short: 'A castle, a bridge and an old town, all close enough to walk. Start at the top and go down.',
    days: [['If you’ve got one day', ps('Take the tram up to the castle and walk down. Cross Charles Bridge and finish in the Old Town. It’s the classic first day, and it works.', 'The streets between the bridge and the clock get very busy. Go early, or come back in the evening when it’s calmer.')],
      ['If you’ve got two', ps('Spend the second day somewhere quieter. Climb Petřín hill for the view, or take a tram to Vyšehrad, an old fort high above the river.')]],
    places: [
      { name: 'Prague Castle', text: 'More like a small town: courtyards, palaces, a street of tiny houses and a cathedral in the middle. Give it at least two hours.', free: 'Courtyards free, buildings with a ticket', link: 'https://www.hrad.cz/en' },
      { name: 'Charles Bridge', text: 'Begun in 1357 and lined with statues. At sunrise it’s nearly empty. At noon it isn’t.', free: 'Free, towers with a ticket', link: 'https://prague.eu/en/', by: 'Prague tourist office' },
      { name: 'Old Town Hall with the Astronomical Clock', text: 'Little figures come out every hour during the day. The view from the tower is better than the show.', link: 'https://prague.eu/en/', by: 'Prague tourist office' },
      { name: 'Klementinum', text: 'A library that looks like a painting. You visit with a guide.', link: 'https://www.klementinum.com/en/' },
      { name: 'Jewish Museum', text: 'Synagogues, an old cemetery, and the names of people who were murdered. Give it a quiet morning.', link: 'https://www.jewishmuseum.cz/en/' },
      { name: 'Petřín Lookout Tower', text: 'Like a small Eiffel Tower on a green hill. The funicular up to it has been running again since September 2026.', link: 'https://prague.eu/en/objevujte/petrin-funicular/', by: 'Prague tourist office' },
      { name: 'Wallenstein Garden', text: 'Neat hedges, statues and a wall that looks like a cave. Open from April to October.', free: 'Free', link: 'https://prague.eu/en/objevujte/wallenstein-garden-valdstejnska-zahrada/', by: 'Prague tourist office' },
      { name: 'Vyšehrad', text: 'An old fort above the river. Long views and far fewer people.', free: 'Grounds free', link: 'https://www.praha-vysehrad.cz/en/' },
    ],
    ticketsTitle: 'Tickets and passes',
    tickets: t => ps('You can walk through the castle courtyards without a ticket. You need one for the cathedral, the old palace and Golden Lane.', 'There are two big passes. The Prague Visitor Pass comes from the city and includes public transport. The CoolPass has a longer list of places, usually without transport. What’s included can change, so check both lists against your own plan.') + `<p>${t.a('save-money/#pass', 'Is a pass worth it?')}</p>`,
    family: t => ps('Go to Petřín. There’s a tower, a mirror maze and plenty of grass, and the ride up is half the fun. So is a seat at the front of a tram.', `Children under 15 travel free on public transport. From 10 they need something that shows their age, with a photo. A passport is fine (${t.out('https://pid.cz/en/discounts/', 'see the rules')}).`, `The cobbles are hard work with a pushchair. Bring the sturdy one. ${t.a('family-city-trips/', 'More ideas for families')}`),
    around: () => ps('One ticket works on trams, buses and the metro. Stamp or activate it before you ride. For a stop or two the tram is usually quicker than going all the way down to the metro.'),
  },
};
