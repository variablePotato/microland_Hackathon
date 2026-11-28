import React, { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { offlineService } from './services/offline';
import { fcmService } from './services/fcm';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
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
              </Routes>
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
