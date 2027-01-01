import React, { PropsWithChildren } from 'react';
import { CssBaseline, FormControl, InputLabel, MenuItem, Select, useMediaQuery } from '@mui/material';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { UseDatum } from 'react-usedatum';

type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'themeMode';
const stored = localStorage.getItem(STORAGE_KEY);
const [useThemeMode] = UseDatum<ThemeMode>(stored === 'light' || stored === 'dark' ? stored : 'system', (mode) =>
  localStorage.setItem(STORAGE_KEY, mode),
);

const lightTheme = createTheme();

/** Matches the dark palette of the CrewTimer web sites, where the points viewers are shown. */
const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#7DB4F5' },
    secondary: { main: '#7DB4F5' },
    error: { main: '#FF6B70' },
    warning: { main: '#F5A524' },
    success: { main: '#3DD68C' },
    divider: '#262E37',
    background: { default: '#0E1114', paper: '#151A1F' },
  },
});

/** Apply the theme chosen with SelectTheme. */
export const ExampleTheme: React.FC<PropsWithChildren> = ({ children }) => {
  const [themeMode] = useThemeMode();
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const dark = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  return (
    <ThemeProvider theme={dark ? darkTheme : lightTheme}>
      <CssBaseline enableColorScheme />
      {children}
    </ThemeProvider>
  );
};

export const SelectTheme: React.FC = () => {
  const [themeMode, setThemeMode] = useThemeMode();
  return (
    <FormControl sx={{ minWidth: 120 }}>
      <InputLabel id='theme-label'>Theme</InputLabel>
      <Select
        id='theme'
        size='small'
        labelId='theme-label'
        value={themeMode}
        label='Theme'
        onChange={(event) => setThemeMode(event.target.value as ThemeMode)}
      >
        <MenuItem value='system'>System</MenuItem>
        <MenuItem value='light'>Light</MenuItem>
        <MenuItem value='dark'>Dark</MenuItem>
      </Select>
    </FormControl>
  );
};
