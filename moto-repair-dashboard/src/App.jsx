import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import MotorcycleList from './pages/MotorcycleList';
import MotorcycleRegister from './pages/MotorcycleRegister';
import MotorcycleDetail from './pages/MotorcycleDetail';
import RepairStart from './pages/RepairStart';
import ConsumableSummary from './pages/ConsumableSummary';
import Reservations from './pages/Reservations';
import QrCodes from './pages/QrCodes';
import Settings from './pages/Settings';
import RepairsReport from './pages/RepairsReport';
import QrScan from './pages/QrScan';
import RepairStatus from './pages/RepairStatus';

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/motorcycles" replace />} />
          <Route path="/motorcycles" element={<MotorcycleList />} />
          <Route path="/motorcycles/register" element={<MotorcycleRegister />} />
          <Route path="/motorcycles/:id" element={<MotorcycleDetail />} />
          <Route path="/repairs/start/:id" element={<RepairStart />} />
          <Route path="/consumables" element={<ConsumableSummary />} />
          <Route path="/repairs-report" element={<RepairsReport />} />
          <Route path="/scan" element={<QrScan />} />
          <Route path="/repair-status" element={<RepairStatus />} />
          <Route path="/reservations" element={<Reservations />} />
          <Route path="/qr-codes" element={<QrCodes />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
