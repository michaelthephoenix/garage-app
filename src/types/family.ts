// Core family-graph domain model.
//
// The family is a GRAPH, not a tree:
//  - Person        — a node
//  - Union         — a partnership (marriage, partnership, remarriage, ...)
//  - UnionPartner  — membership of a person in a union (supports multiple unions per person)
//  - ParentChild   — a directed parent -> child edge, with a role (biological, adoptive, step, ...)
//  - LifeEvent     — dated facts attached to a person (birth, marriage, divorce, adoption, ...)

export type Sex = 'male' | 'female' | 'other' | 'unknown';

export interface Person {
  id: string;
  firstName: string;
  lastName?: string;
  sex: Sex;
  birthDate?: string; // ISO date
  deathDate?: string; // ISO date
  bio?: string;
  createdAt: string;
}

export type UnionStatus =
  | 'married'
  | 'partners'
  | 'engaged'
  | 'divorced'
  | 'separated'
  | 'widowed';

export interface Union {
  id: string;
  status: UnionStatus;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export interface UnionPartner {
  id: string;
  unionId: string;
  personId: string;
}

export type ParentRole =
  | 'biological'
  | 'adoptive'
  | 'step'
  | 'foster'
  | 'guardian';

export interface ParentChild {
  id: string;
  parentId: string;
  childId: string;
  role: ParentRole;
}

export type LifeEventType =
  | 'birth'
  | 'death'
  | 'marriage'
  | 'divorce'
  | 'adoption'
  | 'graduation'
  | 'immigration'
  | 'military'
  | 'other';

export interface LifeEvent {
  id: string;
  personId: string;
  type: LifeEventType;
  date?: string;
  place?: string;
  description?: string;
}

/** The whole graph, as stored. */
export interface FamilyData {
  persons: Record<string, Person>;
  unions: Record<string, Union>;
  unionPartners: UnionPartner[];
  parentChild: ParentChild[];
  lifeEvents: LifeEvent[];
}

export const emptyFamily: FamilyData = {
  persons: {},
  unions: {},
  unionPartners: [],
  parentChild: [],
  lifeEvents: [],
};

/** Visibility tier of a node relative to the focused person. */
export type Tier = 'focus' | 'core' | 'ghost';

export function fullName(p: Person): string {
  return [p.firstName, p.lastName].filter(Boolean).join(' ');
}

export function lifespan(p: Person): string {
  const b = p.birthDate ? p.birthDate.slice(0, 4) : '?';
  if (p.deathDate) return `${b} – ${p.deathDate.slice(0, 4)}`;
  return p.birthDate ? `b. ${b}` : '';
}
