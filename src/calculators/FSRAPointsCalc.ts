import { Event, Entry, Results, genPlaces } from 'crewtimer-common';
import { FSRA_DEFAULT_TEAMS, FSRA_SCULLING_EVENTS, FSRA_SWEEP_EVENTS } from './FSRADefaults';

export type FSRATeamType = 'scholastic' | 'club' | 'exclude';

export interface FSRATeamDef {
  /** Team name as it appears in CrewTimer results. */
  name: string;
  type: FSRATeamType;
  /** Other spellings that should be treated as this team. */
  aliases?: string[];
}

export interface FSRAEventDef {
  /** Event number, used for display order. */
  num: number;
  /** Short event code, e.g. BV4X. Used as the key for overrides. */
  code: string;
  /** Event name without the race suffix, e.g. 'Boys 1st Varsity 4x'. */
  name: string;
  /** Points by place: index 0 = 1st place. Places beyond the end earn 0. */
  points: number[];
  /** 'Girls' | 'Boys' | other. Derived from the name if not given. */
  gender?: string;
  /** Other event names in CrewTimer that map to this event. */
  aliases?: string[];
}

export interface FSRAConfig {
  title: string;
  events: FSRAEventDef[];
  teams: FSRATeamDef[];
  /** How to treat crews whose team is not on the team list. */
  unknownTeams: 'exclude' | 'club';
  /** Number of best-scoring boats per team per gender that count toward standings. */
  countedBoats: { overall: number; scholastic: number };
}

/** Shape of the `fsra` (and `fsraSculling` / `fsraSweep`) key in regattaInfo.json. */
export interface FSRAConfigOverride {
  title?: string;
  /** Map of team name → type, or → { type, aliases }. Merged with the defaults. */
  teams?: { [name: string]: FSRATeamType | { type: FSRATeamType; aliases?: string[] } };
  /** Discard the default team list and use only `teams`. */
  replaceTeams?: boolean;
  /** Events to add or change, matched by code. `remove: true` drops an event. */
  events?: (Partial<FSRAEventDef> & { code: string; remove?: boolean })[];
  /** Discard the default event list and use only `events`. */
  replaceEvents?: boolean;
  /** Shorthand to replace an event's points table: { "BV4X": [50, 43, ...] }. */
  points?: { [code: string]: number[] };
  unknownTeams?: 'exclude' | 'club';
  /** Best boats per team per gender counted in standings, e.g. { "overall": 4, "scholastic": 3 }. */
  countedBoats?: { overall?: number; scholastic?: number };
}

export interface FSRAPlacing {
  /** Place within this report (overall or scholastic). */
  place: number;
  /** Team name (normalized, no A/B boat suffix). */
  team: string;
  /** Crew name as entered, e.g. 'Sarasota Crew B'. */
  crew: string;
  points: number;
  /** False when the crew cannot earn points: a C (or later) entry, or a team not on the list / excluded. */
  eligible: boolean;
  /** True when these points are among the team's best boats counted in the standings. */
  counted: boolean;
}

export interface FSRAEventResult {
  num: number;
  code: string;
  name: string;
  gender: string;
  placings: FSRAPlacing[];
}

export interface FSRAStanding {
  place: number;
  team: string;
  points: number;
}

export interface FSRAStandings {
  girls: FSRAStanding[];
  boys: FSRAStanding[];
  overall: FSRAStanding[];
}

export interface FSRAReport {
  events: FSRAEventResult[];
  standings: FSRAStandings;
}

export interface FSRAPoints {
  config: FSRAConfig;
  overall: FSRAReport;
  scholastic: FSRAReport;
  /** Teams found in results that are not on the team list. */
  unknownTeams: string[];
  /** Final races whose event name did not match a configured event. */
  unmatchedEvents: string[];
  /** Problems reading the regatta JSON configuration. */
  configErrors: string[];
}

// ─── Name helpers ─────────────────────────────────────────────────────────────

/** Lowercase, collapse whitespace; used for all name comparisons. */
export const normalizeKey = (name: string): string => name.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Strip a trailing single-character boat designator ('Sarasota Crew B' → 'Sarasota Crew').
 * Mirrors the FSRA workbook rule: if the last word is one character, drop it.
 */
export const teamFromCrew = (crew: string): string => {
  const trimmed = crew.replace(/\s+/g, ' ').trim();
  const parts = trimmed.split(' ');
  if (parts.length > 1 && parts[parts.length - 1].length === 1) {
    return parts.slice(0, -1).join(' ');
  }
  return trimmed;
};

/**
 * The team's entry letter for a crew: 'Sarasota Crew' and 'Sarasota Crew A' → 'A',
 * 'Sarasota Crew B' → 'B', 'Sarasota Crew C' → 'C'. A trailing 1/2/3 is read as A/B/C.
 */
