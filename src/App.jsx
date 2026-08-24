import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { homeRouteForRole } from './utils/roles';
import ProtectedRoute from './routes/ProtectedRoute';

import LoginHub from './pages/auth/LoginHub';
import PortalLogin from './pages/auth/PortalLogin';
import Unauthorized from './pages/auth/Unauthorized';

import OwnerLayout from './layouts/OwnerLayout';
import TeacherLayout from './layouts/TeacherLayout';
import StudentLayout from './layouts/StudentLayout';

import OwnerDashboard from './pages/owner/Dashboard';
import Admissions from './pages/owner/Admissions';
import Students from './pages/owner/Students';
import Teachers from './pages/owner/Teachers';
import Classes from './pages/owner/Classes';
import FeeManagement from './pages/owner/FeeManagement';
import TransportManagement from './pages/owner/TransportManagement';
import ResultsAdmin from './pages/owner/Results';
import AnnouncementsAdmin from './pages/owner/Announcements';
import Certificates from './pages/owner/Certificates';
import SettingsPage from './pages/owner/Settings';
import Permissions from './pages/owner/Permissions';
import Downloads from './pages/owner/Downloads';
import AttendanceOverview from './pages/owner/AttendanceOverview';
import OwnerMessages from './pages/owner/Messages';
import OwnerBlogs from './pages/owner/Blogs';
import OwnerGallery from './pages/owner/Gallery';

import TeacherDashboard from './pages/teacher/Dashboard';
import MyClasses from './pages/teacher/MyClasses';
import Attendance from './pages/teacher/Attendance';
import EnterResults from './pages/teacher/EnterResults';
import TeacherAnnouncements from './pages/teacher/Announcements';
import TeacherMessages from './pages/teacher/Messages';
import TeacherCertificates from './pages/teacher/Certificates';

import StudentDashboard from './pages/student/Dashboard';
import MyProfile from './pages/student/MyProfile';
import FeeStatus from './pages/student/FeeStatus';
import StudentResults from './pages/student/Results';
import StudentCertificates from './pages/student/Certificates';
import StudentTransport from './pages/student/Transport';
import Notices from './pages/student/Notices';
import StudentMessages from './pages/student/Messages';

import Guide from './pages/shared/Guide';
import PayLink from './pages/public/PayLink';

// Public marketing website — SEO-indexable pages, visible to everyone,
// with its own layout/theme distinct from the ERP dashboard.
import PublicLayout from './layouts/PublicLayout';
import Home from './pages/public/Home';
import About from './pages/public/About';
import Admission from './pages/public/Admission';
import Fee from './pages/public/Fee';
import Notice from './pages/public/Notice';
import Contact from './pages/public/Contact';
import Privacy from './pages/public/Privacy';
import Terms from './pages/public/Terms';
import Gallery from './pages/public/Gallery';
import PrincipalDesk from './pages/public/PrincipalDesk';
import PublicBlogs from './pages/public/Blogs';
import PublicBlogPost from './pages/public/BlogPost';
import PublicNotFound from './pages/public/PublicNotFound';

