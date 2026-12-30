export type EntityType =
  | 'CHARACTER'
  | 'SPECIES'
  | 'PEOPLE'
  | 'FACTION'
  | 'NATION'
  | 'LOCATION'
  | 'LORE'
  | 'OBJECT';

export interface Attribute {
  label: string;
  value: string | null;
}

export interface WorldEntitySummary {
  id: string;
  type: EntityType;
  name: string;
  epithet: string | null;
  updatedAt: string;
  /** a character with a portrait, so a list can show it without loading the whole entry */
  hasPortrait?: boolean;
}

export interface EntityImage {
  id: string;
  caption: string | null;
}

export interface WorldEntity extends WorldEntitySummary {
  projectId: string;
  content: string | null;
  /** the portrait, if one was added */
  imagePath: string | null;
  attributes: Attribute[];
  images: EntityImage[];
  createdAt: string;
}

export interface WorldEntityRequest {
  type: EntityType;
  name: string;
  epithet: string;
  content: string;
  attributes: Attribute[];
}

export interface TypeInfo {
  /** how one entry of this type is called, shown small next to its name */
  label: string;
  /** what the long text is called on the entry's page */
  contentTitle: string;
  /** what the short line under the name means for this type */
  subtitleLabel: string;
  subtitleExample: string;
  /** only characters get a portrait */
  hasPortrait: boolean;
  /** what the pictures of this type are called */
  imagesTitle: string;
  /** facts suggested when you edit an entry of this type */
  fields: string[];
}

export const TYPES: Record<EntityType, TypeInfo> = {
  CHARACTER: {
    label: 'lik', contentTitle: 'Životopis', hasPortrait: true, imagesTitle: 'Slike',
    subtitleLabel: 'Nadimak ili titula', subtitleExample: 'npr. ona koja je ostala kad su svi otišli',
    fields: ['vrsta', 'narod', 'rođenje', 'zanimanje', 'pripadnost'],
  },
  SPECIES: {
    label: 'vrsta', contentTitle: 'O vrsti', hasPortrait: false, imagesTitle: 'Slike',
    subtitleLabel: 'Kratak opis', subtitleExample: 'npr. noćni lovci dina',
    fields: ['životni vek', 'poreklo', 'osobine'],
  },
  PEOPLE: {
    label: 'narod', contentTitle: 'O narodu', hasPortrait: false, imagesTitle: 'Slike',
    subtitleLabel: 'Kako ih drugi zovu', subtitleExample: 'npr. deca peska',
    fields: ['jezik', 'zemlja', 'običaji'],
  },
  FACTION: {
    label: 'red', contentTitle: 'Istorija', hasPortrait: false, imagesTitle: 'Znamenja i slike',
    subtitleLabel: 'Geslo', subtitleExample: 'npr. pepeo pamti',
    fields: ['vođa', 'cilj', 'osnovan'],
  },
  NATION: {
    label: 'kraljevstvo', contentTitle: 'Istorija', hasPortrait: false, imagesTitle: 'Mape i slike',
    subtitleLabel: 'Puno ime', subtitleExample: 'npr. Slobodno kraljevstvo severa',
    fields: ['vladavina', 'prestonica', 'stanovništvo'],
  },
  LOCATION: {
    label: 'mesto', contentTitle: 'Opis', hasPortrait: false, imagesTitle: 'Mape i slike',
    subtitleLabel: 'Kratak opis', subtitleExample: 'npr. poslednji grad pre pustinje',
    fields: ['vrsta mesta', 'region', 'klima'],
  },
  LORE: {
    label: 'predanje', contentTitle: 'Predanje', hasPortrait: false, imagesTitle: 'Slike',
    subtitleLabel: 'Kratak opis', subtitleExample: 'npr. pesma koju pevaju pred oluju',
    fields: ['poreklo predanja'],
  },
  OBJECT: {
    label: 'predmet', contentTitle: 'Opis', hasPortrait: false, imagesTitle: 'Slike',
    subtitleLabel: 'Kratak opis', subtitleExample: 'npr. kompas koji ne pokazuje sever',
    fields: ['vrsta predmeta', 'poreklo', 'moći'],
  },
};

export interface Section {
  slug: string;
  title: string;
  types: EntityType[];
}

/** the chapters of the book, as listed in its table of contents */
export const SECTIONS: Section[] = [
  { slug: 'likovi', title: 'Likovi', types: ['CHARACTER'] },
  { slug: 'narodi', title: 'Narodi i vrste', types: ['PEOPLE', 'SPECIES'] },
  { slug: 'mesta', title: 'Mesta', types: ['LOCATION'] },
  { slug: 'redovi', title: 'Redovi i kraljevstva', types: ['FACTION', 'NATION'] },
  { slug: 'predanja', title: 'Predanja i predmeti', types: ['LORE', 'OBJECT'] },
];

export function sectionOf(type: EntityType): Section | undefined {
  return SECTIONS.find((s) => s.types.includes(type));
}
