import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './grid.css';
import App from './App';
import './ui/clear.css';
import { startInstall } from './share/install';

startInstall();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
