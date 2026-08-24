import React, { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { auth } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { homeRouteForRole, portalForRole } from '../../utils/roles';
import { SCHOOL_NAME, SCHOOL_EMAIL } from '../../utils/constants';
import { Api } from '../../services/api';
import {
  SparkIcon, LockIcon, StudentsIcon, TeachersIcon, SettingsIcon, ChevronRightIcon, HomeIcon, MailIcon,
} from '../../components/icons/Icons';
import SparkEdgeBadge from '../../components/SparkEdgeBadge';

const PORTAL_CONFIG = {
  student: {
    theme: 'theme-student',
    icon: StudentsIcon,
    tag: 'Student Portal',
    heading: 'Sign in to your Student Portal',
    sub: 'View your results, download your marksheet & certificates, and check your fee status.',
  },
  teacher: {
    theme: 'theme-teacher',
    icon: TeachersIcon,
    tag: 'Teacher Portal',
    heading: 'Sign in to your Teacher Portal',
    sub: 'Manage classes, attendance, results and announcements.',
  },
  staff: {
    theme: 'theme-staff',
    icon: SettingsIcon,
    tag: 'Owner / Staff / Admin Portal',
    heading: 'Sign in to the Staff Portal',
    sub: 'Full administrative access to the school ERP.',
  },
};

export default function PortalLogin() {
  const { portal } = useParams(); // 'student' | 'teacher' | 'staff'
  const cfg = PORTAL_CONFIG[portal] || PORTAL_CONFIG.student;
  const { login, resetPassword } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(email, password);
      // Verify the signed-in account actually belongs to this portal —
      // e.g. a teacher shouldn't be able to sign in on the Student Portal.
      const tokenResult = await auth.currentUser.getIdTokenResult(true);
      const actualRole = tokenResult.claims.role;
      const actualPortal = portalForRole(actualRole);

      if (actualPortal !== portal) {
        await auth.signOut();
        toast.error(
          `This account isn't a ${cfg.tag}. ${actualPortal ? `Please use the correct login portal.` : 'Contact your administrator.'}`
        );
        if (actualPortal) navigate(`/login/${actualPortal}`);
        return;
      }

      toast.success('Welcome back!');
      navigate(homeRouteForRole(actualRole));
    } catch (err) {
      toast.error((err.message || 'Login failed').replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async () => {
    const trimmed = email.trim();
    if (!trimmed) return toast.error('Enter your email first');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return toast.error('Enter a valid email address');
    if (resetBusy) return; // guards accidental double-clicks while a request is already in flight

    setResetBusy(true);
    setResetSent(false);
    try {
      // Try the custom-branded email first (real "Reset Your Password"
      // button, sent from a verified domain so it's far less likely to
      // land in spam — see PASSWORD_RESET_EMAIL.md). If that provider
      // isn't connected yet, this cleanly falls back to Firebase's own
      // reset email so "Forgot password" always works either way.
      const result = await Api.sendPasswordReset({
        email: trimmed,
        schoolName: SCHOOL_NAME,
        portal,
        siteUrl: window.location.origin,
        supportEmail: SCHOOL_EMAIL,
      });
      if (result.sent === false && result.reason === 'not_configured') {
        await resetPassword(trimmed);
      }
      setResetSent(true);
      toast.success('Reset email sent — check your inbox (and spam folder, just in case)');
    } catch (err) {
      toast.error((err.message || 'Could not send reset email').replace('Firebase: ', ''));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className={`auth-page ${cfg.theme}`}>
      <Link to="/" className="back-home-btn">
        <HomeIcon size={15} /> Back to Home
      </Link>
      <div className="auth-box">
        <div className="auth-brand">
          <img src="/sparkedge-logo.svg" alt="SparkEdge logo" className="brand-mark" width="44" height="44" />
          <div>
            <strong>School ERP</strong>
            <span>Powered by SparkEdge</span>
          </div>
        </div>

        <span className="portal-tag"><cfg.icon size={13} /> {cfg.tag}</span>
        <h2><LockIcon size={18} style={{ marginRight: 6, verticalAlign: -3 }} />{cfg.heading}</h2>
        <p className="muted">{cfg.sub}</p>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <button className="btn" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <button
          type="button"
          className="forgot-password-link"
          onClick={handleForgot}
          disabled={resetBusy}
        >
          <MailIcon size={13} />
          {resetBusy ? 'Sending reset email...' : resetSent ? 'Reset email sent — send again?' : 'Forgot password?'}
        </button>
        <p className="muted" style={{ marginTop: 6, fontSize: 12.5 }}>
          <Link to="/login" style={{ color: 'var(--primary-soft)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ChevronRightIcon size={12} style={{ transform: 'rotate(180deg)' }} /> Not you? Choose a different portal
          </Link>
        </p>

        <p className="auth-footer-tag">
          <SparkIcon size={13} /> ERP powered by <SparkEdgeBadge />
        </p>
      </div>
    </div>
  );
}
