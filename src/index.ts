import React from 'react';
import { Results } from 'crewtimer-common';
import { SimpleTeamPoints } from './components/SimpleTeamPoints';
import {
  BarnesPointsTraditional,
  BarnesFullWeighted,
  BarnesSimpleWeighted,
  MSRAChampionshipPoints,
} from './components/BarnesPoints';
import { ACANationalsPoints, ACAPoints } from './components/ACATeamPoints';
import { FIRAPointsTraditional } from './components/FIRAPoints';
import { HebdaPoints, WyHiPoints } from './components/WyandottePoints';
import { SprintsPointsTraditional } from './components/SprintsPoints';
import { StarsAndStripesPoints } from './components/StarsAndStripesPoints';
import { HRAPoints } from './components/HRAPoints';
import { FSRAScullingPoints, FSRASweepPoints } from './components/FSRAPoints';

export interface PointsViewerInfo {
  name: string; /// User presentable string
  key: string; /// key used for selection storage.  Do not change after initial deployment.
  ui: React.FC<{ results: Results }>; /// A react component to render results
}

/**
 * A list of points viewers.
 */
export const PointsViewers: PointsViewerInfo[] = [
  {
    name: 'ACA Regatta',
    key: 'ACA',
    ui: ACAPoints,
  },
  {
    name: 'ACA National Championships',
    key: 'ACANat',
    ui: ACANationalsPoints,
  },
  {
    name: 'Mitten Series (Barnes System)',
    key: 'BarnesFullWeighted',
    ui: BarnesFullWeighted,
  },
  {
    name: 'Midwest Scholastic Championship',
    key: 'MSRAChampionshipPoints',
    ui: MSRAChampionshipPoints,
  },
  {
    name: 'Michigan States Scholastic Championship (Barnes System)',
    key: 'BarnesSimpleWeighted',
    ui: BarnesSimpleWeighted,
  },
  {
    name: 'Barnes System',
    key: 'BarnesTraditional',
    ui: BarnesPointsTraditional,
  },
  {
    name: 'Basic Points',
    key: 'Basic',
    ui: SimpleTeamPoints,
  },
  {
    name: 'FIRA Points Traditional (Mitchell System)',
    key: 'FIRATraditional',
    ui: FIRAPointsTraditional,
  },
  {
    name: 'Hebda Cup',
    key: 'HebdaPoints',
    ui: HebdaPoints,
  },
  {
    name: 'Wy-Hi Regatta',
    key: 'WyHiPoints',
    ui: WyHiPoints,
  },
  {
    name: 'Chicago Sprints',
    key: 'SprintsPoints',
    ui: SprintsPointsTraditional,
  },
  {
    name: 'Stars and Stripes Regatta Points',
    key: 'StarsAndStripesPoints',
    ui: StarsAndStripesPoints,
  },
  {
    name: 'HRA Masters Points Series',
    key: 'HRAPoints',
    ui: HRAPoints,
  },
  {
    name: 'FSRA Sculling Championship',
    key: 'FSRASculling',
    ui: FSRAScullingPoints,
  },
  {
    name: 'FSRA Sweep Championship',
    key: 'FSRASweep',
    ui: FSRASweepPoints,
  },
].sort((a, b) => a.name.localeCompare(b.name));