function RoleRedirect() {
  const { currentUser, role, loading } = useAuth();
  if (loading) return null;
  if (!currentUser) return <Navigate to="/login" replace />;
  return <Navigate to={homeRouteForRole(role)} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public marketing website — this is now the site's home page,
          fully SEO-indexable and visible to everyone without logging in. */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/admission" element={<Admission />} />
        <Route path="/fee" element={<Fee />} />
        <Route path="/notice" element={<Notice />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/blogs" element={<PublicBlogs />} />
        <Route path="/blogs/:slug" element={<PublicBlogPost />} />
        <Route path="/principal-desk" element={<PrincipalDesk />} />
        {/* Alias for the common alternate spelling */}
        <Route path="/principle-desk" element={<PrincipalDesk />} />
      </Route>

      {/* Old "/" behavior (send a signed-in user to their dashboard, or an
          anonymous visitor to /login) — moved here so it still works as a
          direct link, now that "/" is the public homepage instead. */}
      <Route path="/dashboard" element={<RoleRedirect />} />

      <Route path="/login" element={<LoginHub />} />
      <Route path="/login/:portal" element={<PortalLogin />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
      {/* Fully public — no login required. See pages/public/PayLink.jsx */}
      <Route path="/pay/:token" element={<PayLink />} />

      {/* Owner / Admin */}
      <Route element={<ProtectedRoute allowedRoles={['owner', 'admin']} />}>
        <Route element={<OwnerLayout />}>
          <Route path="/owner/dashboard" element={<OwnerDashboard />} />
          <Route path="/owner/admissions" element={<Admissions />} />
          <Route path="/owner/students" element={<Students />} />
          <Route path="/owner/teachers" element={<Teachers />} />
          <Route path="/owner/classes" element={<Classes />} />
          <Route path="/owner/fees" element={<FeeManagement />} />
          <Route path="/owner/transport" element={<TransportManagement />} />
          <Route path="/owner/results" element={<ResultsAdmin />} />
          <Route path="/owner/announcements" element={<AnnouncementsAdmin />} />
          <Route path="/owner/certificates" element={<Certificates />} />
          <Route path="/owner/attendance" element={<AttendanceOverview />} />
          <Route path="/owner/messages" element={<OwnerMessages />} />
          <Route path="/owner/blogs" element={<OwnerBlogs />} />
          <Route path="/owner/gallery" element={<OwnerGallery />} />
          <Route path="/owner/downloads" element={<Downloads />} />
          <Route path="/owner/permissions" element={<Permissions />} />
          <Route path="/owner/settings" element={<SettingsPage />} />
          <Route path="/owner/guide" element={<Guide />} />
        </Route>
      </Route>

      {/* Teacher */}
      <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
        <Route element={<TeacherLayout />}>
          <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
          <Route path="/teacher/classes" element={<MyClasses />} />
          <Route path="/teacher/attendance" element={<Attendance />} />
          <Route path="/teacher/results" element={<EnterResults />} />
          <Route path="/teacher/announcements" element={<TeacherAnnouncements />} />
          <Route path="/teacher/certificates" element={<TeacherCertificates />} />
          <Route path="/teacher/messages" element={<TeacherMessages />} />
          {/* Off by default — each of these pages self-gates on the matching
              Staff Permissions permission (see Sidebar.jsx), same owner/admin
              page components reused as-is so a teacher granted, say, "Manage
              fees" gets the exact same Fee Management page an admin would. */}
          <Route path="/teacher/admissions" element={<Admissions />} />
          <Route path="/teacher/students" element={<Students />} />
          <Route path="/teacher/manage-teachers" element={<Teachers />} />
          <Route path="/teacher/manage-classes" element={<Classes />} />
          <Route path="/teacher/exams" element={<ResultsAdmin />} />
          <Route path="/teacher/fees" element={<FeeManagement />} />
          <Route path="/teacher/transport" element={<TransportManagement />} />
          <Route path="/teacher/downloads" element={<Downloads />} />
          <Route path="/teacher/guide" element={<Guide />} />
        </Route>
      </Route>

      {/* Student */}
      <Route element={<ProtectedRoute allowedRoles={['student']} />}>
        <Route element={<StudentLayout />}>
          <Route path="/student/dashboard" element={<StudentDashboard />} />
          <Route path="/student/profile" element={<MyProfile />} />
          <Route path="/student/fees" element={<FeeStatus />} />
          <Route path="/student/results" element={<StudentResults />} />
          <Route path="/student/certificates" element={<StudentCertificates />} />
          <Route path="/student/transport" element={<StudentTransport />} />
          <Route path="/student/notices" element={<Notices />} />
          <Route path="/student/messages" element={<StudentMessages />} />
          <Route path="/student/guide" element={<Guide />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<PublicNotFound />} />
      </Route>
    </Routes>
  );
}
