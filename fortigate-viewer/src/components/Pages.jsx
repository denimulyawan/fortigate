import React, { useMemo, useState } from 'react';
import { getPageRows } from '../lib/pages.js';
import { findConfigs, getEntries } from '../lib/parser.js';
import { DataTable } from './DataTable.jsx';
import { DetailModal } from './DetailModal.jsx';

/** Table page: rows come from config <name> edit blocks. */
export function TablePage({ page, vdomRoot }) {
  const rows = useMemo(() => getPageRows(page, vdomRoot), [page, vdomRoot]);
  const [sel, setSel] = useState(null);
  return (
    <div>
      <div className="page-header">
        <h2>{page.menu} :: {page.title}</h2>
        <span className="count-badge">{rows.length}</span>
      </div>
      <DataTable page={page} rows={rows} onRowClick={setSel} />
      {sel && <DetailModal page={page} entry={sel} onClose={() => setSel(null)} />}
    </div>
  );
}

/** Group page: several sub-tables (e.g. certificates local/remote/ca). */
export function GroupPage({ page, vdomRoot }) {
  const [openChild, setOpenChild] = useState(0);
  const child = page.children[openChild];
  const rows = useMemo(() => getEntries(vdomRoot, child.configName.trim()), [vdomRoot, child]);
  const [sel, setSel] = useState(null);
  return (
    <div>
      <div className="page-header">
        <h2>{page.menu} :: {page.title}</h2>
      </div>
      <div className="toolbar" style={{ marginBottom: 10 }}>
        {page.children.map((c, i) => (
          <button key={c.title} className={'btn' + (i === openChild ? ' primary' : '')} onClick={() => setOpenChild(i)}>
            {c.title}
          </button>
        ))}
        <span className="readonly-flag"><span className="dot" /> READ-ONLY</span>
      </div>
      <DataTable page={child} rows={rows} onRowClick={setSel} />
      {sel && <DetailModal page={child} entry={sel} titlePrefix={child.title.replace(/s$/, '')} onClose={() => setSel(null)} />}
    </div>
  );
}

/** Settings page: renders "get/set/unset" listings as FortiGUI setting cards. */
export function SettingsPage({ page, vdomRoot }) {
  const data = useMemo(() => {
    const cfgs = findConfigs(vdomRoot, page.configName.trim());
    const props = [];
    const seen = new Set();
    for (const c of cfgs) {
      // direct sets inside the config block
      for (const [k, v] of c.sets) if (!seen.has(k)) { seen.add(k); props.push([k, v]); }
      // get/set listing lines captured in raw
      for (const l of c.raw) {
        const m = l.match(/^(get|set)\s+([A-Za-z0-9_\-]+)\s+(.*)$/);
        if (m) {
          const k = m[2].toLowerCase(), v = m[3].replace(/^"|"$/g, '');
          if (!seen.has(k)) { seen.add(k); props.push([k, v]); }
        }
      }
    }
    return props;
  }, [page, vdomRoot]);

  const groups = useMemo(() => {
    const out = page.groups.map(g => ({ title: g.title, items: [] }));
    for (const p of data) {
      let idx = page.groups.findIndex(g => g.match(p[0]));
      if (idx < 0) idx = out.length - 1;
      out[idx].items.push(p);
    }
    return out.filter(g => g.items.length);
  }, [data, page]);

  return (
    <div>
      <div className="page-header">
        <h2>{page.menu} :: {page.title}</h2>
        <span className="tag orange">read-only view of backup values</span>
      </div>
      <div className="settings-wrap">
        {groups.map(g => (
          <div className="settings-card" key={g.title}>
            <div className="sc-head">{g.title}</div>
            <table><tbody>
              {g.items.map(([k, v]) => (
                <tr key={k}><td className="k">{prettyKey(k)}</td><td className="v">{maskIfSecret(k, v)}</td></tr>
              ))}
            </tbody></table>
          </div>
        ))}
        {groups.length === 0 && (
          <div className="settings-card"><div className="sc-head">No values</div>
            <div style={{ padding: 14, color: '#8a969f' }}>Section “{page.configName}” not found in this configuration backup.</div>
          </div>
        )}
      </div>
    </div>
  );
}

function prettyKey(k) {
  return k.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
function maskIfSecret(k, v) {
  if (/secret|password|passwd|token/i.test(k)) return '••••••••';
  return v;
}

/** All-sections fallback page. */
export function SectionsPage({ page, parsed, vdomRoot }) {
  const [q, setQ] = useState('');
  const sections = useMemo(() => {
    const out = [];
    const walk = (node, prefix, depth) => {
      for (const ch of node.children) {
        if (ch.type === 'config') {
          const full = prefix ? prefix + ' ' + ch.name : ch.name;
          const edits = ch.children.filter(c => c.type === 'edit').length;
          out.push({ path: full, edits, depth });
          if (depth < 2) walk(ch, full, depth + 1);
        }
      }
    };
    walk(vdomRoot, '', 0);
    return out;
  }, [vdomRoot]);

  const filtered = q ? sections.filter(s => s.path.toLowerCase().includes(q.toLowerCase())) : sections;

  return (
    <div>
      <div className="page-header">
        <h2>{page.menu} :: {page.title}</h2>
        <span className="count-badge">{filtered.length}</span>
      </div>
      <div className="toolbar">
        <input className="filter-input" placeholder="Filter sections..." value={q} onChange={e => setQ(e.target.value)} />
        <span style={{ color: '#8a969f' }}>Every “config …” block found in the backup, including sections not mapped to a GUI page.</span>
      </div>
      <div className="sections-list">
        {filtered.map(s => (
          <div className="section-item" key={s.path} style={{ marginLeft: Math.min(s.depth, 2) * 8 }}>
            <div className="path">config {s.path}</div>
            <div className="cnt">{s.edits} entries</div>
          </div>
        ))}
      </div>
    </div>
  );
}
