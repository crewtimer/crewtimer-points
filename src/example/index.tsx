import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ExampleTheme } from './ExampleTheme';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(
  <React.StrictMode>
    <ExampleTheme>
      <App />
    </ExampleTheme>
  </React.StrictMode>,
);
