import React, { useEffect, useRef } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { offlineService } from './services/offline';
import { fcmService } from './services/fcm';
import { initCapacitorShell } from './services/capacitor';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PortalLanding from './pages/PortalLanding';
import Login from './pages/Login';
import Register from './pages/Register';
import PatientHome from './pages/PatientHome';
import PatientMedicines from './pages/PatientMedicines';
import CaregiverDashboard from './pages/CaregiverDashboard';
import CaregiverPatients from './pages/CaregiverPatients';
import CaregiverAnalytics from './pages/CaregiverAnalytics';
import CaregiverAlerts from './pages/CaregiverAlerts';
import Medicines from './pages/Medicines';
import Schedule from './pages/Schedule';
import Refills from './pages/Refills';
import AIAssistant from './pages/AIAssistant';
import PatientProfile from './pages/PatientProfile';
import CaregiverProfile from './pages/CaregiverProfile';

export default function App() {
  const { user, portal } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location.pathname);
  const portalRef = useRef(portal);

  locationRef.current = location.pathname;
  portalRef.current = portal;

  useEffect(() => {
    offlineService.init();
  }, []);

  useEffect(() => {
    return initCapacitorShell({
      getCurrentPath: () => locationRef.current,
      onNavigateBack: () => navigate(-1),
      onNotificationTap: () => {
        const target = portalRef.current === 'caregiver' ? '/caregiver/alerts' : '/patient';
        navigate(target);
      },
    });
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fcmService.registerDevice(user.id);
    }
  }, [user]);

  return (
    <Routes>
      {/* Root Portal Launcher */}
      <Route path="/" element={<PortalLanding />} />
      <Route path="/login" element={<Navigate to="/patient/login" replace />} />
      <Route path="/register" element={<Navigate to="/patient/register" replace />} />

      {/* Patient Auth */}
      <Route path="/patient/login" element={<Login portal="patient" />} />
      <Route path="/patient/register" element={<Register portal="patient" />} />

      {/* Caregiver Auth */}
      <Route path="/caregiver/login" element={<Login portal="caregiver" />} />
      <Route path="/caregiver/register" element={<Register portal="caregiver" />} />

      {/* Patient Portal Endpoints (/patient/*) */}
      <Route
        path="/patient/*"
        element={
          <ProtectedRoute requiredPortal="patient">
            <Layout>
              <Routes>
                <Route path="/" element={<PatientHome />} />
                <Route path="/medicines" element={<PatientMedicines />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/voice" element={<AIAssistant />} />
                <Route path="/profile" element={<PatientProfile />} />
                <Route path="*" element={<Navigate to="/patient" replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />

      {/* Caregiver Portal Endpoints (/caregiver/*) */}
      <Route
        path="/caregiver/*"
        element={
          <ProtectedRoute requiredPortal="caregiver">
            <Layout>
              <Routes>
                <Route path="/" element={<CaregiverDashboard />} />
                <Route path="/patients" element={<CaregiverPatients />} />
                <Route path="/medicines" element={<Medicines />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/analytics" element={<CaregiverAnalytics />} />
                <Route path="/refills" element={<Refills />} />
                <Route path="/alerts" element={<CaregiverAlerts />} />
                <Route path="/voice" element={<AIAssistant />} />
                <Route path="/profile" element={<CaregiverProfile />} />
                <Route path="*" element={<Navigate to="/caregiver" replace />} />
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
