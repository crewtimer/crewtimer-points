/**
 * Tests for the FSRA Sculling / Sweep championship points engines.
 *
 * The 2026 fixtures were converted from the FSRA points workbooks. Expected
 * values are the workbook's per-team, per-event points and its event placing
 * layouts for both the overall and scholastic reports.
 */
import { Results } from 'crewtimer-common';
import {
  FSRAPoints,
  fsraScullingPointsCalc,
  fsraSweepPointsCalc,
  normalizeKey,
  parseFinal,
  teamFromCrew,
  entryLetter,
  FSRA_SCULLING_DEFAULTS,
} from '../src/calculators/FSRAPointsCalc';
import scullingResults from './data/fsra-sculling-2026-results.json';
import sweepResults from './data/fsra-sweep-2026-results.json';
import scullingExpected from './data/fsra-sculling-2026-expected.json';
import sweepExpected from './data/fsra-sweep-2026-expected.json';

type Expected = {
  overall: Record<string, Record<string, number>>;
  scholastic: Record<string, Record<string, number>>;
  layout: { overall: Record<string, string[]>; scholastic: Record<string, string[]> };
  standings: Record<'overall' | 'scholastic', Record<'girls' | 'boys' | 'overall', Record<string, number>>>;
};

/** Map any workbook spelling of a team to its canonical CrewTimer name. */
const canonicalTeam = (name: string) => {
  const key = normalizeKey(name);
  const team = FSRA_SCULLING_DEFAULTS.teams.find(
    (t) => normalizeKey(t.name) === key || (t.aliases ?? []).some((a) => normalizeKey(a) === key),
  );
  return team?.name ?? name;
};

const pointsByTeamEvent = (points: FSRAPoints, report: 'overall' | 'scholastic') => {
  const result: Record<string, number> = {};
  points[report].events.forEach((ev) =>
    ev.placings.forEach((p) => {
      if (p.points) {
        const key = `${p.team} | ${ev.code}`;
        result[key] = (result[key] ?? 0) + p.points;
      }
    }),
  );
  return result;
};

const expectedByTeamEvent = (expected: Expected, report: 'overall' | 'scholastic') => {
  const result: Record<string, number> = {};
  Object.entries(expected[report]).forEach(([team, byEvent]) =>
    Object.entries(byEvent).forEach(([code, pts]) => {
      const key = `${canonicalTeam(team)} | ${code}`;
      result[key] = (result[key] ?? 0) + pts;
    }),
  );
  return result;
};

const withJson = (results: unknown, json: object): Results => {
  const r = results as Results;
  return { ...r, regattaInfo: { ...r.regattaInfo, json: JSON.stringify(json) } };
};

describe.each([
  ['Sculling', fsraScullingPointsCalc, scullingResults, scullingExpected as Expected],
  ['Sweep', fsraSweepPointsCalc, sweepResults, sweepExpected as Expected],
])('FSRA %s 2026 matches the points workbook', (_name, calc, results, expected) => {
  const points = calc(results as unknown as Results);

  test('every final maps to an event and every team is on the team list', () => {
    expect(points.unmatchedEvents).toEqual([]);
    expect(points.unknownTeams).toEqual([]);
    expect(points.configErrors).toEqual([]);
  });

  test.each(['overall', 'scholastic'] as const)('%s points per team per event', (report) => {
    expect(pointsByTeamEvent(points, report)).toEqual(expectedByTeamEvent(expected, report));
  });

  test.each(['overall', 'scholastic'] as const)('%s event placing layout', (report) => {
    points[report].events.forEach((ev) => {
      expect([ev.code, ev.placings.map((p) => teamFromCrew(p.crew))]).toEqual([
        ev.code,
        expected.layout[report][ev.code] ?? [],
      ]);
    });
  });

  test.each([
    ['overall', 'girls'],
    ['overall', 'boys'],
    ['overall', 'overall'],
    ['scholastic', 'girls'],
    ['scholastic', 'boys'],
    ['scholastic', 'overall'],
  ] as const)('%s %s standings (best boats per gender)', (report, category) => {
    const got = Object.fromEntries(points[report].standings[category].map((s) => [s.team, s.points]));
    const want = Object.fromEntries(
      Object.entries(expected.standings[report][category]).map(([team, pts]) => [canonicalTeam(team), pts]),
    );
    expect(got).toEqual(want);
  });

  test('standings are sorted and girls + boys = overall', () => {
    const { girls, boys, overall } = points.overall.standings;
    overall.forEach((s, i) => {
      if (i > 0) expect(s.points).toBeLessThanOrEqual(overall[i - 1].points);
      const g = girls.find((x) => x.team === s.team)?.points ?? 0;
      const b = boys.find((x) => x.team === s.team)?.points ?? 0;
      expect(g + b).toBe(s.points);
    });
  });
});

