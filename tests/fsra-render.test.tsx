import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Results } from 'crewtimer-common';
import { FSRAScullingPoints, FSRASweepPoints } from '../src/components/FSRAPoints';
import scullingResults from './data/fsra-sculling-2026-results.json';
import sweepResults from './data/fsra-sweep-2026-results.json';

describe('FSRA viewers render', () => {
  it('sculling: overall, scholastic and settings tabs', () => {
    render(<FSRAScullingPoints results={scullingResults as unknown as Results} />);
    expect(screen.getByText('FSRA Sculling Championship - Overall')).toBeTruthy();
    expect(screen.getAllByText('267').length).toBeGreaterThan(0); // Sarasota Crew overall total

    fireEvent.click(screen.getByRole('tab', { name: 'Scholastic' }));
    expect(screen.getByText('FSRA Sculling Championship - Scholastic')).toBeTruthy();
    expect(screen.getAllByText('194').length).toBeGreaterThan(0); // The Bolles School scholastic total

    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByText('Points by Place')).toBeTruthy();
  });

  it('sweep: overall and scholastic tabs', () => {
    render(<FSRASweepPoints results={sweepResults as unknown as Results} />);
    expect(screen.getByText('FSRA Sweep Championship - Overall')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Scholastic' }));
    expect(screen.getByText('FSRA Sweep Championship - Scholastic')).toBeTruthy();
  });
});
