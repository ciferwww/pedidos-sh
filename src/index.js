import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import Admin from './Admin.jsx';
import reportWebVitals from './reportWebVitals';

const SuperAdmin = lazy(() => import('./SuperAdmin.jsx'));

const normalizePath = (p = '') => {
  const s = String(p).trim().replace(/\/+$/, '');
  if (!s) return '/';
  return s.startsWith('/') ? s : `/${s}`;
};

// Ruta privada configurable vía entorno (no existe ruta pública /superadmin)
const rawSaRoute = (process.env.REACT_APP_SA_ROUTE || '').trim();
const SA_ROUTE = rawSaRoute ? normalizePath(rawSaRoute) : '';

function Router() {
  const path = normalizePath(window.location.pathname);
  if (path === '/admin') return <Admin />;
  if (SA_ROUTE && SA_ROUTE !== '/' && SA_ROUTE !== '/admin' && SA_ROUTE !== '/superadmin' && path === SA_ROUTE) {
    return (
      <Suspense fallback={null}>
        <SuperAdmin />
      </Suspense>
    );
  }
  return <App />;
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
);

reportWebVitals();
