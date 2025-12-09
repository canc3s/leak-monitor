import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import ModernLayout from './components/ModernLayout';
import Dashboard from './components/Dashboard';
import Rules from './pages/Rules';
import Settings from './pages/Settings';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<ModernLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="rules" element={<Rules />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
