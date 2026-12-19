import { Platform } from 'react-native';

/** Colours and sizes taken from the prototype: warm paper, burgundy and olive. */
export const C = {
  paper: '#F8F3EA',
  card: '#FFFDF8',
  ink: '#24211D',
  muted: '#6B6257',
  faint: '#9A8F80',
  border: '#D9CDB8',
  line: '#8C7E68',
  burgundy: '#8E2F45',
  burgundySoft: '#F3E3E5',
  olive: '#4F5E2E',
  oliveSoft: '#E8ECDD',
  gold: '#B07A1A',
  goldSoft: '#F6EBD3',
  male: '#3F5F7A',
  maleSoft: '#E3EAF0',
  female: '#8E2F45',
  femaleSoft: '#F3E3E5',
  danger: '#A12A2A',
  white: '#FFFFFF',
};

export const R = { sm: 8, md: 12, lg: 18, pill: 999 };

/** On the web the tab bar floats over the top of the page. */
export const TAB_TOP = Platform.OS === 'web' ? 72 : 0;
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
