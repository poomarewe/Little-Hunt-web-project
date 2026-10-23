import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@fontsource-variable/cormorant-garamond';
import './styles.css';

if (window.location.pathname === '/') {
  window.location.replace(`/home${window.location.search}${window.location.hash}`);
} else {
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
