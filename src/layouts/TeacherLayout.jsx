import React from 'react';
import { Outlet } from 'react-router-dom';
import MobileSidebar from '../components/MobileSidebar';
import Navbar from '../components/Navbar';

export default function TeacherLayout() {
  return (
    <div className="app-shell">
      <MobileSidebar role="teacher" />
      <div className="main-content">
        <Navbar title="Teacher Panel" />
        <Outlet />
      </div>
    </div>
  );
}
