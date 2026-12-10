import { LocalizedText, LandmarkType } from '../types/game';

export type GeorgiaRegionId =
  | 'abkhazia'
  | 'samegrelo_svaneti'
  | 'racha_lechkhumi'
  | 'imereti'
  | 'guria_adjara'
  | 'samtskhe_javakheti'
  | 'tskhinvali_region'
  | 'shida_kartli'
  | 'mtskheta_mtianeti'
  | 'tbilisi'
  | 'kvemo_kartli'
  | 'kakheti'
  | 'tao_klarjeti';

export interface GeorgiaRegionLabel {
  id: GeorgiaRegionId;
  x: number;
  y: number;
  label: LocalizedText;
  isOutsideModernBorder?: boolean;
}

export interface GeorgiaLandmarkPin {
  wikiEnTitle: string;
  name: LocalizedText;
  regionId: GeorgiaRegionId;
  x: number;
  y: number;
  type: LandmarkType;
  isHistoricSouthern?: boolean;
}

/**
 * Pixel-art map geometry (viewBox="0 0 600 350") representing Georgia's internationally
 * recognized borders — explicitly including Abkhazia in the northwest and
 * Tskhinvali Region in central-northern Georgia — plus historic Tao-Klarjeti below
 * the southwest border for Artanuji, Bana, and Oshki.
 */
export const GEORGIA_MAIN_OUTLINE_POINTS =
  '62,64 88,52 126,56 164,74 200,82 246,84 294,94 342,92 384,96 426,112 466,126 516,144 548,176 558,208 538,224 510,236 472,226 440,224 410,238 358,242 308,238 264,244 218,246 184,234 150,232 134,218 148,186 154,158 142,130 116,104 82,88';

export const ABKHAZIA_INTERNAL_BORDER_POINTS =
  '164,74 168,94 158,116 144,128 142,130';

export const TSKHINVALI_REGION_POLYGON_POINTS =
  '294,94 334,94 342,118 334,140 302,142 288,122';

export const TAO_KLARJETI_BORDER_POINTS =
  '134,232 218,246 218,322 106,322 106,256';

export const GEORGIA_REGIONS: GeorgiaRegionLabel[] = [
  {
    id: 'abkhazia',
    x: 112,
    y: 86,
    label: { ka: 'აფხაზეთი', en: 'Abkhazia' },
  },
  {
    id: 'samegrelo_svaneti',
    x: 196,
    y: 120,
    label: { ka: 'სვანეთი / სამეგრელო', en: 'Svaneti & Samegrelo' },
  },
  {
    id: 'racha_lechkhumi',
    x: 256,
    y: 112,
    label: { ka: 'რაჭა', en: 'Racha' },
  },
  {
    id: 'imereti',
    x: 242,
    y: 176,
    label: { ka: 'იმერეთი', en: 'Imereti' },
  },
  {
    id: 'guria_adjara',
    x: 170,
    y: 204,
    label: { ka: 'გურია · აჭარა', en: 'Guria & Adjara' },
  },
  {
    id: 'tskhinvali_region',
    x: 316,
    y: 114,
    label: { ka: 'ცხინვალის რეგიონი', en: 'Tskhinvali Region' },
  },
  {
    id: 'shida_kartli',
    x: 294,
    y: 184,
    label: { ka: 'შიდა ქართლი', en: 'Shida Kartli' },
  },
  {
    id: 'mtskheta_mtianeti',
    x: 416,
    y: 132,
    label: { ka: 'მცხეთა-მთიანეთი', en: 'Mtskheta-Mtianeti' },
  },
  {
    id: 'samtskhe_javakheti',
    x: 256,
    y: 212,
    label: { ka: 'სამცხე-ჯავახეთი', en: 'Samtskhe-Javakheti' },
  },
  {
    id: 'tbilisi',
    x: 404,
    y: 204,
    label: { ka: 'თბილისი', en: 'Tbilisi' },
  },
  {
    id: 'kvemo_kartli',
    x: 360,
    y: 224,
    label: { ka: 'ქვემო ქართლი', en: 'Kvemo Kartli' },
  },
  {
    id: 'kakheti',
    x: 478,
    y: 204,
    label: { ka: 'კახეთი', en: 'Kakheti' },
  },
  {
    id: 'tao_klarjeti',
    x: 162,
    y: 306,
    label: { ka: 'ისტორიული ტაო-კლარჯეთი', en: 'Historic Tao-Klarjeti' },
    isOutsideModernBorder: true,
  },
];

