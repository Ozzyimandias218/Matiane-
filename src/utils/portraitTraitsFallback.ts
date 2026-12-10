import type {
  Monarch,
  MonarchBeardStyle,
  MonarchHeadgear,
  MonarchPortraitTraits,
} from '../types/game';

const FEMALE_MONARCH_IDS = new Set(['queen_tamar', 'rusudan']);

export function deriveBaselineTraits(monarch: Monarch): MonarchPortraitTraits {
  const isFemale = FEMALE_MONARCH_IDS.has(monarch.id);

  let headgear: MonarchHeadgear = 'byzantine_crown';
  let beard: MonarchBeardStyle = isFemale ? 'none' : 'full';
  let robePrimary = '#8c1d32';
  let robeAccent = '#f0be52';

  if (monarch.id === 'vakhtang_i') {
    headgear = 'wolf_helmet';
    beard = 'full';
    robePrimary = '#6e1628';
    robeAccent = '#d4922a';
  } else if (isFemale) {
    headgear = 'royal_veil';
    beard = 'none';
    robePrimary = '#8c1d32';
    robeAccent = '#f0be52';
  } else if (monarch.startYear < 300) {
    headgear = 'diadem';
    beard = monarch.startYear < -100 ? 'short' : 'full';
    robePrimary = '#6e1628';
    robeAccent = '#f0be52';
  } else if (monarch.startYear < 1000) {
    headgear = 'fresco_halo';
    beard = 'full';
    robePrimary = '#304c7a';
    robeAccent = '#f0be52';
  } else if (monarch.startYear >= 1650) {
    headgear = 'chokha_crown';
    beard = monarch.id === 'vakhtang_vi' || monarch.id === 'erekle_ii' ? 'mustache' : 'short';
    robePrimary = '#261e40';
    robeAccent = '#c42b48';
  }

  return {
    headgear,
    beard,
    isFemale,
    robePrimary,
    robeAccent,
  };
}
