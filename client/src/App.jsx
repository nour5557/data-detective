// Plan du site : chaque URL correspond à une page.
import { Routes, Route } from 'react-router';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import StartVerification from './pages/StartVerification.jsx';
import Investigation from './pages/Investigation.jsx';
import History from './pages/History.jsx';
import Sources from './pages/Sources.jsx';
import Method from './pages/Method.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="verifier/:tourId" element={<StartVerification />} />
        <Route path="enquete/:verificationId" element={<Investigation />} />
        <Route path="historique" element={<History />} />
        <Route path="sources" element={<Sources />} />
        <Route path="sources/:tourId" element={<Sources />} />
        <Route path="methode" element={<Method />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
