import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { collection, doc, updateDoc, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../../firebase';
import { Api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { findOrphanedAccounts } from '../../utils/orphanedAccounts';
import { cached, invalidate } from '../../services/queryCache';
import { SettingsService } from '../../services/settingsService';
import SearchableSelect from '../../components/SearchableSelect';
import {
  DESIGNATIONS, DESIGNATION_LABELS, DESIGNATION_PERMISSION_PRESETS,
} from '../../utils/roles';
import {
  SettingsIcon, UserIcon, LockIcon, TrashIcon, MailIcon,
} from '../../components/icons/Icons';

// Owner's own login/profile editor — pre-filled with their current, real
// values (not a blank form) so they're always editing from what's actually
// on file, the same way "manage login" on a teacher/student record works,
// just pointed at the signed-in owner's own uid instead of someone else's.
function MyOwnerAccount() {
  const { currentUser, profile } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [saving, setSaving] = useState(false);

  // Seed the form from the real profile/auth record once it's loaded, and
  // keep it in sync if it hasn't been touched yet (e.g. profile arrives
  // slightly after currentUser on first load).
  useEffect(() => {
    setForm((f) => ({
      ...f,
      name: f.name || profile?.name || '',
      email: f.email || currentUser?.email || '',
    }));
  }, [currentUser, profile]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    if (!trimmedName) { toast.error('Name cannot be empty'); return; }
    if (!trimmedEmail) { toast.error('Email cannot be empty'); return; }

    setSaving(true);
    try {
      const nameChanged = trimmedName !== (profile?.name || '');
      const emailChanged = trimmedEmail !== (currentUser.email || '');
      const passwordChanged = Boolean(form.password);

      if (nameChanged) {
        await updateDoc(doc(db, 'users', currentUser.uid), { name: trimmedName });
      }
      if (emailChanged || passwordChanged) {
        await Api.updateLogin({
          uid: currentUser.uid,
          ...(emailChanged ? { email: trimmedEmail } : {}),
          ...(passwordChanged ? { password: form.password } : {}),
        });
      }

      if (!nameChanged && !emailChanged && !passwordChanged) {
        toast('Nothing to update', { icon: 'ℹ️' });
      } else {
        toast.success('Account updated');
        if (emailChanged) {
          toast('Your login email changed — use the new email next time you sign in.', { icon: '✉️', duration: 6000 });
        }
      }
      setForm((f) => ({ ...f, password: '' }));
    } catch (err) {
      toast.error(err.message || 'Could not update account');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClick = () => {
    // Deleting the owner account is deliberately not self-service anywhere
    // in the app — it's the account with full access to everything,
    // including every other login. Route it to the developer instead of
    // exposing a button that could lock the school out of its own system.
    toast.error(
      'The owner account can\'t be deleted from here. Please contact the developer/support team to have it removed safely.',
      { duration: 7000 },
    );
  };

  return (
    <div className="card">
      <h3><UserIcon size={17} /> My Account (Owner)</h3>
      <p className="muted">
        Update your own name, login email, or password. Fields are pre-filled with your current details.
      </p>
      <form onSubmit={handleSave}>
        <div className="grid grid-2">
          <div className="form-group">
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Login email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>New password <span className="faint">(leave blank to keep current)</span></label>
            <input
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              minLength={6}
              placeholder="Leave blank to keep current password"
            />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn" disabled={saving}>
            <LockIcon size={14} /> {saving ? 'Saving...' : 'Save changes'}
          </button>
          <button
            type="button"
            className="btn danger"
            onClick={handleDeleteClick}
            title="Deleting the owner account isn't self-service — contact the developer"
          >
            <TrashIcon size={14} /> Delete account
          </button>
        </div>
      </form>
    </div>
  );
}

// School-wide contact info (phone/email) — shown to a student who picks
// "Pay by Cash" on their Fee Status page, so they know how to reach the
// office instead of a payment form they can't use for cash. Owner-only to
// edit, matching this page's overall access, but readable by anyone signed
// in (see firestore.rules for settings/*).
function SchoolContactCard() {
  const [form, setForm] = useState({ phone: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    SettingsService.getSchoolInfo().then((info) => {
      setForm({ phone: info.phone || '', email: info.email || '' });
    }).finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await SettingsService.updateSchoolInfo(form);
      toast.success('School contact info saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <div className="card">
      <h3><MailIcon size={17} /> School contact info</h3>
      <p className="muted">
        Shown to students who choose "Pay by Cash" on their Fee Status page, so they know how to reach you.
      </p>
      <form onSubmit={handleSave}>
        <div className="grid grid-2">
          <div className="form-group"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. +91 98765 43210" /></div>
          <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="e.g. office@yourschool.edu" /></div>
        </div>
        <button className="btn" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
      </form>
    </div>
  );
}

export default function SettingsPage() {
  const { role, currentUser } = useAuth();
  const [userForm, setUserForm] = useState({
    name: '', email: '', password: '', designation: DESIGNATIONS.STAFF, customDesignation: '',
  });
  const [roleForm, setRoleForm] = useState({
    uid: '', role: 'teacher', designation: DESIGNATIONS.STAFF, customDesignation: '', applyPreset: false,
  });
  const [busy, setBusy] = useState(false);

  // All users/{uid} docs — powers the "pick a person" search below so the
  // owner never has to dig a UID out of the Firebase Console by hand.
  const [allUsers, setAllUsers] = useState([]);
  const [orphanIds, setOrphanIds] = useState(new Set());
  const [usersLoading, setUsersLoading] = useState(true);
  // Students are excluded from the picker by default — a school can have
  // thousands of them, and role changes are almost always for staff. This
  // toggle brings them back into the search when actually needed.
  const [includeStudents, setIncludeStudents] = useState(false);

  const loadUsers = () => {
    if (role !== 'owner') { setUsersLoading(false); return; }
    setUsersLoading(true);
    return Promise.all([
      cached('users:list', () => getDocs(query(collection(db, 'users'), orderBy('name')))),
      findOrphanedAccounts().catch(() => []),
    ])
      .then(([snap, orphans]) => {
        setAllUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setOrphanIds(new Set(orphans.map((o) => o.id)));
      })
      .catch(() => {})
      .finally(() => setUsersLoading(false));
  };

  useEffect(() => { loadUsers(); }, [role]);

  // The pool the search box actually searches: never the signed-in owner
  // themself (changing your own role here is blocked server-side too, but
  // hiding it up front avoids the confusing dead end entirely), never
  // leftover/orphaned accounts (see Staff Permissions to clean those up),
  // and students only once explicitly opted into.
  const personPool = useMemo(
    () => allUsers.filter((u) => (
      u.id !== currentUser?.uid
      && !orphanIds.has(u.id)
      && (includeStudents || u.role !== 'student')
    )),
    [allUsers, currentUser, orphanIds, includeStudents]
  );
  const hiddenStudentCount = useMemo(
    () => (includeStudents ? 0 : allUsers.filter((u) => u.role === 'student').length),
    [allUsers, includeStudents]
  );
  const selectedPerson = allUsers.find((u) => u.id === roleForm.uid) || null;

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { designation, customDesignation, ...loginFields } = userForm;
      await Api.createUser({
        ...loginFields,
        role: 'admin', // this form only ever creates staff (admin-level) logins — see note above
        extra: {
          designation,
          ...(designation === DESIGNATIONS.OTHER && customDesignation.trim()
            ? { customDesignation: customDesignation.trim() } : {}),
        },
        // Starting permission preset for this designation (Driver -> transport
        // only, Exam Controller -> exams/results only, etc.) — see
        // utils/roles.js. The owner can fine-tune any of these afterwards on
        // the Staff Permissions page; this just avoids a brand new login
        // starting out with full default admin access in the meantime.
        permissions: DESIGNATION_PERMISSION_PRESETS[designation] || {},
      });
      invalidate('users');
      toast.success('Staff account created');
      setUserForm({ name: '', email: '', password: '', designation: DESIGNATIONS.STAFF, customDesignation: '' });
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  // When the selected person already has a designation (e.g. they're
  // already an admin), default the designation picker to their current one
  // instead of always resetting to "Staff" — but only once per selection,
  // so the owner can still freely change it afterwards.
  useEffect(() => {
    if (!selectedPerson) return;
    setRoleForm((f) => ({
      ...f,
      designation: selectedPerson.designation || DESIGNATIONS.STAFF,
      customDesignation: selectedPerson.customDesignation || '',
      applyPreset: false,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleForm.uid]);

  const handleSetRole = async (e) => {
    e.preventDefault();
    if (!roleForm.uid) { toast.error('Pick a person first'); return; }
    setBusy(true);
    try {
      await Api.setUserRole({
        uid: roleForm.uid,
        role: roleForm.role,
        ...(roleForm.role === 'admin' ? {
          designation: roleForm.designation,
          customDesignation: roleForm.designation === DESIGNATIONS.OTHER ? roleForm.customDesignation.trim() : undefined,
          // Only overwrite this person's permission overrides if the owner
          // explicitly asked to apply the designation's default preset —
          // otherwise their existing custom permissions (from Staff
          // Permissions) are left exactly as-is.
          ...(roleForm.applyPreset ? { permissions: DESIGNATION_PERMISSION_PRESETS[roleForm.designation] || {} } : {}),
        } : {}),
      });
      invalidate('users');
      toast.success(
        roleForm.role === 'owner'
          ? 'Ownership transferred — your account is now Admin.'
          : 'Role updated'
      );
      setRoleForm({ uid: '', role: 'teacher', designation: DESIGNATIONS.STAFF, customDesignation: '', applyPreset: false });
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {role === 'owner' && <MyOwnerAccount />}
      {role === 'owner' && <SchoolContactCard />}

      <div className="card">
        <h3><UserIcon size={17} /> Create a staff account</h3>
        <p className="muted">
          Only the owner can create staff accounts. Pick what this person's job is — each option starts
          them off with just the access that role needs (e.g. a Driver only gets Transport access), and
          you can fine-tune it anytime from Staff Permissions. Owner accounts aren't created here — there's
          only ever one owner; to transfer ownership use &ldquo;Change a user&apos;s role&rdquo; below.
        </p>
        <form onSubmit={handleCreateUser}>
          <div className="grid grid-2">
            <div className="form-group"><label>Name</label><input value={userForm.name} onChange={(e) => setUserForm({ ...userForm, name: e.target.value })} required /></div>
            <div className="form-group"><label>Email</label><input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required /></div>
            <div className="form-group"><label>Password</label><input value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required /></div>
            <div className="form-group">
              <label>Staff role</label>
              <select value={userForm.designation} onChange={(e) => setUserForm({ ...userForm, designation: e.target.value })}>
                {Object.values(DESIGNATIONS).map((d) => (
                  <option key={d} value={d}>{DESIGNATION_LABELS[d]}</option>
                ))}
              </select>
            </div>
            {userForm.designation === DESIGNATIONS.OTHER && (
              <div className="form-group">
                <label>Custom role title <span className="faint">(optional)</span></label>
                <input
                  value={userForm.customDesignation}
                  onChange={(e) => setUserForm({ ...userForm, customDesignation: e.target.value })}
                  placeholder="e.g. Front Desk, Receptionist, Security"
                />
              </div>
            )}
          </div>
          <button className="btn" disabled={busy}>Create Account</button>
        </form>
      </div>

      {role === 'owner' && (
        <div className="card">
          <h3><SettingsIcon size={17} /> Change a user's role</h3>
          <p className="muted">
            Search for the person by name or email — no need to find their UID in the Firebase Console.
            Your own account isn't listed here (change your own role from another owner's login instead).
          </p>
          <form onSubmit={handleSetRole}>
            <div className="grid grid-2">
              <div className="form-group">
                <label>Person</label>
                <SearchableSelect
                  options={personPool}
                  value={roleForm.uid}
                  onChange={(uid) => setRoleForm((f) => ({ ...f, uid }))}
                  getId={(u) => u.id}
                  getLabel={(u) => `${u.name || '(no name)'} — ${u.email || 'no email'} — currently ${u.role || 'no role'}`}
                  getSearchText={(u) => `${u.name || ''} ${u.email || ''} ${u.role || ''}`}
                  placeholder={usersLoading ? 'Loading people...' : 'Type a name or email...'}
                  emptyMessage="No matching person"
                  disabled={usersLoading}
                />
                <label className="faint" style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeStudents}
                    onChange={(e) => { setIncludeStudents(e.target.checked); setRoleForm((f) => ({ ...f, uid: '' })); }}
                  />
                  Include students in search{hiddenStudentCount > 0 && !includeStudents ? ` (${hiddenStudentCount} hidden)` : ''}
                </label>
              </div>
              <div className="form-group">
                <label>New role</label>
                <select value={roleForm.role} onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value })}>
                  <option value="admin">Admin (staff)</option>
                  <option value="teacher">Teacher</option>
                  <option value="student">Student</option>
                  <option value="owner">Owner</option>
                </select>
                {selectedPerson?.role === 'owner' && roleForm.role !== 'owner' && (
                  <p className="faint" style={{ marginTop: 6 }}>
                    ⚠ {selectedPerson.name || 'This person'} is currently the owner. Changing this removes
                    their full-access owner rights.
                  </p>
                )}
                {roleForm.role === 'owner' && (
                  <p className="faint" style={{ marginTop: 6 }}>
                    ⚠ There's only ever one owner. Making {selectedPerson?.name || 'this person'} the owner will
                    automatically change the current owner's account to Admin — including yours, if you're
                    signed in as the current owner.
                  </p>
                )}
              </div>
            </div>

            {roleForm.role === 'admin' && (
              <div className="grid grid-2">
                <div className="form-group">
                  <label>Staff role</label>
                  <select
                    value={roleForm.designation}
                    onChange={(e) => setRoleForm({ ...roleForm, designation: e.target.value })}
                  >
                    {Object.values(DESIGNATIONS).map((d) => (
                      <option key={d} value={d}>{DESIGNATION_LABELS[d]}</option>
                    ))}
                  </select>
                </div>
                {roleForm.designation === DESIGNATIONS.OTHER && (
                  <div className="form-group">
                    <label>Custom role title <span className="faint">(optional)</span></label>
                    <input
                      value={roleForm.customDesignation}
                      onChange={(e) => setRoleForm({ ...roleForm, customDesignation: e.target.value })}
                      placeholder="e.g. Front Desk, Receptionist, Security"
                    />
                  </div>
                )}
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="faint" style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={roleForm.applyPreset}
                      onChange={(e) => setRoleForm({ ...roleForm, applyPreset: e.target.checked })}
                    />
                    Reset permissions to {DESIGNATION_LABELS[roleForm.designation]}'s defaults
                    (overwrites any custom permissions already set for this person)
                  </label>
                </div>
              </div>
            )}

            <button className="btn" disabled={busy || !roleForm.uid}>
              {roleForm.role === 'owner' ? 'Transfer Ownership' : 'Update Role'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
