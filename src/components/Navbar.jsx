import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { LogoutIcon, SparkIcon } from './icons/Icons';
import SparkEdgeBadge from './SparkEdgeBadge';

export default function Navbar({ title }) {
  const { profile, role, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login');
  };

  const name = profile?.name || 'User';
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="navbar">
      <div>
        <h1>{title}</h1>
        <div className="navbar-sub">
          <span className="powered-tag"><SparkIcon size={12} /> ERP powered by <SparkEdgeBadge /></span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="user-chip">
          <span className="avatar">{initials || 'U'}</span>
          {name}
          <span className="role-pill">{role}</span>
        </span>
        <button className="btn secondary" onClick={handleLogout}>
          <LogoutIcon size={15} /> Logout
        </button>
      </div>
    </div>
  );
}
