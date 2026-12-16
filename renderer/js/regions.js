// Regiones de Runaterra, con su arte y sus campeones, según el universo oficial de Riot (universe.leagueoflegends.com).
// Los campeones sin región no salen en ninguna lista.
export const REGIONS = {
  'demacia': { name: "Demacia", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/5b80fe8ddd3d935c3f258f3e145b8aed4b7460bf-1920x887.jpg',
    champs: 'Fiora Galio Garen JarvanIV Kayle Locke Lux Morgana Poppy Quinn Shyvana Sona Sylas Vayne XinZhao' },
  'noxus': { name: "Noxus", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/6310fe5db818f80b84ee784a746cc28ee1273e6b-1920x1080.jpg',
    champs: 'Ambessa Briar Cassiopeia Darius Draven Katarina Kled Leblanc Mel Mordekaiser Rell Riven Samira Sion Swain Talon Vladimir' },
  'ionia': { name: "Jonia", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/1691574092da433ea3a4c896c96f8c87d5f7e45a-1920x888.jpg',
    champs: 'Ahri Akali Hwei Irelia Ivern Jhin Karma Kayn Kennen LeeSin Lillia MasterYi MonkeyKing Rakan Sett Shen Syndra Varus Xayah Yasuo Yone Yunara Zed' },
  'freljord': { name: "Freljord", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/ee60551d26850cfbff088f571bc5e1688b1a143b-2034x1080.jpg',
    champs: 'Anivia Ashe Aurora Braum Gnar Gragas Lissandra Nunu Olaf Ornn Sejuani Trundle Tryndamere Udyr Volibear' },
  'piltover': { name: "Piltover", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/6c77423961def6e3a82d9a36545782f1a06386e0-4681x2114.jpg',
    champs: 'Caitlyn Camille Ezreal Heimerdinger Jayce Orianna Seraphine Vi' },
  'zaun': { name: "Zaun", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/56d6fa8581379d60cc17951edbe3d686e52bf51b-1730x1080.jpg',
    champs: 'Blitzcrank DrMundo Ekko Janna Jinx Renata Singed Twitch Urgot Viktor Warwick Zac Zeri Ziggs' },
  'bilgewater': { name: "Aguas Estancadas", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/9700d7bf76ec15c8c526f7fea2a960e3846e44a6-2825x1080.jpg',
    champs: 'Gangplank Graves Illaoi MissFortune Nautilus Nilah Pyke TwistedFate' },
  'shurima': { name: "Shurima", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/3f24f923ba9871dd870c0d3565075ff8140f44b8-1920x1080.jpg',
    champs: 'Akshan Amumu Azir KSante Naafiri Nasus Rammus Renekton Sivir Taliyah Xerath' },
  'mount-targon': { name: "Targon", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/8ad3cfba4b5d7cb812562108a6e90d07e0865b3f-1920x1041.jpg',
    champs: 'Aphelios Diana Leona Pantheon Soraka Taric Zoe' },
  'shadow-isles': { name: "Islas de la Sombra", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/94e4bf2e1b30ba553b4fc0f93e94983837082210-2503x1080.jpg',
    champs: 'Elise Gwen Hecarim Kalista Karthus Maokai Thresh Vex Viego Yorick' },
  'void': { name: "El Vacío", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/7107e5dbca7887931748e7ae0924e6eda17ef6f4-1920x1064.jpg',
    champs: 'Belveth Chogath Kaisa Kassadin Khazix KogMaw Malzahar RekSai Velkoz' },
  'bandle-city': { name: "Ciudad de Bandle", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/109f1c35b08e87598eaa1e0755a992e17d9425c2-1920x1080.jpg',
    champs: 'Corki Lulu Rumble Teemo Tristana Veigar Yuumi' },
  'ixtal': { name: "Ixtal", art: 'https://cmsassets.rgpub.io/sanity/images/dsfx7636/universe/1a75d072fa01ec3d0cda3f87fc1bf18dce736424-5000x2811.jpg',
    champs: 'Malphite Milio Neeko Nidalee Qiyana Rengar Skarner Zyra' },
};
const OF = new Map(Object.entries(REGIONS).flatMap(([id, r]) => r.champs.split(' ').map((c) => [c, id])));

// la región en la que más partidas suma: recibe [{ id: idDataDragon, g: partidas }]
export function homeRegion(list) {
  const n = new Map();
  for (const c of list) { const r = OF.get(c.id); if (r) n.set(r, (n.get(r) || 0) + c.g); }
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top ? { id: top[0], g: top[1], ...REGIONS[top[0]] } : null;
}
