import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { COLLECTIONS } from '../utils/constants';
import { can as canForRole } from '../utils/roles';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null); // Firebase auth user
  const [profile, setProfile] = useState(null); // Firestore users/{uid} doc
  const [role, setRole] = useState(null); // from custom claims
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Tracks the live users/{uid} listener for whoever is currently signed
    // in, so it can be torn down the moment the session changes (sign out,
    // or a different account signs in).
    let unsubProfile = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      setLoading(true);

      if (user) {
        setCurrentUser(user);
        try {
          // Force refresh so newly-set custom claims (role) are picked up
          const tokenResult = await user.getIdTokenResult(true);
          setRole(tokenResult.claims.role || null);

          // Live-listen to users/{uid} instead of a one-time getDoc(). This
          // doc holds `permissions` (the owner's per-user overrides set from
          // the Staff Permissions page). With a one-time read, a signed-in
          // teacher/admin would keep using the permissions snapshot from the
          // moment they logged in — so the owner granting/revoking, say,
          // "Issue certificates" wouldn't take effect on that person's
          // portal until they happened to log out and back in. A live
          // listener means any permission change (or any other profile
          // edit) reaches every open session within moments, automatically.
          unsubProfile = onSnapshot(
            doc(db, COLLECTIONS.USERS, user.uid),
            (snap) => {
              setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null);
              setLoading(false);
            },
            (err) => {
              console.error('Failed to sync user profile', err);
              setLoading(false);
            }
          );
        } catch (err) {
          console.error('Failed to load user session', err);
          setLoading(false);
        }
      } else {
        setCurrentUser(null);
        setProfile(null);
        setRole(null);
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const login = (email, password) => signInWithEmailAndPassword(auth, email, password);
  const logout = () => signOut(auth);
  const resetPassword = (email) => sendPasswordResetEmail(auth, email);

  // Owner-configurable per-user overrides (see Staff Permissions page /
  // utils/roles.js OVERRIDABLE_PERMISSIONS). Falls back to the role's
  // default permission matrix when no override is set for a given key.
  const hasPermission = (permissionKey) => canForRole(role, permissionKey, profile?.permissions);

  const value = {
    currentUser, profile, role, loading, login, logout, resetPassword, hasPermission,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
