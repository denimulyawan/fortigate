import React, { useMemo, useState } from 'react';
import { cellValue } from '../lib/pages.js';

const PAGE_SIZE = 50;

/**
 * FortiGate-style data table: blue-topped header, filter box, disabled
 * "+ Create New", sorting, pagination for large configs, row click -> detail.
 */
export function DataTable({ page, rows, onRowClick }) {
  const [filter, setFilter] = useState('');
  const [sortCol, setSortCol] = useState(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [pageNo, setPageNo] = useState(0);

  const enriched = useMemo(() => {
    return rows.map(e => {
      const cells = {};
      for (const c of page.columns) cells[c.key] = String(cellValue(c, e) ?? '');
      return { e, cells };
    });
  }, [rows, page]);

  const filtered = useMemo(() => {
    if (!filter.trim()) return enriched;
    const q = filter.toLowerCase();
    return enriched.filter(r => Object.values(r.cells).some(v => v.toLowerCase().includes(q)));
  }, [enriched, filter]);

  const sorted = useMemo(() => {
    if (sortCol == null) return filtered;
    const col = page.columns[sortCol];
    const arr = [...filtered];
    arr.sort((a, b) => {
      let x = a.cells[col.key], y = b.cells[col.key];
      const nx = parseFloat(x), ny = parseFloat(y);
      const cmp = (!isNaN(nx) && !isNaN(ny)) ? nx - ny : String(x).localeCompare(String(y));
      return sortAsc ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortCol, sortAsc]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const cur = Math.min(pageNo, pageCount - 1);
  const visible = sorted.slice(cur * PAGE_SIZE, cur * PAGE_SIZE + PAGE_SIZE);

  const clickHeader = i => {
    if (sortCol === i) setSortAsc(!sortAsc);
    else { setSortCol(i); setSortAsc(true); }
  };

  return (
    <div>
      <div className="toolbar">
        <button className="btn primary disabled" disabled title="Read-only mode — configuration cannot be modified">
          ＋ Create New
        </button>
        <button className="btn disabled" disabled>🗑 Delete</button>
        <button className="btn disabled" disabled>⬇ Export</button>
        <button className="btn disabled" disabled>🔍 Clone</button>
        <input
          className="filter-input"
          placeholder="Filter..."
          value={filter}
          onChange={ev => { setFilter(ev.target.value); setPageNo(0); }}
        />
        <span className="readonly-flag"><span className="dot" /> READ-ONLY (offline config viewer)</span>
      </div>

      <table className="fg-table">
        <thead>
          <tr>
            <th style={{ width: 30 }}>☰</th>
            {page.columns.map((c, i) => (
              <th key={c.key}
                  className={sortCol === i ? ('sorted' + (sortAsc ? ' asc' : '')) : ''}
                  onClick={() => clickHeader(i)}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 && (
            <tr className="empty-row"><td colSpan={page.columns.length + 1}>
              No objects found. This section is not present in the loaded configuration backup.
            </td></tr>
          )}
          {visible.map(({ e, cells }, idx) => (
            <tr key={e.name + '-' + (cur * PAGE_SIZE + idx)} onClick={() => onRowClick(e)}>
              <td style={{ color: '#9aa7b0' }}>≡</td>
              {page.columns.map((c, i) => (
                <td key={c.key} className={i === 0 ? 'col-name' : ''}>
                  {renderCell(c, cells[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="table-footer">
        <span>{sorted.length} entries</span>
        {pageCount > 1 && (
          <span className="pager">
            <button disabled={cur === 0} onClick={() => setPageNo(cur - 1)}>‹ Prev</button>
            <span style={{ margin: '0 6px' }}>Page {cur + 1} / {pageCount}</span>
            <button disabled={cur >= pageCount - 1} onClick={() => setPageNo(cur + 1)}>Next ›</button>
          </span>
        )}
      </div>
    </div>
  );
}

function renderCell(col, val) {
  if (!val) return <span style={{ color: '#b6c1c9' }}>—</span>;
  if (col.key === 'action') {
    return <span className={'tag ' + (val.toUpperCase() === 'DENY' ? 'red' : 'green')}>{val}</span>;
  }
  if (val === '✔' || val === '✘') {
    return <span className={'tag ' + (val === '✔' ? 'green' : 'grey')}>{val === '✔' ? 'Yes' : 'No'}</span>;
  }
  if (val === 'Up' || val === 'Down') {
    return <span className={'tag ' + (val === 'Up' ? 'green' : 'red')}>{val}</span>;
  }
  return val;
}
