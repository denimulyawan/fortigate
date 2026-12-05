import React, { useMemo } from 'react';
import { getEntries, findConfigs } from '../lib/parser.js';

export function Dashboard({ parsed, vdomRoot, onNavigate }) {
  const stats = useMemo(() => {
    const r = vdomRoot;
    const ifaces = getEntries(r, 'system interface');
    return {
      interfaces: ifaces.length,
      policies: getEntries(r, 'firewall policy').length,
      addresses: getEntries(r, 'firewall address').length,
      services: getEntries(r, 'firewall service custom').length,
      routes: getEntries(r, 'router static').length,
      ipsec: getEntries(r, 'vpn ipsec phase1-interface').length,
      users: getEntries(r, 'user local').length,
      dhcp: getEntries(r, 'system dhcp server').length,
      vdoms: parsed.vdoms.length - 1,
    };
  }, [vdomRoot, parsed]);

  const sys = findConfigs(vdomRoot, 'system global')[0];
  const g = sys ? sys.set : {};

  const ifaceTypes = useMemo(() => {
    const m = {};
    for (const e of getEntries(vdomRoot, 'system interface')) {
      const t = e.set['type'] || 'physical';
      m[t] = (m[t] || 0) + 1;
    }
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [vdomRoot]);

  const maxType = Math.max(1, ...ifaceTypes.map(t => t[1]));

  const allowAccessCount = useMemo(() => {
    let n = 0;
    for (const e of getEntries(vdomRoot, 'system interface')) {
      if ((e.set['allowaccess'] || '').includes('https')) n++;
    }
    return n;
  }, [vdomRoot]);

  return (
    <div>
      <div className="page-header">
        <h2>Dashboard :: Status</h2>
        <span className="tag blue">Offline Config Snapshot</span>
      </div>

      <div className="dash-grid">
        <div className="dash-card"><div className="num">{stats.interfaces}</div><div className="lbl">Network Interfaces</div></div>
        <div className="dash-card green"><div className="num">{stats.policies}</div><div className="lbl">Firewall Policies</div></div>
        <div className="dash-card"><div className="num">{stats.addresses}</div><div className="lbl">Addresses / Groups</div></div>
        <div className="dash-card orange"><div className="num">{stats.ipsec}</div><div className="lbl">IPsec Tunnels</div></div>
        <div className="dash-card"><div className="num">{stats.routes}</div><div className="lbl">Static Routes</div></div>
        <div className="dash-card red"><div className="num">{stats.users}</div><div className="lbl">Local Users</div></div>
      </div>

      <div className="widget-row">
        <div className="widget">
          <div className="w-head">📦 Widget: Configuration Summary (from backup file)</div>
          <div className="w-body">
            <table className="kv-list">
              <tbody>
                <tr><td>Hostname</td><td><b>{parsed.meta.hostname}</b></td></tr>
                <tr><td>FortiOS Version</td><td>{parsed.meta.version || '—'}</td></tr>
                <tr><td>Serial Number</td><td>{parsed.meta.serial || '—'}</td></tr>
                <tr><td>VDOM Mode</td><td>{stats.vdoms > 0 ? 'Multiple VDOM (' + (stats.vdoms + 1) + ')' : 'Single VDOM'}</td></tr>
                <tr><td>Config lines parsed</td><td>{parsed.totalLines.toLocaleString()}</td></tr>
                <tr><td>Firewall Services (custom)</td><td>{stats.services}</td></tr>
                <tr><td>DHCP Servers</td><td>{stats.dhcp}</td></tr>
                <tr><td>Admin-HTTPS Interfaces</td><td>{allowAccessCount}</td></tr>
                <tr><td>Timezone</td><td>{g['timezone'] || '—'}</td></tr>
                <tr><td>Admin Lockout / Idle Timeout</td><td>{g['admin-lockout-threshold'] || '—'} / {g['admin-idle-timeout'] || '—'} min</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="widget">
          <div className="w-head">🔀 Interface Types</div>
          <div className="w-body bar-list">
            {ifaceTypes.map(([t, n]) => (
              <div className="bar-item" key={t}>
                <div className="bar-lbl"><span>{t}</span><span>{n}</span></div>
                <div className="bar-track"><div className="bar-fill" style={{ width: (100 * n / maxType) + '%' }} /></div>
              </div>
            ))}
            {ifaceTypes.length === 0 && <span style={{ color: '#8a969f' }}>No interfaces found.</span>}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 12 }} className="widget">
        <div className="w-head">⚡ Quick Access</div>
        <div className="w-body toolbar">
          <button className="btn" onClick={() => onNavigate('interfaces')}>Network › Interfaces</button>
          <button className="btn" onClick={() => onNavigate('firewall-policy')}>Policy &amp; Objects › Firewall Policy</button>
          <button className="btn" onClick={() => onNavigate('addresses')}>Addresses</button>
          <button className="btn" onClick={() => onNavigate('static-routes')}>Static Routes</button>
          <button className="btn" onClick={() => onNavigate('ipsec')}>IPsec Tunnels</button>
          <button className="btn" onClick={() => onNavigate('users')}>Users</button>
          <button className="btn" onClick={() => onNavigate('sys-settings')}>System Settings</button>
          <button className="btn" onClick={() => onNavigate('other-sections')}>All Config Sections</button>
        </div>
      </div>
    </div>
  );
}
