import React, { useEffect } from 'react';
<<<<<<< HEAD
import { Routes, Route, Navigate } from 'react-router-dom';
=======
import { Routes, Route } from 'react-router-dom';
>>>>>>> origin/production
import { useAuth } from './contexts/AuthContext';
import { offlineService } from './services/offline';
import { fcmService } from './services/fcm';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
<<<<<<< HEAD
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
=======
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Medicines from './pages/Medicines';
import Schedule from './pages/Schedule';
import History from './pages/History';
import Refills from './pages/Refills';
import AIAssistant from './pages/AIAssistant';
import Profile from './pages/Profile';
import CaregiverLink from './pages/CaregiverLink';
>>>>>>> origin/production

export default function App() {
  const { user } = useAuth();

  useEffect(() => {
    offlineService.init();
  }, []);

  useEffect(() => {
    if (user) {
      fcmService.registerDevice(user.id);
    }
  }, [user]);

  return (
    <Routes>
<<<<<<< HEAD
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
=======
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/medicines" element={<Medicines />} />
                <Route path="/schedule" element={<Schedule />} />
                <Route path="/history" element={<History />} />
                <Route path="/refills" element={<Refills />} />
                <Route path="/ai-assistant" element={<AIAssistant />} />
                <Route path="/caregiver" element={<CaregiverLink />} />
                <Route path="/profile" element={<Profile />} />
>>>>>>> origin/production
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />
<<<<<<< HEAD

      <Route path="*" element={<Navigate to="/" replace />} />
=======
>>>>>>> origin/production
    </Routes>
  );
}
