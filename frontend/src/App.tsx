import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ModernLayout from './components/ModernLayout';
import Dashboard from './components/Dashboard';
import Rules from './pages/Rules';
import Organizations from './pages/Organizations';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';

import Findings from './pages/Findings';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<ModernLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="rules" element={<Rules />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="settings" element={<Settings />} />
          <Route path="findings" element={<Findings />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
