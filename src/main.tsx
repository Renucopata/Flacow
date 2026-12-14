import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app.tsx';
import { persistOptions, queryClient } from './lib/data.ts';
import './styles.css';
import { Toaster } from './ui/toast.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <BrowserRouter>
        <App />
        <Toaster />
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
);
