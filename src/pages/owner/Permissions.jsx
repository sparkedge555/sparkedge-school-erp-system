import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { collection, doc, getDocs, query, orderBy, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { cached, invalidate } from '../../services/queryCache';
import { useAuth } from '../../context/AuthContext';
import { Api } from '../../services/api';
import { OVERRIDABLE_PERMISSIONS, PERMISSION_LABELS, PERMISSIONS, can, DESIGNATION_LABELS } from '../../utils/roles';
import { findOrphanedAccounts } from '../../utils/orphanedAccounts';
import Loader from '../../components/Loader';
import { ShieldIcon, CheckCircleIcon, AlertIcon, TrashIcon } from '../../components/icons/Icons';

/**
 * Owner-only: lets the owner grant or revoke individual permissions for
 * each admin/teacher account, instead of everyone in a role automatically
 * getting every permission that role's default matrix allows (see
 * utils/roles.js PERMISSIONS). An explicit override always wins over the
 * role default. Only the owner can write this — see firestore.rules
 * (the `permissions` field on users/{uid} is rejected from admin/self writes).
 */
export default function Permissions() {
  const { role } = useAuth();
  const [staff, setStaff] = useState([]);
  const [orphans, setOrphans] = useState([]); // leftover users/{uid} docs — see utils/orphanedAccounts.js
  const [loading, setLoading] = useState(true);
  const [savingUid, setSavingUid] = useState(null);
  const [draft, setDraft] = useState({}); // { [uid]: { PERMISSION_KEY: true|false } }
  const [expandedUid, setExpandedUid] = useState(null);
  const [removingOrphanId, setRemovingOrphanId] = useState(null);

  const load = async () => {
    setLoading(true);
    const [snap, orphanList] = await Promise.all([
      cached('users:list', () => getDocs(query(collection(db, 'users'), orderBy('name')))),
      findOrphanedAccounts().catch(() => []),
    ]);
    const all = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const orphanIds = new Set(orphanList.map((o) => o.id));
    // A "teacher" whose teachers/{uid} record is gone isn't a real staff
    // account anymore — don't show it as one, list it under "Leftover
    // accounts" instead so it can actually be cleaned up.
    const list = all.filter((u) => (u.role === 'admin' || u.role === 'teacher') && !orphanIds.has(u.id));
    setStaff(list);
    setOrphans(orphanList);
    setDraft(Object.fromEntries(list.map((u) => [u.id, { ...(u.permissions || {}) }])));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const removeOrphan = async (uid) => {
    if (!confirm('Permanently delete this leftover account? It has no working login left — this just removes the last traces of it.')) return;
    setRemovingOrphanId(uid);
    try {
      await Api.deleteUser({ uid });
      invalidate('users');
      toast.success('Leftover account removed');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not remove this account');
    } finally {
      setRemovingOrphanId(null);
    }
  };

  const toggle = (uid, key) => {
    setDraft((d) => {
      const current = d[uid] || {};
      const defaultVal = Array.isArray(PERMISSIONS[key]) && PERMISSIONS[key].includes(staff.find((s) => s.id === uid)?.role);
      const hasOverride = Object.prototype.hasOwnProperty.call(current, key);
      const next = { ...current };
      if (!hasOverride) {
        // First click: override to the opposite of the role default.
        next[key] = !defaultVal;
      } else if (next[key] !== defaultVal) {
        // Second click: back to matching default — drop the override entirely.
        delete next[key];
      } else {
        next[key] = !defaultVal;
      }
      return { ...d, [uid]: next };
    });
  };

  const resetToDefault = (uid) => setDraft((d) => ({ ...d, [uid]: {} }));

  const isDirty = (uid) => {
    const original = staff.find((s) => s.id === uid)?.permissions || {};
    return JSON.stringify(original) !== JSON.stringify(draft[uid] || {});
  };

  const save = async (uid) => {
    setSavingUid(uid);
    try {
      await updateDoc(doc(db, 'users', uid), { permissions: draft[uid] || {} });
      invalidate('users');
      toast.success('Permissions updated');
      load();
    } catch (err) {
      toast.error(err.message || 'Could not save — only the owner can change permissions.');
    } finally {
      setSavingUid(null);
    }
  };

  if (role !== 'owner') {
    return (
      <div className="card">
        <h3><ShieldIcon size={17} /> Staff Permissions</h3>
        <p className="muted">Only the owner account can view or change staff permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading staff..." />;

  return (
    <div>
      <div className="section-title"><ShieldIcon size={20} /> Staff Permissions</div>
      <div className="card">
        <p className="muted">
          Grant or revoke exactly what each admin or teacher can do, beyond their role's default access.
          An override always wins over the default for that person — everything else keeps using the
          normal role-based rules. Nothing here affects your own owner account, which always has full access.
        </p>
      </div>

      {orphans.length > 0 && (
        <div className="card" style={{ borderColor: 'var(--warning, #ffb84d)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <AlertIcon size={16} /> Leftover accounts ({orphans.length})
          </h3>
          <p className="muted">
            These were removed as teachers before, but their record wasn't fully cleaned up, so they
            kept showing up here and in Settings &rsaquo; Change a user's role. Their login is very
            likely already broken — remove them to clear the leftovers for good.
          </p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Was</th><th style={{ textAlign: 'right' }}>Action</th></tr></thead>
              <tbody>
                {orphans.map((o) => (
                  <tr key={o.id}>
                    <td>{o.name || '(no name)'}</td>
                    <td>{o.email || '—'}</td>
                    <td style={{ textTransform: 'capitalize' }}>{o.role}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="icon-btn danger"
                        onClick={() => removeOrphan(o.id)}
                        disabled={removingOrphanId === o.id}
                        title="Permanently remove"
                      >
                        <TrashIcon size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {staff.length === 0 && (
        <div className="card"><p className="muted">No admin or teacher accounts yet.</p></div>
      )}

      {staff.map((u) => {
        const isExpanded = expandedUid === u.id;
        const overrideCount = Object.keys(draft[u.id] || {}).length;
        return (
          <div className="card" key={u.id}>
            <div
              className="card-header"
              style={{ cursor: 'pointer' }}
              onClick={() => setExpandedUid(isExpanded ? null : u.id)}
            >
              <h3>
                {u.name || '(no name)'}{' '}
                <span className="badge neutral" style={{ textTransform: 'capitalize', marginLeft: 6 }}>{u.role}</span>
                {u.designation && (
                  <span className="badge neutral" style={{ marginLeft: 6 }}>
                    {u.designation === 'other' && u.customDesignation
                      ? u.customDesignation
                      : (DESIGNATION_LABELS[u.designation] || u.designation)}
                  </span>
                )}
                {overrideCount > 0 && (
                  <span className="badge primary" style={{ marginLeft: 6 }}>
                    {overrideCount} custom
                  </span>
                )}
              </h3>
              <span className="muted">{u.email}</span>
            </div>

            {isExpanded && (
              <>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Permission</th><th style={{ textAlign: 'center' }}>Default for {u.role}</th><th style={{ textAlign: 'center' }}>Allowed</th></tr></thead>
                    <tbody>
                      {OVERRIDABLE_PERMISSIONS.map((key) => {
                        const defaultVal = can(u.role, key);
                        const overrides = draft[u.id] || {};
                        const hasOverride = Object.prototype.hasOwnProperty.call(overrides, key);
                        const effective = hasOverride ? overrides[key] : defaultVal;
                        return (
                          <tr key={key}>
                            <td>{PERMISSION_LABELS[key] || key}</td>
                            <td style={{ textAlign: 'center' }}>
                              {defaultVal
                                ? <span className="badge success">Yes</span>
                                : <span className="badge neutral">No</span>}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={effective}
                                  onChange={() => toggle(u.id, key)}
                                />
                                {hasOverride && (
                                  <span className="faint" style={{ fontSize: 11 }}>
                                    (custom{effective !== defaultVal ? '' : ', matches default'})
                                  </span>
                                )}
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    className="btn"
                    disabled={savingUid === u.id || !isDirty(u.id)}
                    onClick={() => save(u.id)}
                  >
                    <CheckCircleIcon size={14} /> {savingUid === u.id ? 'Saving...' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    className="btn secondary"
                    disabled={savingUid === u.id || overrideCount === 0}
                    onClick={() => resetToDefault(u.id)}
                  >
                    Reset all to {u.role} defaults
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
