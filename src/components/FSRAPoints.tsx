import {
  Alert,
  Box,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from '@mui/material';
import { styled } from '@mui/material/styles';
import { Results } from 'crewtimer-common';
import React, { useState } from 'react';
import {
  FSRAPoints,
  FSRAReport,
  FSRAStanding,
  FSRATeamType,
  fsraScullingPointsCalc,
  fsraSweepPointsCalc,
} from '../calculators/FSRAPointsCalc';

const BORDER = '1px solid #808080';

const StyledTableRow = styled(TableRow)(({ theme }) => ({
  '&:nth-of-type(odd)': {
    backgroundColor: theme.palette.action.hover,
  },
}));

const HeaderCell = styled(TableCell)(() => ({
  fontWeight: 'bold',
  whiteSpace: 'nowrap',
}));

const DividerCell = styled(TableCell)(() => ({
  borderLeft: BORDER,
}));

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const formatPoints = (pts: number) => (Number.isInteger(pts) ? String(pts) : pts.toFixed(1));

// ─── Standings: Girls | Boys | Overall ────────────────────────────────────────

const StandingsTable: React.FC<{ report: FSRAReport }> = ({ report }) => {
  const columns: [string, FSRAStanding[]][] = [
    ['Girls', report.standings.girls],
    ['Boys', report.standings.boys],
    ['Overall', report.standings.overall],
  ];
  const maxRows = Math.max(...columns.map(([, list]) => list.length));
  if (maxRows === 0) {
    return <Typography color='text.secondary'>No points have been scored yet.</Typography>;
  }
  return (
    <Box sx={{ overflowX: 'auto', maxWidth: '100%' }}>
      <Table size='small' sx={{ width: 'auto', borderTop: BORDER, borderRight: BORDER, borderBottom: BORDER }}>
        <TableHead>
          <TableRow>
            {columns.map(([label]) => (
              <HeaderCell key={label} align='center' colSpan={3} sx={{ borderLeft: BORDER }}>
                {label}
              </HeaderCell>
            ))}
          </TableRow>
          <TableRow>
            {columns.map(([label]) => (
              <React.Fragment key={label}>
                <DividerCell>
                  <b>Place</b>
                </DividerCell>
                <HeaderCell>Team</HeaderCell>
                <HeaderCell align='right'>Points</HeaderCell>
              </React.Fragment>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {Array.from({ length: maxRows }, (_, i) => (
            <StyledTableRow key={i}>
              {columns.map(([label, list]) => (
                <React.Fragment key={label}>
                  <DividerCell align='right'>{list[i]?.place ?? ''}</DividerCell>
                  <TableCell>{list[i]?.team ?? ''}</TableCell>
                  <TableCell align='right'>{list[i] ? formatPoints(list[i].points) : ''}</TableCell>
                </React.Fragment>
              ))}
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
};

// ─── Event placings: Event # | Event Name | Code | 1st | 2nd | ... ──────────────

const EventPlacingsTable: React.FC<{ report: FSRAReport }> = ({ report }) => {
  const maxPlaces = Math.max(0, ...report.events.map((ev) => ev.placings.length));
  return (
    <Box sx={{ overflowX: 'auto', maxWidth: '100%' }}>
      <Table size='small' sx={{ width: 'auto', border: BORDER }}>
        <TableHead>
          <TableRow>
            <HeaderCell>Event #</HeaderCell>
            <HeaderCell>Event Name</HeaderCell>
            <HeaderCell>Event Code</HeaderCell>
            {Array.from({ length: maxPlaces }, (_, i) => (
              <HeaderCell key={i} align='center' sx={{ borderLeft: BORDER }}>
                {ordinal(i + 1)}
              </HeaderCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {report.events.map((ev) => (
            <StyledTableRow key={ev.code}>
              <TableCell align='right'>{ev.num}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>{ev.name}</TableCell>
              <TableCell>{ev.code}</TableCell>
              {Array.from({ length: maxPlaces }, (_, i) => {
                const p = ev.placings[i];
                return (
                  <DividerCell key={i} sx={{ minWidth: 120, verticalAlign: 'top' }}>
                    {p && (
                      <>
                        <Typography variant='body2' sx={{ fontStyle: p.eligible ? 'normal' : 'italic' }}>
                          {p.crew}
                        </Typography>
                        <Typography
                          variant='caption'
                          color={p.counted ? 'text.primary' : 'text.disabled'}
                          title={
                            !p.eligible
                              ? 'Not eligible for points (C or later entry, or team not scored)'
                              : p.counted
                              ? 'Counts toward team standings'
                              : 'Not one of the team’s best boats; does not count toward standings'
                          }
                        >
                          {p.place !== i + 1 ? `(tie ${ordinal(p.place)}) ` : ''}
                          {p.eligible ? `${formatPoints(p.points)} pts` : '—'}
                        </Typography>
                      </>
                    )}
                  </DividerCell>
                );
              })}
            </StyledTableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
};

const ReportView: React.FC<{ title: string; report: FSRAReport; countedBoats: number; note: string }> = ({
  title,
  report,
  countedBoats,
  note,
}) => (
  <Stack alignItems='center' spacing={2} sx={{ width: '100%' }}>
    <Typography variant='h6'>{title}</Typography>
    <StandingsTable report={report} />
    <Typography variant='caption' color='text.secondary' sx={{ maxWidth: 800, textAlign: 'center' }}>
      Team standings count each team&apos;s best {countedBoats} point-earning boats per gender. {note}
    </Typography>
    <Typography variant='h6'>Event Placings</Typography>
    <EventPlacingsTable report={report} />
  </Stack>
);

// ─── Settings: team list and points tables ────────────────────────────────────

const TEAM_TYPE_LABEL: Record<FSRATeamType, string> = {
  scholastic: 'Scholastic',
  club: 'Club',
  exclude: 'Not scored',
};

const SettingsView: React.FC<{ points: FSRAPoints; configKey: string }> = ({ points, configKey }) => {
  const { config } = points;
  const maxPlaces = Math.max(0, ...config.events.map((e) => e.points.length));
  const teams = [...config.teams].sort((a, b) => a.name.localeCompare(b.name));
  const example = {
    fsra: {
      teams: { 'Example High School': 'scholastic', 'Example Rowing Club': 'club', 'Visiting Crew': 'exclude' },
      countedBoats: config.countedBoats,
    },
    [configKey]: {
      points: { [config.events[0]?.code ?? 'CODE']: config.events[0]?.points ?? [] },
      events: [{ code: 'NEW1', num: 99, name: 'Girls Example 4x', points: [20, 16, 12] }],
    },
  };
  return (
    <Stack alignItems='center' spacing={2} sx={{ width: '100%' }}>
      <Typography variant='body2' sx={{ maxWidth: 800 }}>
        These are the settings in use for this regatta. To change which teams are scholastic or club, change points
        values, or add and remove events, enter a JSON configuration in the regatta&apos;s Admin settings. Settings
        under <code>fsra</code> apply to both the sculling and sweep championships; settings under{' '}
        <code>{configKey}</code> apply only to this one. Example:
      </Typography>
      <Box
        component='pre'
        sx={{ p: 1, border: BORDER, borderRadius: 1, fontSize: 12, maxWidth: '100%', overflowX: 'auto' }}
      >
        {JSON.stringify(example, null, 2)}
      </Box>
      <Typography variant='body2'>
        Best boats counted per gender: overall {config.countedBoats.overall}, scholastic{' '}
        {config.countedBoats.scholastic}. Crews from teams not on this list{' '}
        {config.unknownTeams === 'club' ? 'score as clubs' : 'hold their place but do not score'}.
      </Typography>

      <Typography variant='h6'>Teams</Typography>
      <Box sx={{ overflowX: 'auto', maxWidth: '100%' }}>
        <Table size='small' sx={{ width: 'auto', border: BORDER }}>
          <TableHead>
            <TableRow>
              <HeaderCell>Team (CrewTimer name)</HeaderCell>
              <HeaderCell>Type</HeaderCell>
              <HeaderCell>Also matches</HeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {teams.map((t) => (
              <StyledTableRow key={t.name}>
                <TableCell>{t.name}</TableCell>
                <TableCell>{TEAM_TYPE_LABEL[t.type]}</TableCell>
                <TableCell>{(t.aliases ?? []).join(', ')}</TableCell>
              </StyledTableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      <Typography variant='h6'>Points by Place</Typography>
      <Box sx={{ overflowX: 'auto', maxWidth: '100%' }}>
        <Table size='small' sx={{ width: 'auto', border: BORDER }}>
          <TableHead>
            <TableRow>
              <HeaderCell>Place</HeaderCell>
              {config.events.map((e) => (
                <HeaderCell key={e.code} align='right' title={e.name}>
                  {e.code}
                </HeaderCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {Array.from({ length: maxPlaces }, (_, i) => (
              <StyledTableRow key={i}>
                <TableCell>{ordinal(i + 1)}</TableCell>
                {config.events.map((e) => (
                  <TableCell key={e.code} align='right'>
                    {e.points[i] ?? 0}
                  </TableCell>
                ))}
              </StyledTableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  );
};

// ─── Main viewer ──────────────────────────────────────────────────────────────

const FSRAPointsViewer: React.FC<{ points: FSRAPoints; configKey: string }> = ({ points, configKey }) => {
  const [tab, setTab] = useState(0);
  const { config } = points;
  return (
    <Stack alignItems='center' spacing={2} sx={{ width: '100%' }}>
      <Typography variant='h5'>{config.title}</Typography>
      {points.configErrors.map((err) => (
        <Alert key={err} severity='error'>
          {err}
        </Alert>
      ))}
      {points.unknownTeams.length > 0 && (
        <Alert severity='warning'>
          Teams not on the FSRA team list
          {config.unknownTeams === 'club' ? ' (scored as clubs)' : ' (not scored)'}: {points.unknownTeams.join(', ')}
        </Alert>
      )}
      {points.unmatchedEvents.length > 0 && (
        <Alert severity='warning'>Finals not matched to an FSRA event: {points.unmatchedEvents.join(', ')}</Alert>
      )}
      <Tabs value={tab} onChange={(_e, v) => setTab(v)}>
        <Tab label='Overall' />
        <Tab label='Scholastic' />
        <Tab label='Settings' />
      </Tabs>
      {tab === 0 && (
        <ReportView
          title={`${config.title} - Overall`}
          report={points.overall}
          countedBoats={config.countedBoats.overall}
          note='All crews are ranked together; places continue from Final A into Final B and C.'
        />
      )}
      {tab === 1 && (
        <ReportView
          title={`${config.title} - Scholastic`}
          report={points.scholastic}
          countedBoats={config.countedBoats.scholastic}
          note='Only scholastic crews are ranked, in the order they finished.'
        />
      )}
      {tab === 2 && <SettingsView points={points} configKey={configKey} />}
    </Stack>
  );
};

export const FSRAScullingPoints: React.FC<{ results: Results }> = ({ results }) => (
  <FSRAPointsViewer points={fsraScullingPointsCalc(results)} configKey='fsraSculling' />
);

export const FSRASweepPoints: React.FC<{ results: Results }> = ({ results }) => (
  <FSRAPointsViewer points={fsraSweepPointsCalc(results)} configKey='fsraSweep' />
);
