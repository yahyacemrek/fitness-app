import { useEffect } from 'react';
import { NavLink, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import Icon from './components/Icon';
import Dashboard from './pages/Dashboard';
import Workouts from './pages/Workouts';
import Nutrition from './pages/Nutrition';
import Body from './pages/Body';
import Settings from './pages/Settings';

const tabs = [
  { to: '/', label: 'Bugün', icon: 'home', end: true },
  { to: '/antrenman', label: 'Antrenman', icon: 'dumbbell' },
  { to: '/beslenme', label: 'Beslenme', icon: 'food' },
  { to: '/vucut', label: 'Vücut', icon: 'scale' },
];

/** Sayfa değişince en üste dön (telefonda önceki sayfanın kaydırması kalmasın) */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/antrenman/*" element={<Workouts />} />
        {/* Eski adresler: kilo artık Vücut sekmesinde */}
        <Route path="/beslenme/kilo" element={<Navigate to="/vucut/kilo" replace />} />
        <Route path="/kilo" element={<Navigate to="/vucut/kilo" replace />} />
        <Route path="/beslenme/*" element={<Nutrition />} />
        <Route path="/vucut/*" element={<Body />} />
        <Route path="/ayarlar" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {/* Telefonda alt çubuk; bilgisayarda (900px+) sol menü, marka ve Ayarlar bağlantısıyla */}
      <div className="tabbar">
        <div className="brand">
          <Icon name="dumbbell" />
          FitTakip
        </div>
        <nav>
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'active' : undefined)}>
              <Icon name={t.icon} />
              <span>{t.label}</span>
            </NavLink>
          ))}
          <NavLink to="/ayarlar" className={({ isActive }) => 'side-only' + (isActive ? ' active' : '')}>
            <Icon name="settings" />
            <span>Ayarlar</span>
          </NavLink>
        </nav>
      </div>
    </>
  );
}
