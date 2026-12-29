import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { Protecao } from './components/Protecao';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Protecao parte="o CitInsight">
      <App />
    </Protecao>
  </StrictMode>
);
