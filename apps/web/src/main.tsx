import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';

import { loadPersistedState } from '@/app/persistence';
import { createAppStore } from '@/app/store';

import { App } from './App';

import './shared/design-system/theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={createAppStore(loadPersistedState())}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </StrictMode>,
);