export const entryLetter = (crew: string): string => {
  const parts = crew.replace(/\s+/g, ' ').trim().split(' ');
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  if (last.length !== 1) return 'A';
  if (/[1-9]/.test(last)) return String.fromCharCode(64 + Number(last));
  return last.toUpperCase();
};

/** Only a team's A and B entries can earn points. C and later entries keep their place but score 0. */
export const POINTS_ENTRIES = ['A', 'B'];

const FINAL_REGEX =
  /^(.*?)\s+(?:(?:Timed\s+)?Final(?:\s+([A-H]))?|F([A-H])|([A-H])\s+Final|Petite\s+Final(?:\s+(\d))?|Grand\s+Final)$/i;

/*
 *  'Boys 1st Varsity 4X Final A' → { base: 'Boys 1st Varsity 4X', level: 'A' }
 *  'Girls 2- Final'              → { base: 'Girls 2-', level: 'A' }
 *  'Boys 2- Petite Final'        → { base: 'Boys 2-', level: 'B' }
 */
export const parseFinal = (raceName: string, eventNum = ''): { base: string; level: string } | undefined => {
  let name = raceName.replace(/\s+/g, ' ').trim();
  if (eventNum && name.startsWith(`${eventNum} `)) {
    name = name.substring(eventNum.length + 1);
  }
  const m = name.match(FINAL_REGEX);
  if (!m) {
    return undefined;
  }
  const base = m[1].trim();
  if (/semi$/i.test(base)) {
    return undefined;
  }
  const [, , finalLetter, fLetter, letterFinal, petiteNum] = m;
  let level = (finalLetter || fLetter || letterFinal || 'A').toUpperCase();
  if (/petite/i.test(name)) {
    level = petiteNum && Number(petiteNum) >= 2 ? 'C' : 'B';
  }
  return { base, level };
};

