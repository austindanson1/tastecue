import { createRoot } from 'react-dom/client';
import './style.css';
import './sheets.css';
import { Study } from './study.jsx';

createRoot(document.getElementById('root')).render(
  <main className="tc-standalone">
    <Study />
  </main>,
);
