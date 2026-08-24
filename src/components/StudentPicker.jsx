import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SearchIcon, FilterIcon } from './icons/Icons';

/**
 * Student picker built for large schools (1000+ admissions), where even a
 * searchable flat list of every student is a lot to wade through. Narrows
 * things down in two independent ways that can be used together or alone:
 *
 *  1. Pick a class, then (if that class has sections) a section — then
 *     search/browse just that smaller group by name or admission number.
 *  2. Type an admission number directly — this always checks the FULL
 *     student list first, so a student can be found this way even without
 *     knowing (or picking) their class/section at all.
 */
export default function StudentPicker({
  students,
  classes,
  value,
  onChange,
  placeholder = 'Search by name or admission no...',
  // 'plain' (default) keeps the original compact inline selects, used by
  // Downloads/Certificates/TransportManagement/FeeManagement. 'bar' renders
  // the class/section selects inside the same shared filter-bar look used
  // everywhere else in the app (see FilterBar.jsx), for pages that want the
  // picker's dropdowns to visually match a FilterBar sitting elsewhere on
  // the same page.
  variant = 'plain',
}) {
  const [classId, setClassId] = useState('');
  const [section, setSection] = useState('');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const selected = useMemo(() => students.find((s) => s.id === value) || null, [students, value]);

  useEffect(() => {
    setQuery(selected ? `${selected.name} (${selected.admissionNumber || 'no admission no.'})` : '');
  }, [selected]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setQuery(selected ? `${selected.name} (${selected.admissionNumber || 'no admission no.'})` : '');
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [selected]);

  const selectedClass = classes.find((c) => c.id === classId);
  const sectionOptions = selectedClass?.sections || [];

  const q = useMemo(() => {
    const raw = query.trim().toLowerCase();
    const isCurrentLabel = selected && raw === `${selected.name} (${selected.admissionNumber || 'no admission no.'})`.toLowerCase();
    return isCurrentLabel ? '' : raw;
  }, [query, selected]);

  // A student found by exact admission number, checked against the FULL
  // list regardless of the class/section filters above — this is what
  // lets any student be found "directly" without navigating to their class.
  const directMatch = useMemo(() => {
    if (q.length < 2) return null;
    return students.find((s) => (s.admissionNumber || '').toLowerCase() === q) || null;
  }, [students, q]);

  const narrowed = useMemo(() => students.filter((s) => (
    (!classId || s.classId === classId) && (!section || s.section === section)
  )), [students, classId, section]);

  const filtered = useMemo(() => {
    const pool = !q
      ? narrowed
      : narrowed.filter((s) => (
        (s.name || '').toLowerCase().includes(q) || (s.admissionNumber || '').toLowerCase().includes(q)
      ));
    return pool.slice(0, 50);
  }, [narrowed, q]);

  const directMatchIsExtra = directMatch && !filtered.some((s) => s.id === directMatch.id);

  const pick = (s) => {
    onChange(s.id);
    setQuery(`${s.name} (${s.admissionNumber || 'no admission no.'})`);
    setOpen(false);
  };

  const clear = () => {
    onChange('');
    setQuery('');
    setOpen(true);
  };

  const rowStyle = (isSelected) => ({
    padding: '9px 12px', cursor: 'pointer', fontSize: 13.5,
    background: isSelected ? 'var(--surface-hover, #1d2436)' : 'transparent',
    borderBottom: '1px solid var(--border-soft, #1c2233)',
  });

  return (
    <div ref={rootRef}>
      {variant === 'bar' ? (
        // Everything — class, section, AND the search box — lives inside
        // ONE .filter-bar, exactly like FilterBar.jsx renders its fields,
        // so this looks like a single consistent toolbar instead of a
        // filter-bar row followed by a visually different floating search
        // box underneath.
        <div className="filter-bar" style={{ marginBottom: 8 }}>
          <div className="filter-bar-heading"><FilterIcon size={13} /> Filter by student</div>
          <div className="form-group filter-bar-field">
            <label>Class</label>
            <select value={classId} onChange={(e) => { setClassId(e.target.value); setSection(''); }}>
              <option value="">All classes</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {sectionOptions.length > 0 && (
            <div className="form-group filter-bar-field">
              <label>Section</label>
              <select value={section} onChange={(e) => setSection(e.target.value)}>
                <option value="">All sections</option>
                {sectionOptions.map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
              </select>
            </div>
          )}
          <div className="form-group filter-bar-field wide" style={{ position: 'relative' }}>
            <label><SearchIcon size={12} style={{ verticalAlign: -2, marginRight: 4 }} /> Search</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                value={query}
                placeholder={placeholder}
                onFocus={() => setOpen(true)}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); if (value) onChange(''); }}
                style={{ paddingRight: value ? 28 : 10, width: '100%' }}
              />
              {value && (
                <button
                  type="button"
                  onClick={clear}
                  title="Clear"
                  aria-label="Clear selection"
                  style={{
                    position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint, #5c6480)',
                    fontSize: 14, lineHeight: 1, padding: 4,
                  }}
                >
                  &#10005;
                </button>
              )}
            </div>
            {open && (
              <div
                style={{
                  position: 'absolute', zIndex: 30, top: 'calc(100% + 4px)', left: 0, right: 0,
                  maxHeight: 280, overflowY: 'auto',
                  background: 'var(--surface-2, #191f30)', border: '1px solid var(--border, #262d40)',
                  borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                }}
              >
                {directMatchIsExtra && (
                  <div
                    onMouseDown={(e) => { e.preventDefault(); pick(directMatch); }}
                    style={{ ...rowStyle(false), background: 'rgba(109,91,255,0.12)' }}
                  >
                    <div>{directMatch.name} ({directMatch.admissionNumber})</div>
                    <div className="faint" style={{ fontSize: 11 }}>
                      Direct match by admission no. — outside the class/section filter above
                    </div>
                  </div>
                )}
                {filtered.length === 0 && !directMatchIsExtra && (
                  <div className="faint" style={{ padding: '10px 12px', fontSize: 13 }}>
                    No matching student{classId ? ' in this class/section' : ''}. Try searching by admission number instead.
                  </div>
                )}
                {filtered.map((s) => (
                  <div key={s.id} onMouseDown={(e) => { e.preventDefault(); pick(s); }} style={rowStyle(s.id === value)}>
                    {s.name} ({s.admissionNumber || 'no admission no.'})
                  </div>
                ))}
                {narrowed.length > filtered.length + (directMatchIsExtra ? 1 : 0) && (
                  <div className="faint" style={{ padding: '8px 12px', fontSize: 11.5 }}>
                    Showing first {filtered.length} matches — keep typing to narrow it down.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <select
              value={classId}
              onChange={(e) => { setClassId(e.target.value); setSection(''); }}
              style={{ flex: '1 1 140px' }}
            >
              <option value="">All classes</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {sectionOptions.length > 0 && (
              <select value={section} onChange={(e) => setSection(e.target.value)} style={{ flex: '1 1 120px' }}>
                <option value="">All sections</option>
                {sectionOptions.map((sec) => <option key={sec} value={sec}>Section {sec}</option>)}
              </select>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <div style={{ position: 'relative' }}>
              <SearchIcon
                size={13}
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint, #5c6480)', pointerEvents: 'none' }}
              />
              <input
                type="text"
                value={query}
                placeholder={placeholder}
                onFocus={() => setOpen(true)}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); if (value) onChange(''); }}
                style={{ paddingLeft: 30, paddingRight: value ? 28 : 10, width: '100%' }}
              />
              {value && (
                <button
                  type="button"
                  onClick={clear}
                  title="Clear"
                  aria-label="Clear selection"
                  style={{
                    position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-faint, #5c6480)',
                    fontSize: 14, lineHeight: 1, padding: 4,
                  }}
                >
                  &#10005;
                </button>
              )}
            </div>

            {open && (
              <div
                style={{
                  position: 'absolute', zIndex: 30, top: 'calc(100% + 4px)', left: 0, right: 0,
                  maxHeight: 280, overflowY: 'auto',
                  background: 'var(--surface-2, #191f30)', border: '1px solid var(--border, #262d40)',
                  borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
                }}
              >
                {directMatchIsExtra && (
                  <div
                    onMouseDown={(e) => { e.preventDefault(); pick(directMatch); }}
                    style={{ ...rowStyle(false), background: 'rgba(109,91,255,0.12)' }}
                  >
                    <div>{directMatch.name} ({directMatch.admissionNumber})</div>
                    <div className="faint" style={{ fontSize: 11 }}>
                      Direct match by admission no. — outside the class/section filter above
                    </div>
                  </div>
                )}
                {filtered.length === 0 && !directMatchIsExtra && (
                  <div className="faint" style={{ padding: '10px 12px', fontSize: 13 }}>
                    No matching student{classId ? ' in this class/section' : ''}. Try searching by admission number instead.
                  </div>
                )}
                {filtered.map((s) => (
                  <div key={s.id} onMouseDown={(e) => { e.preventDefault(); pick(s); }} style={rowStyle(s.id === value)}>
                    {s.name} ({s.admissionNumber || 'no admission no.'})
                  </div>
                ))}
                {narrowed.length > filtered.length + (directMatchIsExtra ? 1 : 0) && (
                  <div className="faint" style={{ padding: '8px 12px', fontSize: 11.5 }}>
                    Showing first {filtered.length} matches — keep typing to narrow it down.
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
