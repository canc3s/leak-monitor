import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nContext';
import { ToastProvider } from './components/ui/Toast';
import ModernLayout from './components/ModernLayout';
import Dashboard from './components/Dashboard';
import Rules from './pages/Rules';
import Organizations from './pages/Organizations';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';
import Allowlists from './pages/Allowlists';

import Findings from './pages/Findings';
import Validators from './pages/Validators';
import ValidationResults from './pages/ValidationResults';

function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <Router>
          <Routes>
            <Route path="/" element={<ModernLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="rules" element={<Rules />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="/alerts" element={<Alerts />} />
              <Route path="settings" element={<Settings />} />
              <Route path="/allowlists" element={<Allowlists />} />
              <Route path="findings" element={<Findings />} />
              <Route path="validators" element={<Validators />} />
              <Route path="validations" element={<ValidationResults />} />
            </Route>
          </Routes>
        </Router>
      </ToastProvider>
    </I18nProvider>
  );
}

export default App;
