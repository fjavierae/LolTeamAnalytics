// Datos del modo clásico del LoLdle, por clave de campeón: [género, especie(s), región, año de salida, recurso, alcance, posiciones].
// Región, año, recurso, alcance y posiciones salen de Meraki Analytics (cdn.merakianalytics.com, parche 16.23); Locke y Zaahen, que no
// están allí, y la especie de todos son una clasificación escrita a mano que se puede corregir. El género se contrastó con el lore.
// Género: M masculino, F femenino, O otro. Alcance: C cuerpo a cuerpo, D a distancia. Posiciones: T top, J jungla, M mid, B ADC, U support.
export const LOLDLE = {
  1: ['F', 'Humano', 'Runaterra', 2009, 'Maná', 'D', 'M'], // Annie
  2: ['M', 'Humano', 'Freljord', 2010, 'Maná', 'C', 'T'], // Olaf
  3: ['M', 'Constructo', 'Demacia', 2010, 'Maná', 'C', 'MU'], // Galio
  4: ['M', 'Humano', 'Aguas Estancadas', 2009, 'Maná', 'D', 'TMB'], // TwistedFate
  5: ['M', 'Humano', 'Demacia', 2010, 'Maná', 'C', 'J'], // XinZhao
  6: ['M', 'Humano+Cíborg', 'Zaun', 2010, 'Maná', 'D', 'T'], // Urgot
  7: ['F', 'Humano', 'Noxus', 2010, 'Maná', 'D', 'M'], // Leblanc
  8: ['M', 'Humano', 'Noxus', 2010, 'Especial', 'D', 'TM'], // Vladimir
  9: ['O', 'Demonio', 'Runaterra', 2009, 'Maná', 'D', 'J'], // Fiddlesticks
  10: ['F', 'Humano+Celestial', 'Demacia', 2009, 'Maná', 'CD', 'T'], // Kayle
  11: ['M', 'Humano', 'Jonia', 2009, 'Maná', 'C', 'J'], // MasterYi
  12: ['M', 'Minotauro', 'Runaterra', 2009, 'Maná', 'C', 'U'], // Alistar
  13: ['M', 'Humano', 'Runaterra', 2009, 'Maná', 'D', 'M'], // Ryze
  14: ['M', 'No muerto', 'Noxus', 2009, 'Maná', 'C', 'T'], // Sion
  15: ['F', 'Humano', 'Shurima', 2009, 'Maná', 'D', 'B'], // Sivir
  16: ['F', 'Celestial', 'Targon', 2009, 'Maná', 'D', 'U'], // Soraka
  17: ['M', 'Yordle', 'Ciudad de Bandle', 2009, 'Maná', 'D', 'TJU'], // Teemo
  18: ['F', 'Yordle', 'Ciudad de Bandle', 2009, 'Maná', 'D', 'MB'], // Tristana
  19: ['M', 'Humano+Mutante', 'Zaun', 2009, 'Maná', 'C', 'TJ'], // Warwick
  20: ['M', 'Humano+Yeti', 'Freljord', 2009, 'Maná', 'C', 'J'], // Nunu
  21: ['F', 'Humano', 'Aguas Estancadas', 2010, 'Maná', 'D', 'B'], // MissFortune
  22: ['F', 'Humano+Hijo del hielo', 'Freljord', 2009, 'Maná', 'D', 'BU'], // Ashe
  23: ['M', 'Humano', 'Freljord', 2009, 'Furia', 'C', 'T'], // Tryndamere
  24: ['M', 'Desconocida', 'Runaterra', 2009, 'Maná', 'C', 'TJ'], // Jax
  25: ['F', 'Humano+Celestial', 'Demacia', 2009, 'Maná', 'D', 'U'], // Morgana
  26: ['M', 'Humano', 'Runaterra', 2009, 'Maná', 'D', 'U'], // Zilean
  27: ['M', 'Humano', 'Zaun', 2009, 'Maná', 'C', 'T'], // Singed
  28: ['F', 'Demonio', 'Runaterra', 2009, 'Maná', 'C', 'J'], // Evelynn
  29: ['M', 'Mutante', 'Zaun', 2009, 'Maná', 'D', 'BU'], // Twitch
  30: ['M', 'No muerto', 'Islas de la Sombra', 2009, 'Maná', 'D', 'J'], // Karthus
  31: ['M', 'Del Vacío', 'El Vacío', 2009, 'Maná', 'C', 'T'], // Chogath
  32: ['M', 'Yordle+No muerto', 'Shurima', 2009, 'Maná', 'C', 'JU'], // Amumu
  33: ['M', 'Bestia', 'Shurima', 2009, 'Maná', 'C', 'J'], // Rammus
  34: ['F', 'Semidiós', 'Freljord', 2009, 'Maná', 'D', 'M'], // Anivia
  35: ['M', 'Espíritu', 'Runaterra', 2009, 'Maná', 'C', 'JU'], // Shaco
  36: ['M', 'Humano+Mutante', 'Zaun', 2009, 'Vida', 'C', 'T'], // DrMundo
  37: ['F', 'Humano', 'Demacia', 2010, 'Maná', 'D', 'U'], // Sona
  38: ['M', 'Humano+Del Vacío', 'El Vacío', 2009, 'Maná', 'C', 'M'], // Kassadin
  39: ['F', 'Humano', 'Jonia', 2010, 'Maná', 'C', 'TM'], // Irelia
  40: ['F', 'Espíritu', 'Zaun', 2009, 'Maná', 'D', 'U'], // Janna
  41: ['M', 'Humano', 'Aguas Estancadas', 2009, 'Maná', 'C', 'T'], // Gangplank
  42: ['M', 'Yordle', 'Ciudad de Bandle', 2009, 'Maná', 'D', 'M'], // Corki
  43: ['F', 'Humano', 'Jonia', 2011, 'Maná', 'D', 'TMU'], // Karma
  44: ['M', 'Humano+Aspecto', 'Targon', 2009, 'Maná', 'C', 'MU'], // Taric
  45: ['M', 'Yordle', 'Ciudad de Bandle', 2009, 'Maná', 'D', 'MU'], // Veigar
  48: ['M', 'Trol', 'Freljord', 2010, 'Maná', 'C', 'TJ'], // Trundle
  50: ['M', 'Humano+Demonio', 'Noxus', 2010, 'Maná', 'D', 'MBU'], // Swain
  51: ['F', 'Humano', 'Piltover', 2011, 'Maná', 'D', 'B'], // Caitlyn
  53: ['M', 'Constructo', 'Zaun', 2009, 'Maná', 'C', 'U'], // Blitzcrank
  54: ['M', 'Constructo', 'Ixtal', 2009, 'Maná', 'C', 'TMU'], // Malphite
  55: ['F', 'Humano', 'Noxus', 2009, 'Sin recurso', 'C', 'M'], // Katarina
  56: ['O', 'Demonio', 'Runaterra', 2011, 'Maná', 'C', 'J'], // Nocturne
  57: ['M', 'Espíritu', 'Islas de la Sombra', 2011, 'Maná', 'C', 'JU'], // Maokai
  58: ['M', 'Ascendido', 'Shurima', 2011, 'Furia', 'C', 'T'], // Renekton
  59: ['M', 'Humano', 'Demacia', 2011, 'Maná', 'C', 'J'], // JarvanIV
  60: ['F', 'Humano', 'Islas de la Sombra', 2012, 'Maná', 'CD', 'J'], // Elise
  61: ['F', 'Constructo', 'Piltover', 2011, 'Maná', 'D', 'M'], // Orianna
  62: ['M', 'Vastaya', 'Jonia', 2011, 'Maná', 'C', 'TJ'], // MonkeyKing
  63: ['M', 'Humano', 'Runaterra', 2011, 'Maná', 'D', 'JMU'], // Brand
  64: ['M', 'Humano', 'Jonia', 2011, 'Energía', 'C', 'J'], // LeeSin
  67: ['F', 'Humano', 'Demacia', 2011, 'Maná', 'D', 'TB'], // Vayne
  68: ['M', 'Yordle', 'Ciudad de Bandle', 2011, 'Especial', 'C', 'TM'], // Rumble
  69: ['F', 'Humano+Mutante', 'Noxus', 2010, 'Maná', 'D', 'M'], // Cassiopeia
  72: ['M', 'Brackern', 'Ixtal', 2011, 'Maná', 'C', 'TJ'], // Skarner
  74: ['M', 'Yordle', 'Piltover', 2009, 'Maná', 'D', 'TMU'], // Heimerdinger
  75: ['M', 'Ascendido', 'Shurima', 2009, 'Maná', 'C', 'T'], // Nasus
  76: ['F', 'Humano', 'Ixtal', 2009, 'Maná', 'CD', 'J'], // Nidalee
  77: ['M', 'Humano', 'Freljord', 2009, 'Maná', 'C', 'TJ'], // Udyr
  78: ['F', 'Yordle', 'Demacia', 2010, 'Maná', 'C', 'TJ'], // Poppy
  79: ['M', 'Humano', 'Freljord', 2010, 'Maná', 'C', 'TJM'], // Gragas
  80: ['M', 'Humano+Aspecto', 'Targon', 2010, 'Maná', 'C', 'TJMU'], // Pantheon
  81: ['M', 'Humano', 'Piltover', 2010, 'Maná', 'D', 'B'], // Ezreal
  82: ['M', 'No muerto', 'Noxus', 2010, 'Especial', 'C', 'T'], // Mordekaiser
  83: ['M', 'Humano', 'Islas de la Sombra', 2011, 'Maná', 'C', 'T'], // Yorick
  84: ['F', 'Humano', 'Jonia', 2010, 'Energía', 'C', 'TM'], // Akali
  85: ['M', 'Yordle', 'Jonia', 2010, 'Energía', 'D', 'T'], // Kennen
  86: ['M', 'Humano', 'Demacia', 2010, 'Sin recurso', 'C', 'T'], // Garen
  89: ['F', 'Humano+Aspecto', 'Targon', 2011, 'Maná', 'C', 'U'], // Leona
  90: ['M', 'Humano+Del Vacío', 'El Vacío', 2010, 'Maná', 'D', 'M'], // Malzahar
  91: ['M', 'Humano', 'Noxus', 2011, 'Maná', 'C', 'J'], // Talon
  92: ['F', 'Humano', 'Noxus', 2011, 'Sin recurso', 'C', 'T'], // Riven
  96: ['M', 'Del Vacío', 'El Vacío', 2010, 'Maná', 'D', 'B'], // KogMaw
  98: ['M', 'Humano', 'Jonia', 2010, 'Energía', 'C', 'TU'], // Shen
  99: ['F', 'Humano', 'Demacia', 2010, 'Maná', 'D', 'MU'], // Lux
  101: ['M', 'Ascendido', 'Shurima', 2011, 'Maná', 'D', 'MU'], // Xerath
  102: ['F', 'Humano+Dragón', 'Demacia', 2011, 'Furia', 'C', 'J'], // Shyvana
  103: ['F', 'Vastaya', 'Jonia', 2011, 'Maná', 'D', 'M'], // Ahri
  104: ['M', 'Humano', 'Aguas Estancadas', 2011, 'Maná', 'D', 'J'], // Graves
  105: ['M', 'Yordle', 'Runaterra', 2011, 'Maná', 'C', 'M'], // Fizz
  106: ['M', 'Semidiós', 'Freljord', 2011, 'Maná', 'C', 'TJ'], // Volibear
  107: ['M', 'Vastaya', 'Ixtal', 2012, 'Furia', 'C', 'TJ'], // Rengar
  110: ['M', 'Humano+Darkin', 'Jonia', 2012, 'Maná', 'D', 'B'], // Varus
  111: ['M', 'No muerto', 'Aguas Estancadas', 2012, 'Maná', 'C', 'U'], // Nautilus
  112: ['M', 'Humano+Cíborg', 'Zaun', 2011, 'Maná', 'D', 'M'], // Viktor
  113: ['F', 'Humano+Hijo del hielo', 'Freljord', 2012, 'Maná', 'C', 'J'], // Sejuani
  114: ['F', 'Humano', 'Demacia', 2012, 'Maná', 'C', 'T'], // Fiora
  115: ['M', 'Yordle', 'Zaun', 2012, 'Maná', 'D', 'MB'], // Ziggs
  117: ['F', 'Yordle', 'Ciudad de Bandle', 2012, 'Maná', 'D', 'U'], // Lulu
  119: ['M', 'Humano', 'Noxus', 2012, 'Maná', 'D', 'B'], // Draven
  120: ['M', 'No muerto', 'Islas de la Sombra', 2012, 'Maná', 'C', 'J'], // Hecarim
  121: ['M', 'Del Vacío', 'El Vacío', 2012, 'Maná', 'C', 'J'], // Khazix
  122: ['M', 'Humano', 'Noxus', 2012, 'Maná', 'C', 'T'], // Darius
  126: ['M', 'Humano', 'Piltover', 2012, 'Maná', 'CD', 'TM'], // Jayce
  127: ['F', 'Humano+Hijo del hielo', 'Freljord', 2013, 'Maná', 'D', 'M'], // Lissandra
  131: ['F', 'Humano+Aspecto', 'Targon', 2012, 'Maná', 'C', 'JM'], // Diana
  133: ['F', 'Humano', 'Demacia', 2013, 'Maná', 'D', 'T'], // Quinn
  134: ['F', 'Humano', 'Jonia', 2012, 'Maná', 'D', 'M'], // Syndra
  136: ['M', 'Celestial+Dragón', 'Runaterra', 2016, 'Maná', 'D', 'M'], // AurelionSol
  141: ['M', 'Humano+Darkin', 'Jonia', 2017, 'Maná', 'C', 'J'], // Kayn
  142: ['F', 'Humano+Aspecto', 'Targon', 2017, 'Maná', 'D', 'M'], // Zoe
  143: ['F', 'Planta', 'Ixtal', 2012, 'Maná', 'D', 'U'], // Zyra
  145: ['F', 'Humano+Del Vacío', 'El Vacío', 2018, 'Maná', 'D', 'B'], // Kaisa
  147: ['F', 'Humano', 'Piltover', 2020, 'Maná', 'D', 'BU'], // Seraphine
  150: ['M', 'Yordle', 'Freljord', 2014, 'Furia', 'CD', 'T'], // Gnar
  154: ['M', 'Mutante', 'Zaun', 2013, 'Vida', 'C', 'TJU'], // Zac
  157: ['M', 'Humano', 'Jonia', 2013, 'Especial', 'C', 'TMB'], // Yasuo
  161: ['M', 'Del Vacío', 'El Vacío', 2014, 'Maná', 'D', 'MU'], // Velkoz
  163: ['F', 'Humano', 'Shurima', 2016, 'Maná', 'D', 'JM'], // Taliyah
  164: ['F', 'Humano+Cíborg', 'Piltover', 2016, 'Maná', 'C', 'TU'], // Camille
  166: ['M', 'Humano', 'Shurima', 2021, 'Maná', 'D', 'M'], // Akshan
  200: ['F', 'Del Vacío', 'El Vacío', 2022, 'Sin recurso', 'C', 'J'], // Belveth
  201: ['M', 'Humano', 'Freljord', 2014, 'Maná', 'C', 'U'], // Braum
  202: ['M', 'Humano', 'Jonia', 2016, 'Maná', 'D', 'B'], // Jhin
  203: ['O', 'Espíritu', 'Runaterra', 2015, 'Maná', 'D', 'J'], // Kindred
  221: ['F', 'Humano', 'Zaun', 2022, 'Maná', 'D', 'B'], // Zeri
  222: ['F', 'Humano', 'Zaun', 2013, 'Maná', 'D', 'B'], // Jinx
  223: ['M', 'Demonio', 'Runaterra', 2015, 'Maná', 'C', 'TU'], // TahmKench
  233: ['F', 'Criatura', 'Noxus', 2023, 'Especial', 'C', 'J'], // Briar
  234: ['M', 'No muerto', 'Islas de la Sombra', 2021, 'Sin recurso', 'C', 'J'], // Viego
  235: ['F', 'Humano+No muerto', 'Runaterra', 2019, 'Maná', 'D', 'BU'], // Senna
  236: ['M', 'Humano', 'Runaterra', 2013, 'Maná', 'D', 'B'], // Lucian
  238: ['M', 'Humano', 'Jonia', 2012, 'Energía', 'C', 'JM'], // Zed
  240: ['M', 'Yordle', 'Noxus', 2016, 'Especial', 'C', 'T'], // Kled
  245: ['M', 'Humano', 'Zaun', 2015, 'Maná', 'C', 'JM'], // Ekko
  246: ['F', 'Humano', 'Ixtal', 2019, 'Maná', 'C', 'M'], // Qiyana
  254: ['F', 'Humano', 'Piltover', 2012, 'Maná', 'C', 'J'], // Vi
  266: ['M', 'Darkin', 'Runaterra', 2013, 'Especial', 'C', 'T'], // Aatrox
  267: ['F', 'Vastaya', 'Runaterra', 2012, 'Maná', 'D', 'U'], // Nami
  268: ['M', 'Ascendido', 'Shurima', 2014, 'Maná', 'D', 'M'], // Azir
  350: ['F', 'Bestia', 'Ciudad de Bandle', 2019, 'Maná', 'D', 'U'], // Yuumi
  360: ['F', 'Humano', 'Noxus', 2020, 'Maná', 'D', 'B'], // Samira
  412: ['M', 'No muerto', 'Islas de la Sombra', 2013, 'Maná', 'D', 'U'], // Thresh
  420: ['F', 'Humano', 'Aguas Estancadas', 2015, 'Maná', 'C', 'T'], // Illaoi
  421: ['F', 'Del Vacío', 'El Vacío', 2014, 'Furia', 'C', 'J'], // RekSai
  427: ['M', 'Humano+Espíritu', 'Jonia', 2016, 'Maná', 'D', 'J'], // Ivern
  429: ['F', 'No muerto', 'Islas de la Sombra', 2014, 'Maná', 'D', 'B'], // Kalista
  432: ['M', 'Celestial', 'Runaterra', 2015, 'Maná', 'D', 'U'], // Bard
  497: ['M', 'Vastaya', 'Jonia', 2017, 'Maná', 'C', 'U'], // Rakan
  498: ['F', 'Vastaya', 'Jonia', 2017, 'Maná', 'D', 'B'], // Xayah
  516: ['M', 'Semidiós', 'Freljord', 2017, 'Maná', 'C', 'T'], // Ornn
  517: ['M', 'Humano', 'Demacia', 2019, 'Maná', 'C', 'TM'], // Sylas
  518: ['F', 'Vastaya', 'Ixtal', 2018, 'Maná', 'D', 'MU'], // Neeko
  523: ['M', 'Humano', 'Targon', 2019, 'Maná', 'D', 'B'], // Aphelios
  526: ['F', 'Humano', 'Noxus', 2020, 'Maná', 'C', 'U'], // Rell
  555: ['M', 'No muerto', 'Aguas Estancadas', 2018, 'Maná', 'C', 'U'], // Pyke
  711: ['F', 'Yordle', 'Islas de la Sombra', 2021, 'Maná', 'D', 'M'], // Vex
  777: ['M', 'Humano', 'Jonia', 2020, 'Especial', 'C', 'TM'], // Yone
  799: ['F', 'Humano', 'Noxus', 2024, 'Energía', 'C', 'T'], // Ambessa
  800: ['F', 'Humano', 'Noxus', 2025, 'Maná', 'D', 'MU'], // Mel
  804: ['F', 'Humano', 'Jonia', 2025, 'Maná', 'D', 'B'], // Yunara
  805: ['M', 'Humano', 'Demacia', 2026, 'Maná', 'C', 'J'], // Locke
  875: ['M', 'Humano+Vastaya', 'Jonia', 2020, 'Especial', 'C', 'T'], // Sett
  876: ['F', 'Espíritu', 'Jonia', 2020, 'Maná', 'C', 'J'], // Lillia
  887: ['F', 'Constructo', 'Islas de la Sombra', 2021, 'Maná', 'C', 'TJ'], // Gwen
  888: ['F', 'Humano', 'Zaun', 2022, 'Maná', 'D', 'U'], // Renata
  893: ['F', 'Vastaya', 'Freljord', 2024, 'Maná', 'D', 'TM'], // Aurora
  895: ['F', 'Humano', 'Aguas Estancadas', 2022, 'Maná', 'C', 'B'], // Nilah
  897: ['M', 'Humano', 'Shurima', 2022, 'Maná', 'C', 'T'], // KSante
  901: ['M', 'Dragón', 'Runaterra', 2024, 'Maná', 'D', 'TMB'], // Smolder
  902: ['M', 'Humano', 'Ixtal', 2023, 'Maná', 'D', 'U'], // Milio
  904: ['M', 'Darkin', 'Shurima', 2025, 'Maná', 'C', 'TJ'], // Zaahen
  910: ['M', 'Humano', 'Jonia', 2023, 'Maná', 'D', 'MU'], // Hwei
  950: ['F', 'Darkin', 'Shurima', 2023, 'Maná', 'C', 'M'], // Naafiri
};
