import React from 'react';
import { Outlet } from 'react-router-dom';
import MobileSidebar from '../components/MobileSidebar';
import Navbar from '../components/Navbar';

export default function OwnerLayout() {
  return (
    <div className="app-shell">
      <MobileSidebar role="owner" />
      <div className="main-content">
        <Navbar title="Owner / Admin Panel" />
        <Outlet />
      </div>
    </div>
  );
}
