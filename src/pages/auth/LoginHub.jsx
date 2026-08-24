import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  SparkIcon, StudentsIcon, TeachersIcon, SettingsIcon, ChevronRightIcon, HomeIcon,
} from '../../components/icons/Icons';
import SparkEdgeBadge from '../../components/SparkEdgeBadge';

const PORTALS = [
  {
    key: 'student',
    icon: StudentsIcon,
    title: 'Student Portal',
    desc: 'View your profile, fee status, published results and download your marksheet or certificates.',
  },
  {
    key: 'teacher',
    icon: TeachersIcon,
    title: 'Teacher Portal',
    desc: 'Manage your classes, mark attendance, enter and publish results, and post announcements.',
  },
  {
    key: 'staff',
    icon: SettingsIcon,
    title: 'Owner / Staff / Admin Portal',
    desc: 'Full control — admissions, classes, fees, transport, results, certificates and settings.',
  },
];

export default function LoginHub() {
  const navigate = useNavigate();
  return (
    <div className="login-hub">
      <Link to="/" className="back-home-btn">
        <HomeIcon size={15} /> Back to Home
      </Link>
      <div className="login-hub-brand">
        <img src="/sparkedge-logo.svg" alt="SparkEdge logo" />
        <div>
          <strong>School ERP</strong>
          <span>Powered by SparkEdge</span>
        </div>
      </div>
      <h1>Welcome back</h1>
      <p className="subtitle">Choose your portal to sign in. Each portal is a dedicated, secure login for your role.</p>

      <div className="portal-grid">
        {PORTALS.map((p) => (
          <div key={p.key} className={`portal-card ${p.key}`} onClick={() => navigate(`/login/${p.key}`)}>
            <div className="portal-icon"><p.icon size={22} /></div>
            <h3>{p.title}</h3>
            <p>{p.desc}</p>
            <span className="portal-cta">Continue <ChevronRightIcon size={14} /></span>
          </div>
        ))}
      </div>

      <div className="login-hub-footer">
        <SparkIcon size={13} /> ERP powered by <SparkEdgeBadge />
      </div>
    </div>
  );
}
