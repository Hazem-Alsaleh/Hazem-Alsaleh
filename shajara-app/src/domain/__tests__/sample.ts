import type { Person } from '../types';
import { EMPTY_FIELDS } from '../types';

const P = (o: Partial<Person> & Pick<Person, 'id' | 'name' | 'gender'>): Person => ({ ...EMPTY_FIELDS, unknown: false, parents: [], spouses: [], ...o });

/** The sample family from the prototype: four generations, a second marriage and relatives abroad. */
export const SAMPLE: Person[] = [
  P({ id: 'p1', name: 'حسن', gender: 'm', birthYear: 1921, dead: true, deathYear: 1998, city: '', country: '', parents: [], spouses: ['p2'], kunya: 'أبو محمد', approx: true, familyName: 'الحسن', birthPlace: 'حمص', note: 'الجد المؤسس. كان نجّارًا في حمص القديمة، وبنى بيت العائلة بيديه سنة ١٩٥٢.' }),
  P({ id: 'p2', name: 'فاطمة', gender: 'f', birthYear: 1926, dead: true, deathYear: 2009, city: '', country: '', parents: [], spouses: ['p1'], kunya: 'أم محمد', approx: true, familyName: 'العمر', birthPlace: 'حماة', note: 'اشتهرت بالكبّة المشوية وبحكاياتها في ليالي الشتاء.' }),
  P({ id: 'p3', name: 'محمد', gender: 'm', birthYear: 1948, dead: false, deathYear: null, city: 'حمص', country: 'sy', parents: ['p1', 'p2'], spouses: ['p4'], kunya: 'أبو خالد', birthPlace: 'حمص', note: 'معلّم رياضيات متقاعد، وهو من بدأ جمع أوراق العائلة وصورها.' }),
  P({ id: 'p4', name: 'سعاد', gender: 'f', birthYear: 1953, dead: false, deathYear: null, city: 'حمص', country: 'sy', parents: ['p21', 'p22'], spouses: ['p3'], kunya: 'أم خالد', birthPlace: 'حماة' }),
  P({ id: 'p5', name: 'أحمد', gender: 'm', birthYear: 1951, dead: true, deathYear: 2016, city: '', country: '', parents: ['p1', 'p2'], spouses: ['p6'], kunya: 'أبو سامر', birthPlace: 'حمص', note: 'صاحب صوت جميل في العتابا، وعمل في تجارة الأقمشة.' }),
  P({ id: 'p6', name: 'زينب', gender: 'f', birthYear: 1955, dead: false, deathYear: null, city: 'برلين', country: 'de', parents: [], spouses: ['p5'], familyName: 'الأحمد', birthPlace: 'حمص' }),
  P({ id: 'p7', name: 'خديجة', gender: 'f', birthYear: 1956, dead: false, deathYear: null, city: 'بيروت', country: 'lb', parents: ['p1', 'p2'], spouses: [], birthPlace: 'حمص', note: 'معلّمة لغة عربية.' }),
  P({ id: 'p8', name: 'عمر', gender: 'm', birthYear: 1960, dead: false, deathYear: null, city: 'غازي عنتاب', country: 'tr', parents: ['p1', 'p2'], spouses: ['p9'], birthPlace: 'حمص' }),
  P({ id: 'p9', name: 'ليلى', gender: 'f', birthYear: 1964, dead: false, deathYear: null, city: 'غازي عنتاب', country: 'tr', parents: [], spouses: ['p8'], familyName: 'الخطيب', birthPlace: 'حلب' }),
  P({ id: 'p10', name: 'خالد', gender: 'm', birthYear: 1976, dead: false, deathYear: null, city: 'حمص', country: 'sy', parents: ['p3', 'p4'], spouses: [], birthPlace: 'حمص' }),
  P({ id: 'p11', name: 'رنا', gender: 'f', birthYear: 1980, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p3', 'p4'], spouses: [], birthPlace: 'حمص' }),
  P({ id: 'p12', name: 'يوسف', gender: 'm', birthYear: 1984, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p3', 'p4'], spouses: ['p26'], kunya: 'أبو عمر', birthPlace: 'حمص' }),
  P({ id: 'p13', name: 'سامر', gender: 'm', birthYear: 1979, dead: false, deathYear: null, city: 'برلين', country: 'de', parents: ['p5', 'p6'], spouses: [], birthPlace: 'حمص' }),
  P({ id: 'p14', name: 'هبة', gender: 'f', birthYear: 1983, dead: false, deathYear: null, city: 'هامبورغ', country: 'de', parents: ['p5', 'p6'], spouses: [], birthPlace: 'حمص' }),
  P({ id: 'p15', name: 'طارق', gender: 'm', birthYear: 1990, dead: false, deathYear: null, city: 'إسطنبول', country: 'tr', parents: ['p8', 'p9'], spouses: [], birthPlace: 'حلب' }),
  P({ id: 'p16', name: 'نور', gender: 'f', birthYear: 1994, dead: false, deathYear: null, city: 'غازي عنتاب', country: 'tr', parents: ['p8', 'p9'], spouses: [], birthPlace: 'حلب' }),
  P({ id: 'p17', name: 'حسن', gender: 'm', birthYear: 2005, dead: false, deathYear: null, city: 'حمص', country: 'sy', parents: ['p10'], spouses: [], birthPlace: 'حمص', note: 'سُمّي على اسم جدّ أبيه.' }),
  P({ id: 'p18', name: 'ليان', gender: 'f', birthYear: 2012, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p11'], spouses: [], birthPlace: 'أوسلو' }),
  P({ id: 'p19', name: 'آدم', gender: 'm', birthYear: 2015, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p11'], spouses: [], birthPlace: 'أوسلو' }),
  P({ id: 'p20', name: 'كريم', gender: 'm', birthYear: 2026, dead: false, deathYear: null, city: 'إسطنبول', country: 'tr', parents: ['p15'], spouses: [], birthPlace: 'إسطنبول' }),
  P({ id: 'p21', name: 'عبد الرحمن', gender: 'm', birthYear: 1925, dead: true, deathYear: 1999, city: '', country: '', parents: [], spouses: ['p22', 'p30'], kunya: 'أبو ماهر', approx: true, familyName: 'العلي', birthPlace: 'حماة', note: 'تزوّج مرة ثانية بعد سنوات، فصار لأولاده أخ من أبيهم هو فراس.' }),
  P({ id: 'p22', name: 'عائشة', gender: 'f', birthYear: 1930, dead: true, deathYear: 2015, city: '', country: '', parents: [], spouses: ['p21'], familyName: 'السيد', birthPlace: 'حماة' }),
  P({ id: 'p23', name: 'ماهر', gender: 'm', birthYear: 1958, dead: false, deathYear: null, city: 'عمّان', country: 'jo', parents: ['p21', 'p22'], spouses: ['p29'], birthPlace: 'حماة' }),
  P({ id: 'p24', name: 'سلمى', gender: 'f', birthYear: 1961, dead: false, deathYear: null, city: 'حماة', country: 'sy', parents: ['p21', 'p22'], spouses: [], birthPlace: 'حماة' }),
  P({ id: 'p25', name: 'ديما', gender: 'f', birthYear: 1990, dead: false, deathYear: null, city: 'عمّان', country: 'jo', parents: ['p23', 'p29'], spouses: [], birthPlace: 'عمّان' }),
  P({ id: 'p26', name: 'لينا', gender: 'f', birthYear: 1987, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: [], spouses: ['p12'], familyName: 'الشامي', birthPlace: 'دمشق' }),
  P({ id: 'p27', name: 'سارة', gender: 'f', birthYear: 2014, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p12', 'p26'], spouses: [], birthPlace: 'أوسلو' }),
  P({ id: 'p28', name: 'عمر', gender: 'm', birthYear: 2018, dead: false, deathYear: null, city: 'أوسلو', country: 'no', parents: ['p12', 'p26'], spouses: [], birthPlace: 'أوسلو' }),
  P({ id: 'p29', name: 'رولا', gender: 'f', birthYear: 1962, dead: false, deathYear: null, city: 'عمّان', country: 'jo', parents: [], spouses: ['p23'], familyName: 'السعيد', birthPlace: 'نابلس' }),
  P({ id: 'p30', name: 'مريم', gender: 'f', birthYear: 1940, dead: true, deathYear: 2020, city: '', country: '', parents: [], spouses: ['p21'], familyName: 'الحموي', birthPlace: 'حماة' }),
  P({ id: 'p31', name: 'فراس', gender: 'm', birthYear: 1968, dead: false, deathYear: null, city: 'حماة', country: 'sy', parents: ['p21', 'p30'], spouses: [], birthPlace: 'حماة' }),
];