const genderFromName = (name: string): string => {
  const lower = name.toLowerCase();
  if (/\b(girls?|women'?s?|w)\b/.test(lower)) return 'Girls';
  if (/\b(boys?|men'?s?|m)\b/.test(lower)) return 'Boys';
  return 'Mixed';
};

const isPlaced = (entry: Entry): boolean => {
  const place = Number(entry.Place);
  if (!place || place < 1) return false;
  const penalty = String(entry.PenaltyCode ?? '');
  return !/\b(DNS|DNF|DQ|EXC|SCR|DSQ)\b/i.test(penalty);
};

// ─── Configuration ────────────────────────────────────────────────────────────

const parseRegattaJson = (results: Results, errors: string[]): Record<string, unknown> => {
  const json = results.regattaInfo?.json;
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (e) {
    errors.push(`Regatta JSON configuration could not be parsed: ${(e as Error).message}`);
    return {};
  }
};

const TEAM_TYPES: FSRATeamType[] = ['scholastic', 'club', 'exclude'];

const applyOverride = (config: FSRAConfig, override: FSRAConfigOverride, errors: string[]): FSRAConfig => {
  let teams = override.replaceTeams ? [] : config.teams.map((t) => ({ ...t, aliases: [...(t.aliases ?? [])] }));
  let events = override.replaceEvents ? [] : config.events.map((e) => ({ ...e, points: [...e.points] }));

  if (override.teams) {
    Object.entries(override.teams).forEach(([name, value]) => {
      const type = typeof value === 'string' ? value : value?.type;
      if (!TEAM_TYPES.includes(type)) {
        errors.push(`Team '${name}': type must be one of ${TEAM_TYPES.join(', ')}`);
        return;
      }
      const aliases = typeof value === 'string' ? [] : value.aliases ?? [];
      const key = normalizeKey(name);
      const existing = teams.find(
        (t) => normalizeKey(t.name) === key || (t.aliases ?? []).some((a) => normalizeKey(a) === key),
      );
      if (existing) {
        existing.type = type;
        existing.aliases = [...new Set([...(existing.aliases ?? []), ...aliases])];
      } else {
        teams.push({ name, type, aliases });
      }
    });
  }

  (override.events ?? []).forEach((ev) => {
    if (!ev?.code) {
      errors.push('Each event override needs a code');
      return;
    }
    const idx = events.findIndex((e) => normalizeKey(e.code) === normalizeKey(ev.code));
    if (ev.remove) {
      if (idx >= 0) events.splice(idx, 1);
      return;
    }
    if (idx >= 0) {
      const rest: Partial<FSRAEventDef> & { remove?: boolean } = { ...ev };
      delete rest.remove;
      events[idx] = { ...events[idx], ...rest };
    } else if (ev.name && Array.isArray(ev.points)) {
      events.push({
        num: ev.num ?? events.reduce((max, e) => Math.max(max, e.num), 0) + 1,
        code: ev.code,
        name: ev.name,
        points: ev.points,
        gender: ev.gender,
        aliases: ev.aliases,
      });
    } else {
      errors.push(`New event '${ev.code}' needs a name and points`);
    }
  });

  Object.entries(override.points ?? {}).forEach(([code, pts]) => {
    const ev = events.find((e) => normalizeKey(e.code) === normalizeKey(code));
    if (!ev) {
      errors.push(`Points given for unknown event code '${code}'`);
    } else if (!Array.isArray(pts) || pts.some((p) => typeof p !== 'number')) {
      errors.push(`Points for '${code}' must be a list of numbers`);
    } else {
      ev.points = pts;
    }
  });

  teams = teams.filter((t) => t.name);
  events = events.filter((e) => e.name);
  const unknownTeams =
    override.unknownTeams === 'club' || override.unknownTeams === 'exclude'
      ? override.unknownTeams
      : config.unknownTeams;
  const countedBoats = { ...config.countedBoats };
  (['overall', 'scholastic'] as const).forEach((key) => {
    const n = override.countedBoats?.[key];
    if (n === undefined) return;
    if (Number.isInteger(n) && n > 0) {
      countedBoats[key] = n;
    } else {
      errors.push(`countedBoats.${key} must be a whole number greater than 0`);
    }
  });
  return { title: override.title ?? config.title, teams, events, unknownTeams, countedBoats };
};

export const resolveFSRAConfig = (
  defaults: FSRAConfig,
  results: Results,
  disciplineKey: string,
  errors: string[] = [],
): FSRAConfig => {
  const json = parseRegattaJson(results, errors);
  let config: FSRAConfig = { ...defaults, events: [...defaults.events], teams: [...defaults.teams] };
  [json.fsra, json[disciplineKey]].forEach((override) => {
    if (override && typeof override === 'object') {
      config = applyOverride(config, override as FSRAConfigOverride, errors);
    }
  });
  config.events.sort((a, b) => a.num - b.num);
  return config;
};

// ─── Calculation ──────────────────────────────────────────────────────────────

interface RankedEntry {
  overallPlace: number;
  crew: string;
  team: string;
  teamType: FSRATeamType | undefined;
  /** 'A', 'B', 'C', ... from the crew name. */
  entry: string;
}

const pointsForPlace = (event: FSRAEventDef, place: number): number => event.points[place - 1] ?? 0;

const rankStandings = (totals: Map<string, number>): FSRAStanding[] => {
  const arr = Array.from(totals.entries())
    .filter(([, pts]) => pts > 0)
    .map(([team, points]) => ({ team, points, place: 0 }))
    .sort((a, b) => b.points - a.points || a.team.localeCompare(b.team));
  const places = genPlaces(
    arr.map((r) => r.points),
    'desc',
  );
  places.forEach((place, i) => (arr[i].place = place));
  return arr;
};

const buildReport = (
  config: FSRAConfig,
  rankedByEvent: Map<FSRAEventDef, RankedEntry[]>,
  scholasticOnly: boolean,
): FSRAReport => {
  const events: FSRAEventResult[] = config.events.map((ev) => {
    const gender = ev.gender ?? genderFromName(ev.name);
    let entries = rankedByEvent.get(ev) ?? [];
    let places = entries.map((e) => e.overallPlace);
    if (scholasticOnly) {
      entries = entries.filter((e) => e.teamType === 'scholastic');
      // Re-rank scholastic crews in finishing order; crews tied overall stay tied.
      places = genPlaces(entries.map((e) => e.overallPlace));
    }
    const placings = entries.map((e, i) => {
      const teamScores =
        e.teamType === 'scholastic' ||
        e.teamType === 'club' ||
        (e.teamType === undefined && config.unknownTeams === 'club');
      // Only A and B entries can earn points; C and later entries keep their place but score 0.
      const eligible = teamScores && POINTS_ENTRIES.includes(e.entry);
      const points = eligible ? pointsForPlace(ev, places[i]) : 0;
      return { place: places[i], team: e.team, crew: e.crew, points, eligible, counted: false };
    });
    return { num: ev.num, code: ev.code, name: ev.name, gender, placings };
  });

  // Count only each team's best N boats per gender.
  const limit = scholasticOnly ? config.countedBoats.scholastic : config.countedBoats.overall;
  const boatsByTeamGender = new Map<string, FSRAPlacing[]>();
  events.forEach((ev) =>
    ev.placings.forEach((p) => {
      if (p.points <= 0) return;
      const key = `${ev.gender}\u0000${p.team}`;
      const list = boatsByTeamGender.get(key) ?? [];
      list.push(p);
      boatsByTeamGender.set(key, list);
    }),
  );
  const girls = new Map<string, number>();
  const boys = new Map<string, number>();
  const overall = new Map<string, number>();
  const add = (map: Map<string, number>, team: string, pts: number) => map.set(team, (map.get(team) ?? 0) + pts);
  boatsByTeamGender.forEach((boats, key) => {
    const [gender, team] = key.split('\u0000');
    boats
      .sort((a, b) => b.points - a.points)
      .slice(0, limit)
      .forEach((p) => {
        p.counted = true;
        add(overall, team, p.points);
        if (gender === 'Girls') add(girls, team, p.points);
        if (gender === 'Boys') add(boys, team, p.points);
      });
  });

  return {
    events,
    standings: { girls: rankStandings(girls), boys: rankStandings(boys), overall: rankStandings(overall) },
  };
};

/**
 * Calculate FSRA overall and scholastic reports for a regatta.
 */
export const fsraPointsCalc = (results: Results, config: FSRAConfig, configErrors: string[] = []): FSRAPoints => {
  // Team lookup by name and alias
  const teamLookup = new Map<string, FSRATeamDef>();
  config.teams.forEach((t) => {
    [t.name, ...(t.aliases ?? [])].forEach((n) => teamLookup.set(normalizeKey(n), t));
  });
  // Event lookup by name, alias and code
  const eventLookup = new Map<string, FSRAEventDef>();
  config.events.forEach((e) => {
    [e.name, e.code, ...(e.aliases ?? [])].forEach((n) => eventLookup.set(normalizeKey(n), e));
  });

  // Gather finals per configured event
  const finalsByEvent = new Map<FSRAEventDef, { level: string; race: Event }[]>();
  const unmatched = new Set<string>();
  (results.results ?? []).forEach((race) => {
    const parsed = parseFinal(race.Event ?? '', race.EventNum ?? '');
    if (!parsed) return;
    const ev = eventLookup.get(normalizeKey(parsed.base));
    if (!ev) {
      unmatched.add(parsed.base);
      return;
    }
    const list = finalsByEvent.get(ev) ?? [];
    list.push({ level: parsed.level, race });
    finalsByEvent.set(ev, list);
  });

  // Cumulative overall place across finals A, B, C, ...
  const unknown = new Set<string>();
  const rankedByEvent = new Map<FSRAEventDef, RankedEntry[]>();
  finalsByEvent.forEach((finals, ev) => {
    finals.sort((a, b) => a.level.localeCompare(b.level));
    let offset = 0;
    const ranked: RankedEntry[] = [];
    finals.forEach(({ race }) => {
      const placed = (race.entries ?? []).filter(isPlaced).sort((a, b) => Number(a.Place) - Number(b.Place));
      placed.forEach((entry) => {
        const teamName = teamFromCrew(entry.Crew ?? '');
        const teamDef = teamLookup.get(normalizeKey(teamName)) ?? teamLookup.get(normalizeKey(entry.Crew ?? ''));
        if (!teamDef) unknown.add(teamName);
        ranked.push({
          overallPlace: offset + Number(entry.Place),
          crew: entry.Crew,
          team: teamDef?.name ?? teamName,
          teamType: teamDef?.type,
          entry: entryLetter(entry.Crew ?? ''),
        });
      });
      offset += placed.length;
    });
    rankedByEvent.set(ev, ranked);
  });

  return {
    config,
    overall: buildReport(config, rankedByEvent, false),
    scholastic: buildReport(config, rankedByEvent, true),
    unknownTeams: Array.from(unknown).sort(),
    unmatchedEvents: Array.from(unmatched).sort(),
    configErrors,
  };
};

// ─── Championship entry points ────────────────────────────────────────────────

export const FSRA_SCULLING_DEFAULTS: FSRAConfig = {
  title: 'FSRA Sculling Championship',
  events: FSRA_SCULLING_EVENTS,
  teams: FSRA_DEFAULT_TEAMS,
  unknownTeams: 'exclude',
  countedBoats: { overall: 4, scholastic: 3 },
};

export const FSRA_SWEEP_DEFAULTS: FSRAConfig = {
  title: 'FSRA Sweep Championship',
  events: FSRA_SWEEP_EVENTS,
  teams: FSRA_DEFAULT_TEAMS,
  unknownTeams: 'exclude',
  countedBoats: { overall: 4, scholastic: 3 },
};

export const fsraScullingPointsCalc = (results: Results): FSRAPoints => {
  const errors: string[] = [];
  const config = resolveFSRAConfig(FSRA_SCULLING_DEFAULTS, results, 'fsraSculling', errors);
  return fsraPointsCalc(results, config, errors);
};

export const fsraSweepPointsCalc = (results: Results): FSRAPoints => {
  const errors: string[] = [];
  const config = resolveFSRAConfig(FSRA_SWEEP_DEFAULTS, results, 'fsraSweep', errors);
  return fsraPointsCalc(results, config, errors);
};