describe('parseFinal', () => {
  test.each([
    ['Boys 1st Varsity 4X Final A', { base: 'Boys 1st Varsity 4X', level: 'A' }],
    ['Boys 1st Varsity 4X Final B', { base: 'Boys 1st Varsity 4X', level: 'B' }],
    ['Girls 2- Final', { base: 'Girls 2-', level: 'A' }],
    ['Girls 2- FC', { base: 'Girls 2-', level: 'C' }],
    ['Boys 2- Petite Final', { base: 'Boys 2-', level: 'B' }],
    ['Boys 2- Petite Final 2', { base: 'Boys 2-', level: 'C' }],
  ])('%s', (name, expected) => expect(parseFinal(name)).toEqual(expected));

  test.each([
    'Boys 1st Varsity 4X Heat 1',
    'Boys Junior 2X Semi-Final 1',
    'Girls Lightweight 4X Race for Lanes',
    'Girls 1st Varsity 8+ Time Trial',
  ])('%s is not a final', (name) => expect(parseFinal(name)).toBeUndefined());
});

describe('teamFromCrew', () => {
  test('strips boat designator', () => expect(teamFromCrew('Sarasota Crew B')).toBe('Sarasota Crew'));
  test('keeps plain names', () => expect(teamFromCrew('ROCCS')).toBe('ROCCS'));
});