export const GEORGIA_LANDMARK_PINS: GeorgiaLandmarkPin[] = [
  {
    wikiEnTitle: 'Armazi',
    name: { ka: 'არმაზციხე', en: 'Armazi Citadel' },
    regionId: 'mtskheta_mtianeti',
    x: 360,
    y: 174,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Darial_Gorge',
    name: { ka: 'დარიალის სიმაგრე', en: 'Darial Pass Fortifications' },
    regionId: 'mtskheta_mtianeti',
    x: 368,
    y: 96,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Nekresi',
    name: { ka: 'ნეკრესის ციხე-ქალაქი', en: 'Nekresi Fortress' },
    regionId: 'kakheti',
    x: 492,
    y: 158,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Svetitskhoveli_Cathedral',
    name: { ka: 'სვეტიცხოველი', en: 'Svetitskhoveli Cathedral' },
    regionId: 'mtskheta_mtianeti',
    x: 366,
    y: 166,
    type: 'cruciform_cathedral',
  },
  {
    wikiEnTitle: 'Narikala',
    name: { ka: 'თბილისი და ნარიყალა', en: 'Tbilisi & Narikala' },
    regionId: 'tbilisi',
    x: 382,
    y: 184,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Anchiskhati_Basilica',
    name: { ka: 'ანჩისხატის ბაზილიკა', en: 'Anchiskhati Basilica' },
    regionId: 'tbilisi',
    x: 390,
    y: 182,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Jvari_Monastery',
    name: { ka: 'ჯვრის მონასტერი', en: 'Jvari Monastery' },
    regionId: 'mtskheta_mtianeti',
    x: 372,
    y: 162,
    type: 'cruciform_cathedral',
  },
  {
    wikiEnTitle: 'Bagrati_Cathedral',
    name: { ka: 'ბაგრატის ტაძარი', en: 'Bagrati Cathedral' },
    regionId: 'imereti',
    x: 224,
    y: 150,
    type: 'cruciform_cathedral',
  },
  {
    wikiEnTitle: 'Samtavisi_Cathedral',
    name: { ka: 'სამთავისის ტაძარი', en: 'Samtavisi Cathedral' },
    regionId: 'shida_kartli',
    x: 332,
    y: 156,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Alaverdi_Monastery',
    name: { ka: 'ალავერდის ტაძარი', en: 'Alaverdi Cathedral' },
    regionId: 'kakheti',
    x: 468,
    y: 160,
    type: 'cruciform_cathedral',
  },
  {
    wikiEnTitle: 'Gelati_Monastery',
    name: { ka: 'გელათის მონასტერი', en: 'Gelati Monastery' },
    regionId: 'imereti',
    x: 234,
    y: 144,
    type: 'cruciform_cathedral',
  },
  {
    wikiEnTitle: 'David_Gareja_monastery_complex',
    name: { ka: 'დავითგარეჯას მონასტერი', en: 'David Gareja Monastery' },
    regionId: 'kakheti',
    x: 444,
    y: 214,
    type: 'cave_monastery',
  },
  {
    wikiEnTitle: 'Ikorta_church',
    name: { ka: 'იკორთის ტაძარი', en: 'Ikorta Church' },
    regionId: 'tskhinvali_region',
    x: 316,
    y: 132,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Vardzia',
    name: { ka: 'ვარძიის კლდის მონასტერი', en: 'Vardzia Cave Monastery' },
    regionId: 'samtskhe_javakheti',
    x: 266,
    y: 232,
    type: 'cave_monastery',
  },
  {
    wikiEnTitle: 'Betania_Monastery',
    name: { ka: 'ბეთანიის მონასტერი', en: 'Betania Monastery' },
    regionId: 'kvemo_kartli',
    x: 364,
    y: 194,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Geguti_Palace',
    name: { ka: 'გეგუთის სასახლე', en: 'Geguti Palace' },
    regionId: 'imereti',
    x: 218,
    y: 160,
    type: 'royal_palace',
  },
  {
    wikiEnTitle: 'Metekhi',
    name: { ka: 'მეტეხის ტაძარი', en: 'Metekhi Church' },
    regionId: 'tbilisi',
    x: 386,
    y: 190,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Gergeti_Trinity_Church',
    name: { ka: 'გერგეტის სამება', en: 'Gergeti Trinity Church' },
    regionId: 'mtskheta_mtianeti',
    x: 366,
    y: 108,
    type: 'mountain_tower',
  },
  {
    wikiEnTitle: 'Khertvisi_Fortress',
    name: { ka: 'ხერთვისის ციხე', en: 'Khertvisi Fortress' },
    regionId: 'samtskhe_javakheti',
    x: 256,
    y: 224,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Shatili',
    name: { ka: 'მთიანი საქართველოს კოშკები', en: 'Highland Defensive Towers (Shatili)' },
    regionId: 'mtskheta_mtianeti',
    x: 404,
    y: 108,
    type: 'mountain_tower',
  },
  {
    wikiEnTitle: 'Gremi',
    name: { ka: 'გრემის ციხე-ქალაქი', en: 'Gremi Citadel' },
    regionId: 'kakheti',
    x: 484,
    y: 164,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Gori_Fortress',
    name: { ka: 'გორის ციხე', en: 'Gori Fortress' },
    regionId: 'shida_kartli',
    x: 314,
    y: 166,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Ananuri',
    name: { ka: 'ანანურის ციხე-სიმაგრე', en: 'Ananuri Fortress' },
    regionId: 'mtskheta_mtianeti',
    x: 374,
    y: 142,
    type: 'hilltop_fortress',
  },
  {
    wikiEnTitle: 'Tbilisi',
    name: { ka: 'თბილისის სამეფო უბანი და სტამბა', en: 'Royal Tbilisi & First Printing House' },
    regionId: 'tbilisi',
    x: 378,
    y: 178,
    type: 'royal_palace',
  },
  {
    wikiEnTitle: 'Batonis_Tsikhe',
    name: { ka: 'ბატონის ციხე (თელავი)', en: 'Batonis Tsikhe (Telavi)' },
    regionId: 'kakheti',
    x: 472,
    y: 174,
    type: 'royal_palace',
  },
  {
    wikiEnTitle: 'Ujarma',
    name: { ka: 'უჯარმის ციხე-ქალაქი', en: 'Ujarma Fortress-Town' },
    regionId: 'kakheti',
    x: 432,
    y: 184,
    type: 'domed_church',
  },
  {
    wikiEnTitle: 'Bodbe_Monastery',
    name: { ka: 'ნოტკორა და კახეთის ტაძრები', en: 'Kakhetian Monastic Churches' },
    regionId: 'kakheti',
    x: 504,
    y: 194,
    type: 'domed_church',
  },
  // Historic Tao-Klarjeti borderland callout pins
  {
    wikiEnTitle: 'Artanuji',
    name: { ka: 'არტანუჯის ციხე', en: 'Artanuji Fortress' },
    regionId: 'tao_klarjeti',
    x: 174,
    y: 266,
    type: 'hilltop_fortress',
    isHistoricSouthern: true,
  },
  {
    wikiEnTitle: 'Bana_cathedral',
    name: { ka: 'ბანას ტაძარი', en: 'Bana Cathedral' },
    regionId: 'tao_klarjeti',
    x: 194,
    y: 278,
    type: 'cruciform_cathedral',
    isHistoricSouthern: true,
  },
  {
    wikiEnTitle: 'Oshki',
    name: { ka: 'ოშკის ტაძარი', en: 'Oshki Monastery' },
    regionId: 'tao_klarjeti',
    x: 138,
    y: 282,
    type: 'cruciform_cathedral',
    isHistoricSouthern: true,
  },
];
