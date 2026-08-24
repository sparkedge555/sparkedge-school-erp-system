import React from 'react';
import { FilterIcon, SearchIcon, XIcon } from './icons/Icons';

/**
 * One consistent filter/search toolbar, used everywhere a page lets the
 * owner narrow down a list or report (Students, Teachers, Fee Management,
 * Downloads, Attendance, Results review, the Owner Dashboard, ...).
 *
 * Previously every page invented its own filter layout — a standalone
 * labeled search box on Students, a bare <select> next to a heading on Fee
 * Management, a grid of form-groups on Downloads/Attendance/Results — so
 * the app looked inconsistent from page to page. This component is the
 * single shared look: a labeled row of fields inside a distinct bar, with
 * an optional "Clear filters" action.
 *
 * fields: [{ key, label, type: 'search'|'select'|'date', value, onChange,
 *            options?: [{ value, label }], placeholder?, wide? }]
 * onClear: optional () => void — shown as a "Clear filters" button
 *          whenever at least one field currently has a non-empty value.
 */
export default function FilterBar({ fields, onClear, heading = 'Filters' }) {
  const hasActiveFilter = fields.some((f) => f.value !== '' && f.value != null);

  return (
    <div className="filter-bar">
      <div className="filter-bar-heading"><FilterIcon size={13} /> {heading}</div>
      {fields.map((f) => (
        <div className={`form-group filter-bar-field ${f.wide ? 'wide' : ''}`} key={f.key}>
          <label>
            {f.type === 'search' && <SearchIcon size={12} style={{ verticalAlign: -2, marginRight: 4 }} />}
            {f.label}
          </label>
          {f.type === 'select' ? (
            <select value={f.value} onChange={(e) => f.onChange(e.target.value)} disabled={f.disabled}>
              {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : (
            <input
              type={f.type === 'date' ? 'date' : 'text'}
              value={f.value}
              placeholder={f.placeholder}
              onChange={(e) => f.onChange(e.target.value)}
              disabled={f.disabled}
              max={f.max}
            />
          )}
        </div>
      ))}
      {onClear && (
        <div className="filter-bar-actions">
          <button
            type="button"
            className="btn ghost sm"
            onClick={onClear}
            disabled={!hasActiveFilter}
          >
            <XIcon size={13} /> Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
