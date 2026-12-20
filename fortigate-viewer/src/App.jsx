import React, { useMemo, useRef, useState } from 'react';
import { parseConfig } from './lib/parser.js';
import { buildSearchIndex, PAGES } from './lib/pages.js';
import { Sidebar, MenuBar } from './components/Nav.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { TablePage, GroupPage, SettingsPage, SectionsPage } from './components/Pages.jsx';

export default function App() {
  const [parsed, setParsed] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activePageId, setActivePageId] = useState('dashboard');
  const [vdomName, setVdomName] = useState('root');
  const [query, setQuery] = useState('');
  const fileRef = useRef(null);

  const searchIndex = useMemo(() => (parsed ? buildSearchIndex(parsed) : []), [parsed]);

  const loadText = (text, name) => {
    setBusy(true);
    setError('');
    // let the browser paint the spinner before parsing big files
    setTimeout(() => {
      try {
        const p = parseConfig(text);
        if (!p.root.children.length && p.totalLines < 3) throw new Error('File appears to be empty.');
        setParsed(p);
        setFileName(name);
        setVdomName('root');
        setActivePageId('dashboard');
      } catch (e) {
        setError('Failed to parse configuration: ' + e.message);
      } finally {
        setBusy(false);
      }
    }, 30);
  };

  const onFile = f => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result), f.name);
    reader.onerror = () => setError('Could not read file.');
    reader.readAsText(f);
  };

  const loadSample = async () => {
    try {
      const res = await fetch('sample/sample.conf');
      if (!res.ok) throw new Error('sample not found');
      loadText(await res.text(), 'sample.conf');
    } catch (e) {
      setError('Sample config unavailable: ' + e.message);
    }
  };

  if (!parsed) return <LoginScreen onFile={onFile} onLoadSample={loadSample} error={error} busy={busy} fileRef={fileRef} />;

  const vdom = parsed.vdoms.find(v => v.name === vdomName) || parsed.vdoms[0];
  const page = PAGES.find(p => p.id === activePageId);
  const activeMenu = activePageId === 'dashboard' ? 'Dashboard' : (page ? page.menu : 'Dashboard');

  const navigate = id => { setActivePageId(id); setQuery(''); };
  const onMenu = m => {
    if (m === 'Dashboard') return navigate('dashboard');
    const first = PAGES.find(p => p.menu === m);
    if (first) navigate(first.id);
  };

  const results = query.trim().length >= 2
    ? searchIndex.filter(it => it.hay.includes(query.trim().toLowerCase())).slice(0, 40)
    : [];

  const versionShort = (parsed.meta.version.match(/v(\d+\.\d+\.\d+)/) || [])[1] || parsed.meta.version || '?';

  return (
    <div className="app-shell">
      {/* top bar */}
      <header className="topbar">
        <span className="brand"><span className="fg-logo-badge">F</span> FortiGate</span>
        <span className="host">🖥 {parsed.meta.hostname}</span>
        <span style={{ opacity: .75 }}>FortiOS {versionShort}</span>
        <span className="spacer" />

        <div className="searchbox">
          <input
            placeholder="Search objects, IPs, policies…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoComplete="off"
          />
          <span className="icon">🔍</span>
          {query.trim().length >= 2 && (
            <div className="search-results">
              {results.length === 0 && <div className="sr-empty">No matches for “{query}”.</div>}
              {results.map((r, i) => (
                <div key={i} className="sr-item" onClick={() => navigate(r.pageId)}>
                  <b>{r.label}</b>
                  <div className="sr-path">{r.menu} › {r.submenu} — {r.sub}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {parsed.vdoms.length > 1 && (
          <select className="vdom-select" value={vdomName} onChange={e => setVdomName(e.target.value)} title="VDOM">
            {parsed.vdoms.map(v => <option key={v.name} value={v.name}>VDOM: {v.name}</option>)}
          </select>
        )}

        <button className="upload-btn" onClick={() => fileRef.current.click()}>⇪ Load .conf</button>
        <input ref={fileRef} type="file" accept=".conf,.txt,text/plain" style={{ display: 'none' }}
               onChange={e => onFile(e.target.files[0])} />

        <span className="user-chip"><span className="avatar">A</span> admin</span>
      </header>

      {/* menu bar */}
      <MenuBar activeMenu={activeMenu} onMenu={onMenu} />

      <div className="body-wrap">
        <Sidebar activePageId={activePageId} onNavigate={navigate} />

        <main className="content">
          {!page && activePageId === 'dashboard' &&
            <Dashboard parsed={parsed} vdomRoot={vdom.root} onNavigate={navigate} />}

          {page && page.kind === 'table' && <TablePage page={page} vdomRoot={vdom.root} />}
          {page && page.kind === 'group' && <GroupPage page={page} vdomRoot={vdom.root} />}
          {page && page.kind === 'settings' && <SettingsPage page={page} vdomRoot={vdom.root} />}
          {page && page.kind === 'sections' && <SectionsPage page={page} parsed={parsed} vdomRoot={vdom.root} />}

          <div className="footer-strip">
            <span>File: {fileName}</span>
            <span>{parsed.totalLines.toLocaleString()} lines parsed</span>
            <span>Mode: READ-ONLY offline viewer</span>
            <span style={{ marginLeft: 'auto' }}>Snapshot rendered entirely in your browser — no device connection, no database.</span>
          </div>
        </main>
      </div>
    </div>
  );
}

function LoginScreen({ onFile, onLoadSample, error, busy, fileRef }) {
  const [drag, setDrag] = useState(false);
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="brandline">
          <span className="fg-logo-badge">F</span>
          <div>
            <h1 style={{ margin: 0 }}>FortiGate Config Viewer</h1>
            <div style={{ color: '#6d7b85', fontSize: 12 }}>Offline FortiOS-style GUI for .conf backups</div>
          </div>
        </div>
        <p className="sub" style={{ marginTop: 16 }}>
          Load a FortiGate configuration backup to browse it as if logged into the device.
        </p>

        <div
          className={'dropzone' + (drag ? ' drag' : '')}
          onClick={() => fileRef.current.click()}
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}
        >
          <div className="big">📄</div>
          <div><b>Drop your FortiGate .conf backup here</b></div>
          <div style={{ fontSize: 11, marginTop: 4 }}>or click to browse — parsing happens 100% locally in your browser</div>
        </div>
        <input ref={fileRef} type="file" accept=".conf,.txt,text/plain" style={{ display: 'none' }}
               onChange={e => onFile(e.target.files[0])} />

        <div className="login-actions">
          <button className="btn primary" onClick={onLoadSample}>▶ Load demo config</button>
          {busy && <span style={{ color: '#6d7b85' }}>Parsing…</span>}
        </div>

        {error && <div className="login-error">⚠ {error}</div>}

        <div className="login-note">
          ℹ This tool never connects to any device and stores nothing on a server. It only simulates the look &amp; feel of the
          FortiGate GUI for viewing configuration backups (read-only). Not affiliated with Fortinet.
        </div>
      </div>
    </div>
  );
}
