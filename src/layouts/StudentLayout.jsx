import React from 'react';
import { Outlet } from 'react-router-dom';
import MobileSidebar from '../components/MobileSidebar';
import Navbar from '../components/Navbar';

export default function StudentLayout() {
  return (
    <div className="app-shell">
      <MobileSidebar role="student" />
      <div className="main-content">
        <Navbar title="Student Panel" />
        <Outlet />
      </div>
    </div>
  );
}
