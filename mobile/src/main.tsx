import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Providers } from './state';
import './styles.css';

// iOS only applies :active (the press effects) when the page listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Providers>
      <App />
    </Providers>
  </StrictMode>,
);
