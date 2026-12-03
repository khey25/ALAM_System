import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { ToastProvider } from './components/Toast';
import PageTransition from './components/PageTransition';
import ScrollToTopButton from './components/ScrollToTopButton';
import Login from './pages/Login';
import SetPassword from './pages/SetPassword';
import LostItems from './pages/LostItems';
import FoundItems from './pages/FoundItems';
import Support from './pages/Support';
import Reports from './pages/Reports';
import Account from './pages/Account';
import History from './pages/History';
import Logs from './pages/Logs';
import MyReports from './pages/MyReports';
import Archived from './pages/Archived';

const AUTH_ROLES = ['ADMIN', 'STUDENT', 'STAFF'];
const ADMIN_ONLY = ['ADMIN'];
const MEMBER_ROLES = ['STUDENT', 'STAFF'];

function App() {
  return (
    <Router>
      <ToastProvider>
        <Navbar />
        <PageTransition>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/" element={<Login />} />
            <Route path="/set-password" element={<SetPassword />} />

            {/* Guest + Authenticated Routes */}
            <Route
              path="/lost"
              element={
                <ProtectedRoute allowGuest>
                  <LostItems />
                </ProtectedRoute>
              }
            />
            <Route
              path="/found"
              element={
                <ProtectedRoute allowGuest>
                  <FoundItems />
                </ProtectedRoute>
              }
            />

            {/* Authenticated Users Only (Students, Staff, Admins) */}
            <Route
              path="/support"
              element={
                <ProtectedRoute allowedRoles={AUTH_ROLES}>
                  <Support />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account"
              element={
                <ProtectedRoute allowedRoles={AUTH_ROLES}>
                  <Account />
                </ProtectedRoute>
              }
            />

            <Route
              path="/my-reports"
              element={
                <ProtectedRoute allowedRoles={MEMBER_ROLES}>
                  <MyReports />
                </ProtectedRoute>
              }
            />

            {/* Strictly Admin-Only Routes */}
            <Route
              path="/archived"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <Archived />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ProtectedRoute allowedRoles={AUTH_ROLES}>
                  <History />
                </ProtectedRoute>
              }
            />
            <Route
              path="/logs"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ONLY}>
                  <Logs />
                </ProtectedRoute>
              }
            />

            {/* Fallback for any unknown URL */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageTransition>
        <ScrollToTopButton />
      </ToastProvider>
    </Router>
  );
}

export default App;
