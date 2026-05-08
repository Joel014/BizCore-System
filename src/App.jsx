import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Planta from './pages/Planta';
import Camion from './pages/Camion';
import Gastos from './pages/Gastos';
import Historial from './pages/Historial';
import Config from './pages/Config';
import Reportes from './pages/Reportes';
import Clientes from './pages/Clientes';
import Empleados from './pages/Empleados';
import Ruta from './pages/Ruta';
import Produccion from './pages/Produccion';
import Perfil from './pages/Perfil';
import Proveedores from './pages/Proveedores';
import Inventario from './pages/Inventario';
import SuperAdmin from './pages/SuperAdmin';
import Subscription from './pages/Subscription';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import Onboarding from './pages/Onboarding';
import TermsOfService from './pages/TermsOfService';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Landing from './pages/Landing';

import { DataProvider } from './context/DataContext';

// Dynamically redirects to the best available home page based on permissions
const IndexRedirect = () => {
    const { hasPermission, isSuperAdmin, currentUser, userMetadata, businessId } = useAuth();
    
    // If NOT logged in, show the Landing Page
    if (!currentUser) return <Landing />;
    
    // 1. Email Verification Check (Bypass - Removed requirement as requested)
    // if (!currentUser.emailVerified && !isWhiteListed) return <Navigate to="/verify-email" replace />;
    
    // 2. Business Setup Check (except for the master superadmin account)
    if (!isSuperAdmin && (!businessId || businessId === 'default')) {
        return <Navigate to="/onboarding" replace />;
    }

    if (isSuperAdmin) return <Navigate to="/dashboard" replace />;
    
    if (hasPermission('dashboard')) return <Navigate to="/dashboard" replace />;
    if (hasPermission('camion')) return <Navigate to="/camion" replace />;
    if (hasPermission('planta')) return <Navigate to="/planta" replace />;
    if (hasPermission('ruta')) return <Navigate to="/ruta" replace />;
    
    return <Navigate to="/perfil" replace />;
};

const ProtectedRoute = ({ children, permission, superOnly }) => {
    const { currentUser, hasPermission, isSuperAdmin, businessId } = useAuth();
    
    if (!currentUser) return <Navigate to="/login" />;
    
    // 1. Force verification (Bypass - Removed requirement as requested)
    // if (!currentUser.emailVerified && !isWhiteListed) return <Navigate to="/verify-email" />;
    
    // 2. Force onboarding if no business, except for Master SuperAdmin
    if (!isSuperAdmin && (!businessId || businessId === 'default')) {
        return <Navigate to="/onboarding" />;
    }
    
    if (superOnly && !isSuperAdmin) {
        return <Navigate to="/" />; 
    }

    if (permission && !hasPermission(permission)) {
        return <Navigate to="/" />; 
    }

    return children;
};

function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/" element={<IndexRedirect />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />

            <Route path="/*" element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="/dashboard" element={<ProtectedRoute permission="dashboard"><Dashboard /></ProtectedRoute>} />
                    
                    <Route path="/planta" element={<ProtectedRoute permission="planta"><Planta /></ProtectedRoute>} />
                    <Route path="/camion" element={<ProtectedRoute permission="camion"><Camion /></ProtectedRoute>} />
                    <Route path="/gastos" element={<ProtectedRoute permission="gastos"><Gastos /></ProtectedRoute>} />
                    <Route path="/inventario" element={<ProtectedRoute permission="inventario"><Inventario /></ProtectedRoute>} />
                    <Route path="/clientes" element={<ProtectedRoute permission="clientes"><Clientes /></ProtectedRoute>} />
                    
                    {/* Admin/Owner Only Routes */}
                    <Route path="/config" element={<ProtectedRoute permission="dashboard"><Config /></ProtectedRoute>} />
                    <Route path="/reportes" element={<ProtectedRoute permission="reportes"><Reportes /></ProtectedRoute>} />
                    <Route path="/empleados" element={<ProtectedRoute permission="empleados"><Empleados /></ProtectedRoute>} />
                    <Route path="/ruta" element={<ProtectedRoute permission="ruta"><Ruta /></ProtectedRoute>} />
                    <Route path="/produccion" element={<ProtectedRoute permission="produccion"><Produccion /></ProtectedRoute>} />
                    <Route path="/proveedores" element={<ProtectedRoute permission="proveedores"><Proveedores /></ProtectedRoute>} />
                    <Route path="/historial" element={<ProtectedRoute permission="historial"><Historial /></ProtectedRoute>} />
                    
                    {/* SuperAdmin Only */}
                    <Route path="/superadmin" element={<ProtectedRoute superOnly><SuperAdmin /></ProtectedRoute>} />

                    <Route path="/perfil" element={<Perfil />} />
                    <Route path="/subscription" element={<Subscription />} />
                    <Route path="*" element={<div>404 Not Found</div>} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            } />
          </Routes>
        </Router>
      </DataProvider>
    </AuthProvider>
  );
}

export default App;