describe('regatta JSON configuration', () => {
  const race = (event: string, crews: string[]) => ({
    Event: event,
    EventNum: '1',
    entries: crews.map((Crew, i) => ({ Crew, Place: i + 1, PenaltyCode: '' })),
  });
  const base = {
    regattaInfo: { json: '' },
    results: [
      race('Boys 1st Varsity 4x Final A', ['Sarasota Crew', 'Plant High School', 'Guest Club', 'Tampa Prep School']),
      race('Boys 1st Varsity 4x Final B', ['The Bolles School', 'Sarasota Crew B']),
    ],
  };

  test('defaults: guests hold their place but earn nothing; scholastic re-ranked', () => {
    const p = fsraScullingPointsCalc(base as unknown as Results);
    const bv4x = p.overall.events.find((e) => e.code === 'BV4X');
    expect(bv4x?.placings.map((x) => [x.place, x.team, x.points])).toEqual([
      [1, 'Sarasota Crew', 50],
      [2, 'Plant High School', 43],
      [3, 'Guest Club', 0],
      [4, 'Tampa Prep School', 32],
      [5, 'The Bolles School', 28],
      [6, 'Sarasota Crew', 25],
    ]);
    expect(p.unknownTeams).toEqual(['Guest Club']);
    const scholastic = p.scholastic.events.find((e) => e.code === 'BV4X');
    expect(scholastic?.placings.map((x) => [x.place, x.team, x.points])).toEqual([
      [1, 'Plant High School', 50],
      [2, 'Tampa Prep School', 43],
      [3, 'The Bolles School', 37],
    ]);
    expect(p.overall.standings.overall[0]).toEqual({ place: 1, team: 'Sarasota Crew', points: 75 });
  });

  test('only A and B entries earn points; a C entry keeps its place', () => {
    const r = {
      regattaInfo: { json: '' },
      results: [
        race('Boys 1st Varsity 4x Final A', [
          'Plant High School C',
          'Sarasota Crew',
          'Plant High School B',
          'Plant High School A',
          'Sarasota Crew C',
          'Tampa Prep School',
        ]),
      ],
    };
    const p = fsraScullingPointsCalc(r as unknown as Results);
    expect(p.overall.events.find((e) => e.code === 'BV4X')?.placings.map((x) => [x.place, x.crew, x.points])).toEqual([
      [1, 'Plant High School C', 0],
      [2, 'Sarasota Crew', 43],
      [3, 'Plant High School B', 37],
      [4, 'Plant High School A', 32],
      [5, 'Sarasota Crew C', 0],
      [6, 'Tampa Prep School', 25],
    ]);
    // Scholastic: Plant C holds 1st, so Plant B is 2nd.
    expect(
      p.scholastic.events.find((e) => e.code === 'BV4X')?.placings.map((x) => [x.place, x.crew, x.points]),
    ).toEqual([
      [1, 'Plant High School C', 0],
      [2, 'Plant High School B', 43],
      [3, 'Plant High School A', 37],
      [4, 'Tampa Prep School', 32],
    ]);
  });

  test('entryLetter', () => {
    expect(
      ['Sarasota Crew', 'Sarasota Crew A', 'Sarasota Crew b', 'Sarasota Crew C', 'Sarasota Crew 2'].map(entryLetter),
    ).toEqual(['A', 'A', 'B', 'C', 'B']);
  });

  test('ties share a place and points, and the next place is skipped', () => {
    const tied = (event: string, crews: [string, number][]) => ({
      Event: event,
      EventNum: '1',
      entries: crews.map(([Crew, Place]) => ({ Crew, Place, PenaltyCode: '' })),
    });
    const r = {
      regattaInfo: { json: '' },
      results: [
        tied('Boys 1st Varsity 4x Final A', [
          ['Sarasota Crew', 1],
          ['Plant High School', 2],
          ['Tampa Prep School', 2],
          ['The Bolles School', 4],
        ]),
        tied('Boys 1st Varsity 4x Final B', [['Pine Crest School', 1]]),
      ],
    };
    const p = fsraScullingPointsCalc(r as unknown as Results);
    expect(p.overall.events.find((e) => e.code === 'BV4X')?.placings.map((x) => [x.place, x.points])).toEqual([
      [1, 50],
      [2, 43],
      [2, 43],
      [4, 32],
      [5, 28],
    ]);
    // Scholastic: Plant and Tampa Prep tie for 1st, so there is no 2nd place.
    expect(p.scholastic.events.find((e) => e.code === 'BV4X')?.placings.map((x) => [x.place, x.points])).toEqual([
      [1, 50],
      [1, 50],
      [3, 37],
      [4, 32],
    ]);
  });

  test('only the best boats per gender count toward standings', () => {
    const r = {
      regattaInfo: { json: '' },
      results: [
        // BV4X: 50, 43  BJ4X: 38, 33  B2V4x: 30 (1st)
        race('Boys 1st Varsity 4x Final A', ['Sarasota Crew A', 'Sarasota Crew B']),
        race('Boys Junior 4x Final A', ['Sarasota Crew A', 'Sarasota Crew B']),
        race('Boys 2nd Varsity 4x Final A', ['Sarasota Crew']),
      ],
    };
    const p = fsraScullingPointsCalc(r as unknown as Results);
    // Best 4 boats: 50 + 43 + 38 + 33 (the 2V boat's 30 is not counted)
    expect(p.overall.standings.boys[0].points).toBe(164);
    expect(p.overall.events.find((e) => e.code === 'B2V4x')?.placings[0].counted).toBe(false);
    const q = fsraScullingPointsCalc(withJson(r, { fsra: { countedBoats: { overall: 2 } } }));
    expect(q.overall.standings.boys[0].points).toBe(93);
  });

  test('teams, points and events can be overridden', () => {
    const p = fsraScullingPointsCalc(
      withJson(base, {
        fsra: {
          teams: { 'Guest Club': 'scholastic', 'Sarasota Crew': 'scholastic' },
          points: { BV4X: [10, 5, 1] },
        },
        fsraSculling: {
          events: [
            { code: 'GV4X', remove: true },
            { code: 'MX2X', num: 30, name: 'Mixed 2x', points: [4, 2] },
          ],
        },
      }),
    );
    expect(p.configErrors).toEqual([]);
    expect(p.unknownTeams).toEqual([]);
    expect(p.config.events.find((e) => e.code === 'GV4X')).toBeUndefined();
    expect(p.config.events[p.config.events.length - 1].code).toBe('MX2X');
    const scholastic = p.scholastic.events.find((e) => e.code === 'BV4X');
    expect(scholastic?.placings.map((x) => [x.place, x.team, x.points])).toEqual([
      [1, 'Sarasota Crew', 10],
      [2, 'Plant High School', 5],
      [3, 'Guest Club', 1],
      [4, 'Tampa Prep School', 0],
      [5, 'The Bolles School', 0],
      [6, 'Sarasota Crew', 0],
    ]);
  });

  test('unknownTeams: club lets guests score; aliases match', () => {
    const p = fsraScullingPointsCalc(
      withJson(base, { fsra: { unknownTeams: 'club', teams: { 'Plant HS Rowing': { type: 'club', aliases: [] } } } }),
    );
    expect(p.overall.events.find((e) => e.code === 'BV4X')?.placings[2].points).toBe(37);
  });

  test('bad JSON and bad values are reported, not thrown', () => {
    const p = fsraSweepPointsCalc({ ...base, regattaInfo: { json: '{oops' } } as unknown as Results);
    expect(p.configErrors[0]).toMatch(/could not be parsed/);
    const q = fsraSweepPointsCalc(withJson(base, { fsra: { teams: { X: 'varsity' }, points: { NOPE: [1] } } }));
    expect(q.configErrors).toHaveLength(2);
  });
});
