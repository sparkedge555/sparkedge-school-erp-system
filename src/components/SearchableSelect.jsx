import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SearchIcon } from './icons/Icons';

/**
 * A type-to-filter dropdown for picking ONE item out of a list that can be
 * long — hundreds or thousands of students, for example. A plain <select>
 * with one <option> per row forces the browser to render every single one
 * up front and makes finding "the one person" a matter of scrolling and
 * squinting, which falls apart completely once a school has 1000+ students.
 *
 * This renders a text input instead. Typing filters the list by whatever
 * `getSearchText` returns for each option (name + email by default), and
 * only a capped number of matches (`maxResults`) are ever rendered at once,
 * so the DOM stays light no matter how big `options` is.
 *
 * Fully controlled: pass `value` (the id of the selected option, or '')
 * and `onChange(id)`.
 */
export default function SearchableSelect({
  options,
  value,
  onChange,
  getId = (o) => o.id,
  getLabel = (o) => o.name,
  getSearchText = (o) => `${o.name || ''} ${o.email || ''}`,
  placeholder = 'Type to search...',
  emptyMessage = 'No matches',
  maxResults = 50,
  disabled = false,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const selected = useMemo(
    () => options.find((o) => getId(o) === value) || null,
    [options, value, getId]
  );

  useEffect(() => {
    // Keep the visible text in sync with the selected item whenever it
    // changes from outside (e.g. the form was reset after submit).
    setQuery(selected ? getLabel(selected) : '');
  }, [selected, getLabel]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
        setQuery(selected ? getLabel(selected) : '');
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [selected, getLabel]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // If the box still shows the currently-selected item's own label,
    // treat that as "not filtering yet" so opening the dropdown shows
    // everything rather than a list narrowed to just itself.
    const effectiveQ = selected && q === getLabel(selected).toLowerCase() ? '' : q;
    const pool = !effectiveQ
      ? options
      : options.filter((o) => getSearchText(o).toLowerCase().includes(effectiveQ));
    return pool.slice(0, maxResults);
  }, [options, query, selected, getLabel, getSearchText, maxResults]);

  const pick = (opt) => {
    onChange(getId(opt));
    setQuery(getLabel(opt));
    setOpen(false);
  };

  const clear = () => {
    onChange('');
    setQuery('');
    setOpen(true);
  };

  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative' }}>
        <SearchIcon
          size={13}
          style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint, #5c6480)', pointerEvents: 'none' }}
        />
        <input
          type="text"
          value={query}
          disabled={disabled}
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

      {open && !disabled && (
        <div
          style={{
            position: 'absolute', zIndex: 30, top: 'calc(100% + 4px)', left: 0, right: 0,
            maxHeight: 260, overflowY: 'auto',
            background: 'var(--surface-2, #191f30)', border: '1px solid var(--border, #262d40)',
            borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          }}
        >
          {filtered.length === 0 && (
            <div className="faint" style={{ padding: '10px 12px', fontSize: 13 }}>{emptyMessage}</div>
          )}
          {filtered.map((opt) => {
            const id = getId(opt);
            const isSelected = id === value;
            return (
              <div
                key={id}
                onMouseDown={(e) => { e.preventDefault(); pick(opt); }}
                style={{
                  padding: '9px 12px', cursor: 'pointer', fontSize: 13.5,
                  background: isSelected ? 'var(--surface-hover, #1d2436)' : 'transparent',
                  borderBottom: '1px solid var(--border-soft, #1c2233)',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-hover, #1d2436)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = isSelected ? 'var(--surface-hover, #1d2436)' : 'transparent'; }}
              >
                {getLabel(opt)}
              </div>
            );
          })}
          {options.length > filtered.length && filtered.length === maxResults && (
            <div className="faint" style={{ padding: '8px 12px', fontSize: 11.5 }}>
              Showing first {maxResults} matches — keep typing to narrow it down.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
