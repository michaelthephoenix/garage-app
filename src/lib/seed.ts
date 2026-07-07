import { FamilyData } from '@/types/family';

// Demo family designed to exercise the hard cases:
//  - George + Mary: the shared root couple
//  - Robert: divorced Linda, remarried Karen -> Michael and Emma are half-siblings
//  - Michael + Sarah: Sarah "married in" and has her own family
//    (David, Ruth, Daniel) that stays hidden until she is focused
//  - Noah is adopted
//  - Susan + James -> Olivia (cousins branch)
export function seedFamily(): FamilyData {
  const persons: FamilyData['persons'] = {};
  const data: FamilyData = {
    persons,
    unions: {},
    unionPartners: [],
    parentChild: [],
    lifeEvents: [],
  };

  const person = (
    id: string,
    firstName: string,
    lastName: string,
    sex: 'male' | 'female',
    birthDate?: string,
    deathDate?: string,
    bio?: string
  ) => {
    persons[id] = {
      id,
      firstName,
      lastName,
      sex,
      birthDate,
      deathDate,
      bio,
      createdAt: new Date().toISOString(),
    };
  };

  let n = 0;
  const union = (
    id: string,
    status: FamilyData['unions'][string]['status'],
    members: string[],
    startDate?: string,
    endDate?: string
  ) => {
    data.unions[id] = { id, status, startDate, endDate };
    for (const m of members) {
      data.unionPartners.push({ id: `up-${++n}`, unionId: id, personId: m });
    }
  };

  const child = (
    parentId: string,
    childId: string,
    role: FamilyData['parentChild'][number]['role'] = 'biological'
  ) => {
    data.parentChild.push({ id: `pc-${++n}`, parentId, childId, role });
  };

  const event = (
    personId: string,
    type: FamilyData['lifeEvents'][number]['type'],
    date?: string,
    place?: string,
    description?: string
  ) => {
    data.lifeEvents.push({ id: `le-${++n}`, personId, type, date, place, description });
  };

  // Generation -2 (roots)
  person('george', 'George', 'Hale', 'male', '1938-04-12', '2015-11-02', 'Patriarch of the Hale family. Carpenter, storyteller, grew up on the coast.');
  person('mary', 'Mary', 'Hale', 'female', '1941-08-30', undefined, 'Retired schoolteacher. Keeper of the family recipes.');
  union('u-george-mary', 'married', ['george', 'mary'], '1961-06-17');

  // Generation -1
  person('robert', 'Robert', 'Hale', 'male', '1963-02-05', undefined, 'Eldest of George and Mary. Civil engineer.');
  person('susan', 'Susan', 'Whitfield', 'female', '1966-09-22', undefined, 'Painter and gallery owner.');
  child('george', 'robert');
  child('mary', 'robert');
  child('george', 'susan');
  child('mary', 'susan');

  person('linda', 'Linda', 'Marsh', 'female', '1964-05-14', undefined, "Robert's first wife. Journalist.");
  union('u-robert-linda', 'divorced', ['robert', 'linda'], '1986-09-01', '1998-03-20');

  person('karen', 'Karen', 'Hale', 'female', '1970-12-03', undefined, "Robert's second wife. Pharmacist.");
  union('u-robert-karen', 'married', ['robert', 'karen'], '2001-05-26');

  person('james', 'James', 'Whitfield', 'male', '1962-01-19', undefined, "Susan's husband. High-school coach.");
  union('u-susan-james', 'married', ['susan', 'james'], '1990-10-06');

  // Generation 0
  person('michael', 'Michael', 'Hale', 'male', '1989-07-11', undefined, 'Software developer. Son of Robert and Linda.');
  child('robert', 'michael');
  child('linda', 'michael');
  child('karen', 'michael', 'step');

  person('emma', 'Emma', 'Hale', 'female', '2003-03-28', undefined, "Robert and Karen's daughter — Michael's half-sister.");
  child('robert', 'emma');
  child('karen', 'emma');

  person('olivia', 'Olivia', 'Whitfield', 'female', '1993-11-02', undefined, 'Susan and James\'s daughter. Marine biologist.');
  child('susan', 'olivia');
  child('james', 'olivia');

  person('sarah', 'Sarah', 'Hale', 'female', '1990-04-08', undefined, 'Married into the Hale family. Architect, née Brennan.');
  union('u-michael-sarah', 'married', ['michael', 'sarah'], '2014-08-23');

  // Sarah's own family (hidden until she is focused)
  person('david', 'David', 'Brennan', 'male', '1959-10-15', undefined, "Sarah's father. Retired naval officer.");
  person('ruth', 'Ruth', 'Brennan', 'female', '1962-06-27', undefined, "Sarah's mother. Botanist.");
  union('u-david-ruth', 'married', ['david', 'ruth'], '1985-04-13');
  child('david', 'sarah');
  child('ruth', 'sarah');

  person('daniel', 'Daniel', 'Brennan', 'male', '1987-01-30', undefined, "Sarah's older brother. Chef in Lisbon.");
  child('david', 'daniel');
  child('ruth', 'daniel');

  // Generation +1
  person('lily', 'Lily', 'Hale', 'female', '2016-05-19', undefined, 'Michael and Sarah\'s daughter.');
  child('michael', 'lily');
  child('sarah', 'lily');

  person('noah', 'Noah', 'Hale', 'male', '2018-09-04', undefined, 'Adopted by Michael and Sarah in 2019.');
  child('michael', 'noah', 'adoptive');
  child('sarah', 'noah', 'adoptive');

  // Life events
  event('george', 'birth', '1938-04-12', 'Port Ellen');
  event('george', 'death', '2015-11-02', 'Millbrook');
  event('george', 'marriage', '1961-06-17', 'Millbrook', 'Married Mary');
  event('robert', 'marriage', '1986-09-01', 'Millbrook', 'Married Linda Marsh');
  event('robert', 'divorce', '1998-03-20', undefined, 'Divorced Linda');
  event('robert', 'marriage', '2001-05-26', 'Lakewood', 'Married Karen');
  event('michael', 'birth', '1989-07-11', 'Millbrook');
  event('michael', 'graduation', '2011-06-10', 'State University', 'BSc Computer Science');
  event('michael', 'marriage', '2014-08-23', 'Harbor Chapel', 'Married Sarah Brennan');
  event('sarah', 'birth', '1990-04-08', 'Cork');
  event('sarah', 'immigration', '2008-09-01', undefined, 'Moved abroad for university');
  event('sarah', 'marriage', '2014-08-23', 'Harbor Chapel', 'Married Michael Hale');
  event('noah', 'birth', '2018-09-04');
  event('noah', 'adoption', '2019-06-15', undefined, 'Adopted by Michael and Sarah');

  return data;
}
