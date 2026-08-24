import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';

/**
 * Wrap routes that require authentication.
 * Pass `allowedRoles` (array) to also restrict by role.
 * Usage: <Route element={<ProtectedRoute allowedRoles={['owner','admin']} />}>...</Route>
 */
export default function ProtectedRoute({ allowedRoles }) {
  const { currentUser, role, loading } = useAuth();

  if (loading) return <Loader fullScreen label="Checking session..." />;

  if (!currentUser) return <Navigate to="/login" replace />;

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}
