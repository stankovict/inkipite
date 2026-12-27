import { EntityType } from './world-entity.model';

export interface RelationKind {
  key: string;
  /** read from the entry where you add the link */
  label: string;
  /** read from the other entry */
  inverse: string;
}

/** the kinds of links offered when you add one; "svoja" lets you write both names yourself */
export const RELATION_KINDS: RelationKind[] = [
  { key: 'parent', label: 'roditelj', inverse: 'dete' },
  { key: 'child', label: 'dete', inverse: 'roditelj' },
  { key: 'sibling', label: 'brat ili sestra', inverse: 'brat ili sestra' },
  { key: 'spouse', label: 'supružnik', inverse: 'supružnik' },
  { key: 'love', label: 'ljubav', inverse: 'ljubav' },
  { key: 'friend', label: 'prijatelj', inverse: 'prijatelj' },
  { key: 'ally', label: 'saveznik', inverse: 'saveznik' },
  { key: 'enemy', label: 'neprijatelj', inverse: 'neprijatelj' },
  { key: 'mentor', label: 'učitelj', inverse: 'učenik' },
  { key: 'student', label: 'učenik', inverse: 'učitelj' },
  { key: 'member', label: 'član', inverse: 'član' },
  { key: 'leader', label: 'vođa', inverse: 'vođa' },
  { key: 'ruler', label: 'vladar', inverse: 'vladar' },
  { key: 'born_in', label: 'rodom iz', inverse: 'rodno mesto' },
  { key: 'lives_in', label: 'živi u', inverse: 'tu živi' },
  { key: 'located_in', label: 'nalazi se u', inverse: 'u njemu je' },
  { key: 'owns', label: 'poseduje', inverse: 'vlasnik' },
  { key: 'created', label: 'stvorio', inverse: 'tvorac' },
  { key: 'people', label: 'pripada narodu', inverse: 'pripadnik' },
  { key: 'species', label: 'pripada vrsti', inverse: 'pripadnik' },
];

export const CUSTOM_KIND = 'custom';

export interface RelationView {
  id: string;
  label: string;
  otherId: string;
  otherName: string;
  otherType: EntityType;
  note: string | null;
  outgoing: boolean;
  /** shown only on the entry where it was written */
  oneWay: boolean;
}

export interface BookRelation {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceType: EntityType;
  label: string;
  inverseLabel: string;
  targetId: string;
  targetName: string;
  targetType: EntityType;
  note: string | null;
  oneWay: boolean;
}

export interface RelationRequest {
  targetId: string;
  kind: string;
  label: string;
  inverseLabel: string;
  note: string;
  oneWay: boolean;
}
