import { EntityType } from '../world/world-entity.model';

export interface Era {
  id: string;
  name: string;
  position: number;
  /** years run backwards in this era, like years before Christ */
  countsDown: boolean;
}

export interface Participant {
  id: string;
  name: string;
  type: EntityType;
}

export interface ChronicleEvent {
  id: string;
  eraId: string | null;
  eraName: string | null;
  year: number | null;
  title: string;
  description: string | null;
  entities: Participant[];
}

export interface EventRequest {
  eraId: string | null;
  year: number | null;
  title: string;
  description: string;
  entityIds: string[];
}

/** events grouped under their era, in chronicle order; events without an era come last */
export interface EraChapter {
  era: Era | null;
  events: ChronicleEvent[];
}

export function chaptersOf(eras: Era[], events: ChronicleEvent[]): EraChapter[] {
  const chapters: EraChapter[] = eras.map((era) => ({ era, events: events.filter((e) => e.eraId === era.id) }));
  const loose = events.filter((e) => !e.eraId || !eras.some((era) => era.id === e.eraId));
  if (loose.length) {
    chapters.push({ era: null, events: loose });
  }
  return chapters;
}
