/*
 * Mapping between FortiGate config sections and GUI pages.
 * Each page: { id, menu, submenu, title, icon, kind, configName, columns, fields }
 *  kind: 'table'    -> list of edit blocks under `config <configName>`
 *        'settings' -> "get/set" listing entries (system settings style)
 *        'raw'      -> show raw section lines
 */
import { getEntries, findConfigs, stripQuotes } from './parser.js';

const yesNo = v => (v === 'enable' ? '✔' : v === 'disable' ? '✘' : v || '');

export const PAGES = [
  // ---------------- Network ----------------
  {
    id: 'interfaces', menu: 'Network', submenu: 'Interfaces', title: 'Interfaces',
    kind: 'table', configName: 'system interface',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'alias', label: 'Alias' },
      { key: 'type', label: 'Type' },
      { key: 'ip', label: 'IP/Netmask', get: e => { const ip = e.set['ip']; return ip && !/^0\.0\.0\.0\/32$/.test(ip) ? ip : '—'; } },
      { key: 'status', label: 'Status', get: e => (e.set['status'] || 'up') === 'down' ? 'Down' : 'Up' },
      { key: 'role', label: 'Role', get: e => e.set['role'] || '—' },
      { key: 'allowaccess', label: 'Administrative Access', get: e => (e.set['allowaccess'] || '').split(/\s+/).filter(Boolean).join(', ') || 'None' },
    ],
    detailFields: [
      ['name', 'Name'], ['alias', 'Alias'], ['type', 'Type'], ['mode', 'Mode'],
      ['ip', 'IP/Netmask'], ['gateway-ip', 'Gateway'], ['status', 'Status'],
      ['role', 'Role'], ['allowaccess', 'Administrative Access'], ['mtu-override', 'MTU Override'],
      ['mtu', 'MTU'], ['speed-mode', 'Speed Mode'], ['description', 'Description'], ['vdom', 'VDOM'],
    ],
  },
  {
    id: 'static-routes', menu: 'Network', submenu: 'Static Routes', title: 'Static Routes',
    kind: 'table', configName: 'router static',
    columns: [
      { key: 'seq', label: 'Sequence', from: 'edit' },
      { key: 'dst', label: 'Destination' },
      { key: 'gateway', label: 'Gateway' },
      { key: 'device', label: 'Interface' },
      { key: 'distance', label: 'Distance' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status', get: e => yesNo(e.set['status'] || 'enable') },
    ],
    detailFields: [
      ['dst', 'Destination'], ['gateway', 'Gateway'], ['device', 'Interface'],
      ['distance', 'Distance'], ['priority', 'Priority'], ['status', 'Status'],
      ['comment', 'Comment'], ['blackhole', 'Blackhole'], ['dynamic-gateway', 'Dynamic Gateway'],
    ],
  },
  {
    id: 'dns', menu: 'Network', submenu: 'DNS', title: 'DNS Server',
    kind: 'table', configName: 'system dns',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'ip', label: 'DNS Servers', get: e => e.sets.filter(([k]) => k === 'server').map(([, v]) => v).join(', ') || '—' },
      { key: 'lookup', label: 'Lookup Hostname', get: e => e.set['lookup'] || '' },
      { key: 'interface', label: 'Interface', get: e => e.set['interface'] || 'any' },
    ],
    detailFields: [['lookup', 'Lookup Hostname'], ['interface', 'Interface'], ['cache-ttl', 'Cache TTL']],
  },
  {
    id: 'zones', menu: 'Network', submenu: 'Zones', title: 'Zones',
    kind: 'table', configName: 'zone',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'interfaces', label: 'Interfaces', get: e => e.set['interface'] || '' },
      { key: 'mode', label: 'Mode' },
    ],
    detailFields: [['interface', 'Interfaces'], ['net-isolation', 'Net Isolation'], ['description', 'Description']],
  },
  {
    id: 'vlans', menu: 'Network', submenu: 'VLANS', title: 'Interfaces - VLAN',
    kind: 'table', configName: 'system interface',
    filter: e => (e.set['type'] || '') === 'vlan',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'alias', label: 'Alias' },
      { key: 'interface', label: 'Parent Interface' },
      { key: 'vlanid', label: 'VLAN ID' },
      { key: 'ip', label: 'IP/Netmask' },
    ],
    detailFields: [['interface', 'Parent Interface'], ['vlanid', 'VLAN ID'], ['ip', 'IP/Netmask'], ['alias', 'Alias']],
  },
  {
    id: 'dhcp', menu: 'Network', submenu: 'DHCP', title: 'DHCP Server',
    kind: 'table', configName: 'system dhcp server',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'interface', label: 'Interface' },
      { key: 'subnet', label: 'Subnet' },
      { key: 'range', label: 'DHCP Range', get: e => `${e.set['start-ip'] || ''} - ${e.set['end-ip'] || ''}` },
      { key: 'dns', label: 'DNS Server', get: e => e.set['default-gateway'] ? (e.set['dns-server1'] || '') : '' },
      { key: 'status', label: 'Status', get: e => yesNo(e.set['status'] || 'enable') },
    ],
    detailFields: [
      ['interface', 'Interface'], ['subnet', 'Subnet'], ['ip-range', 'IP Range'],
      ['default-gateway', 'Default Gateway'], ['dns-server1', 'DNS Server1'], ['dns-server2', 'DNS Server2'],
      ['lease-time', 'Lease Time'], ['status', 'Status'],
    ],
  },
  {
    id: 'links', menu: 'Network', submenu: 'Links', title: 'Interfaces - Aggregate',
    kind: 'table', configName: 'system interface',
    filter: e => (e.set['type'] || '') === 'aggregate',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'alias', label: 'Alias' },
      { key: 'members', label: 'Members' },
      { key: 'ip', label: 'IP/Netmask' },
    ],
    detailFields: [['interface', 'Members'], ['min-links', 'Min Links'], ['algorithm', 'Load Balance Algo'], ['ip', 'IP/Netmask']],
  },
  {
    id: 'tunnels', menu: 'Network', submenu: 'Tunnels', title: 'Interfaces - Tunnel',
    kind: 'table', configName: 'system interface',
    filter: e => ['tunnel', 'gre', 'ipip', 'pim', 'keepalive-tunnel'].includes(e.set['type']),
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type' },
      { key: 'remote', label: 'Remote Gateway' },
      { key: 'ip', label: 'IP/Netmask' },
    ],
    detailFields: [['type', 'Type'], ['remote-ip', 'Remote Gateway'], ['local-ip', 'Local Gateway'], ['ip', 'IP/Netmask'], ['ttl', 'TTL']],
  },
  {
    id: 'switch', menu: 'Network', submenu: 'Switching', title: 'Switch Interfaces',
    kind: 'table', configName: 'system switch',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'stp', label: 'STP', get: e => yesNo(e.set['stp']) },
      { key: 'hello', label: 'Hello Time' },
    ],
    detailFields: [['stp', 'STP'], ['hello-time', 'Hello Time'], ['max-age', 'Max Age'], ['forward-delay', 'Forward Delay']],
  },

  // ---------------- Policy & Objects ----------------
  {
    id: 'firewall-policy', menu: 'Policy & Objects', submenu: 'Firewall Policy', title: 'Firewall Policy',
    kind: 'table', configName: 'firewall policy',
    columns: [
      { key: 'id', label: 'ID', from: 'edit' },
      { key: 'name', label: 'Name', get: e => e.set['name'] || '(unnamed)' },
      { key: 'srcintf', label: 'Source Interface(s)' },
      { key: 'dstintf', label: 'Destination Interface(s)' },
      { key: 'srcaddr', label: 'Source Address(es)', get: e => shortenList(e.set['srcaddr']) },
      { key: 'dstaddr', label: 'Destination Address(es)', get: e => shortenList(e.set['dstaddr']) },
      { key: 'action', label: 'Action', get: e => (e.set['action'] || 'DENY').toUpperCase() },
      { key: 'status', label: 'Enabled', get: e => yesNo(e.set['status'] || 'enable') },
      { key: 'profile', label: 'Security Profile', get: e => e.set['ssl-ssh-profile'] || e.set['av-profile'] || 'None' },
    ],
    detailFields: [
      ['name', 'Name'], ['srcintf', 'Source Interface(s)'], ['dstintf', 'Destination Interface(s)'],
      ['srcaddr', 'Source Address(es)'], ['dstaddr', 'Destination Address(es)'],
      ['service', 'Service(s)'], ['action', 'Action'], ['status', 'Status'],
      ['logtraffic', 'Log Traffic'], ['schedule', 'Schedule'], ['profile', 'Security Profile'],
      ['nat', 'NAT'], ['poolname', 'IP Pool Name'], ['comments', 'Comments'], ['uuid', 'UUID'],
    ],
  },
  {
    id: 'addresses', menu: 'Policy & Objects', submenu: 'Addresses', title: 'Addresses',
    kind: 'table', configName: 'firewall address',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type' },
      { key: 'subnet', label: 'IP/Network Mask / Range / Country' , get: e => e.set['subnet'] || e.set['start-ip'] || e.set['country'] || '' },
      { key: 'visibility', label: 'Visibility', get: e => yesNo(e.set['visibility'] || 'enable') },
      { key: 'members', label: 'Members', get: e => shortenList(membersOf(e)) },
    ],
    detailFields: [
      ['name', 'Name'], ['type', 'Type'], ['subnet', 'IP/Network Mask'],
      ['interface', 'Interface'], ['geodata', 'Continent/Country/Region'],
      ['start-ip', 'Start IP'], ['end-ip', 'End IP'], ['visibility', 'Visibility'],
      ['allow-routing', 'Allow Routing'], ['comment', 'Comment'], ['color', 'Color'],
    ],
  },
  {
    id: 'services', menu: 'Policy & Objects', submenu: 'Services', title: 'Services',
    kind: 'table', configName: 'firewall service custom',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'protocol', label: 'Protocol' },
      { key: 'ports', label: 'Port Range', get: e => e.set['portrange'] || '' },
      { key: 'srcports', label: 'Source Port Range' },
      { key: 'visibility', label: 'Visibility', get: e => yesNo(e.set['visibility'] || 'enable') },
    ],
    detailFields: [
      ['name', 'Name'], ['protocol', 'Protocol'], ['portrange', 'Destination Port Range'],
      ['srcportrange', 'Source Port Range'], ['tcp-portrange', 'TCP Port Range'],
      ['udp-portrange', 'UDP Port Range'], ['visibility', 'Visibility'], ['comment', 'Comment'], ['color', 'Color'],
    ],
  },
  {
    id: 'policy-routes', menu: 'Policy & Objects', submenu: 'Policy Routes', title: 'Policy Routes',
    kind: 'table', configName: 'router policy',
    columns: [
      { key: 'seq', label: 'Sequence', from: 'edit' },
      { key: 'srcaddr', label: 'Source Address(es)' },
      { key: 'dstaddr', label: 'Destination Address(es)' },
      { key: 'gw', label: 'Gateway' },
      { key: 'status', label: 'Status', get: e => yesNo(e.set['status'] || 'enable') },
    ],
    detailFields: [['srcaddr', 'Source Address(es)'], ['dstaddr', 'Destination Address(es)'], ['gateway', 'Gateway'], ['interface', 'Interface'], ['status', 'Status']],
  },
  {
    id: 'schedules', menu: 'Policy & Objects', submenu: 'Schedules', title: 'Schedules',
    kind: 'table', configName: ' firewall schedule',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type' },
      { key: 'start', label: 'Start' },
      { key: 'end', label: 'End' },
    ],
    detailFields: [['type', 'Type'], ['start', 'Start'], ['end', 'End'], ['day', 'Day'], ['time', 'Time']],
  },
  {
    id: 'vip', menu: 'Policy & Objects', submenu: 'Virtual IPs', title: 'Virtual IPs',
    kind: 'table', configName: 'firewall vip',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type' },
      { key: 'extip', label: 'External IP Address/Range', get: e => e.set['extip'] || e.set['extip-range'] || '' },
      { key: 'mapip', label: 'Mapped IP Address/Range', get: e => e.set['mappedip'] || e.set['portmapping'] || '' },
    ],
    detailFields: [['type', 'Type'], ['extip', 'External IP Address/Range'], ['mappedip', 'Mapped IP Address/Range'], ['portmapping', 'Port Forwarding'], ['color', 'Color']],
  },
  {
    id: 'profiles', menu: 'Policy & Objects', submenu: 'Security Profiles', title: 'Security Profiles',
    kind: 'group',
    children: [
      { title: 'SSL/SSH Inspection', configName: 'ssl ssh-profile', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'inspection-mode', label: 'Inspection Mode' }] },
      { title: 'AntiVirus', configName: 'virus proto', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'exempt', label: 'Exempt', get: e => e.set['exempt'] || '—' }] },
      { title: 'Web Filter', configName: 'webfilter ftgd-local-cat', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'id', label: 'ID' }] },
    ],
  },

  // ---------------- VPN ----------------
  {
    id: 'ipsec', menu: 'VPN', submenu: 'IPsec tunnels', title: 'IPsec Tunnels (Phase 1)',
    kind: 'table', configName: 'vpn ipsec phase1-interface',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'interface', label: 'Interface' },
      { key: 'remotegw', label: 'Remote Gateway', get: e => e.set['remote-gw'] || 'auto-negotiate' },
      { key: 'mode', label: 'Mode', get: e => e.set['mode'] || 'main' },
      { key: 'ike', label: 'IKE Version' },
      { key: 'auth', label: 'Authentication', get: e => e.set['authentication'] || 'psk' },
      { key: 'comments', label: 'Comments' },
    ],
    detailFields: [
      ['interface', 'Interface'], ['local-gw', 'Local Gateway'], ['remote-gw', 'Remote Gateway'],
      ['mode', 'Mode'], ['ike-version', 'IKE Version'], ['authentication', 'Authentication Method'],
      ['psksecret', 'Pre-shared Key'], ['peertype', 'Peer ID Type'], ['peerid', 'Peer ID'],
      ['exchange-ip', 'Exchange IP'], ['dpd', 'Dead Peer Detection'], ['auto-negotiate', 'Auto Negotiate'],
      ['comments', 'Comments'],
    ],
  },
  {
    id: 'ipsec-phase2', menu: 'VPN', submenu: 'Phase 2 selectors', title: 'IPsec Phase 2 Selectors',
    kind: 'table', configName: 'vpn ipsec phase2-selector',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'phase1', label: 'Phase 1' },
      { key: 'addrs', label: 'Local Address(es)', get: e => shortenList(e.set['local-addr']) },
      { key: 'peeraddrs', label: 'Peer Address(es)', get: e => shortenList(e.set['peer-addr']) },
      { key: 'protocol', label: 'Protocol' },
    ],
    detailFields: [['phase1', 'Phase 1 Interface'], ['local-addr', 'Local Address(es)'], ['peer-addr', 'Peer Address(es)'], ['protocol', 'Protocol'], ['spi', 'SPI']],
  },
  {
    id: 'sslvpn', menu: 'VPN', submenu: 'SSL-VPN Portal', title: 'SSL-VPN Information',
    kind: 'settings', configName: 'vpn ssl',
    groups: [
      { title: 'Portal', match: p => /^portal|^ssl/.test(p) || p === 'port' },
      { title: 'Realms', match: p => /realm/.test(p) },
      { title: 'Other', match: () => true },
    ],
  },

  // ---------------- User & Authentication ----------------
  {
    id: 'users', menu: 'User & Authentication', submenu: 'User Definition', title: 'Users',
    kind: 'table', configName: 'user local',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type', get: e => e.set['type'] || 'password' },
      { key: 'status', label: 'Status', get: e => yesNo(e.set['status'] || 'enable') },
      { key: 'groups', label: 'Group Membership', get: e => e.set['group'] || '' },
      { key: 'email', label: 'E-mail Address' },
    ],
    detailFields: [
      ['type', 'Type'], ['passwd', 'Password'], ['status', 'Status'],
      ['two-factor', 'Two-factor Authentication'], ['email-to', 'E-mail Address'],
      ['sms-phone', 'SMS Phone Number'], ['auth-constr', 'Auth Constraint'], ['group', 'Group Membership'],
    ],
  },
  {
    id: 'usergroups', menu: 'User & Authentication', submenu: 'User Groups', title: 'User Groups',
    kind: 'table', configName: 'user group',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'members', label: 'Members', get: e => shortenList(membersOf(e)) },
      { key: 'type', label: 'Type', get: e => e.set['type'] || 'firewall' },
    ],
    detailFields: [['type', 'Type'], ['group', 'Groups'], ['description', 'Description']],
  },
  {
    id: 'ca', menu: 'User & Authentication', submenu: 'Certificate Tools', title: 'Certificates',
    kind: 'group',
    children: [
      { title: 'Local Certificate', configName: 'vpn certificate local', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'status', label: 'Status' }, { key: 'comments', label: 'Comments' }] },
      { title: 'Remote Certificate', configName: 'vpn certificate remote', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'format', label: 'Format' }] },
      { title: 'CA Certificate', configName: 'vpn certificate ca', columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'comments', label: 'Comments' }] },
    ],
  },
  {
    id: 'radius', menu: 'User & Authentication', submenu: 'RADIUS Servers', title: 'RADIUS Servers',
    kind: 'table', configName: 'radius',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'server', label: 'Server', get: e => e.sets.filter(([k]) => k === 'server').map(([, v]) => v).join(', ') },
      { key: 'timeout', label: 'Timeout' },
      { key: 'authenticate', label: 'Authenticate Only', get: e => yesNo(e.set['authenticate-only']) },
    ],
    detailFields: [['timeout', 'Timeout'], ['retrytime', 'Retry Time'], ['authenticate-only', 'Authenticate Only'], ['sfr-enable', 'FortiToken Sync']],
  },

  // ---------------- WiFi & Switch ----------------
  {
    id: 'wifi-ap', menu: 'WiFi & Switch Controller', submenu: 'Managed APs', title: 'Managed Access Points',
    kind: 'table', configName: 'wifi ap profile',
    columns: [
      { key: 'name', label: 'Profile Name', from: 'edit' },
      { key: 'ssid', label: 'SSID', get: e => e.children.flatMap(c => c.type === 'config' && c.name.toLowerCase() === 'ssid' ? c.children.map(s => s.name) : []).join(', ') },
    ],
    detailFields: [['comment', 'Comment'], ['scheduler', 'Scheduler']],
  },
  {
    id: 'switch-controller', menu: 'WiFi & Switch Controller', submenu: 'FortiSwitch Manager', title: 'FortiSwitch Global',
    kind: 'settings', configName: 'system switch-controller global',
    groups: [{ title: 'Settings', match: () => true }],
  },

  // ---------------- System ----------------
  {
    id: 'sys-settings', menu: 'System', submenu: 'Settings', title: 'System Settings',
    kind: 'settings', configName: 'system global',
    groups: [
      { title: 'Basic', match: p => ['hostname', 'timezone', 'admin-sess-no-bind', 'geo-ip-mode'].includes(p) },
      { title: 'Administration', match: p => /^admin/.test(p) },
      { title: 'Other', match: () => true },
    ],
  },
  {
    id: 'sys-dns', menu: 'System', submenu: 'DNS Server', title: 'System DNS',
    kind: 'settings', configName: 'system dns',
    groups: [{ title: 'DNS', match: () => true }],
  },
  {
    id: 'ha', menu: 'System', submenu: 'HA', title: 'High Availability',
    kind: 'settings', configName: 'system ha',
    groups: [{ title: 'HA Configuration', match: () => true }],
  },
  {
    id: 'vdoms', menu: 'System', submenu: 'VDOMs', title: 'Virtual Domains',
    kind: 'table', configName: 'system vdom',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'comments', label: 'Comments' },
    ],
    detailFields: [['comments', 'Comments']],
  },
  {
    id: 'api-user', menu: 'System', submenu: 'API Users', title: 'API Users',
    kind: 'table', configName: 'system api-user',
    columns: [
      { key: 'name', label: 'Name', from: 'edit' },
      { key: 'type', label: 'Type' },
      { key: 'accprofile', label: 'Access Profile' },
    ],
    detailFields: [['type', 'Type'], ['accprofile', 'Access Profile'], ['vdom', 'VDOM'], ['comments', 'Comments']],
  },
  {
    id: 'acme', menu: 'System', submenu: 'ACME', title: 'ACME Server',
    kind: 'table', configName: 'system acme',
    columns: [{ key: 'name', label: 'Name', from: 'edit' }, { key: 'server', label: 'Server URL' }, { key: 'status', label: 'Status', get: e => yesNo(e.set['status']) }],
    detailFields: [['server', 'Server URL'], ['eab', 'EAB'], ['rsa-key-size', 'RSA Key Size']],
  },
  {
    id: 'other-sections', menu: 'System', submenu: 'Other Config Sections', title: 'All Config Sections',
    kind: 'sections',
  },
];

function shortenList(v) {
  if (!v) return '';
  const parts = String(v).match(/"[^"]*"|\S+/g) || [];
  return parts.length > 3 ? parts.slice(0, 3).join(', ') + ` (+${parts.length - 3})` : parts.join(', ');
}

/** Member names of an address-group / user-group edit block. */
export function membersOf(e) {
  if (e.set['member']) return e.set['member'];
  for (const c of e.children) {
    if (c.type === 'config' && /member|set/.test(c.name.toLowerCase())) {
      return c.children.filter(x => x.type === 'edit').map(x => x.name).join(' ');
    }
  }
  return '';
}

/** Resolve a cell value for a column descriptor against an edit block. */
export function cellValue(col, e) {
  if (col.get) return col.get(e);
  if (col.from === 'edit') return e.name;
  const v = e.set[col.key];
  return v === undefined ? '' : v;
}

// helpers attached to edit blocks used above
export function installBlockHelpers() {
  if (installBlockHelpers.done) return;
  installBlockHelpers.done = true;
}

/** Return rows for a table page: array of edit blocks with helper getters. */
export function getPageRows(page, cfgRoot) {
  if (page.kind !== 'table') return [];
  let entries = getEntries(cfgRoot, page.configName.trim());
  if (page.filter) entries = entries.filter(page.filter);
  return entries;
}

/** All top-level config sections found in the tree (for fallback listing). */
export function listSections(root) {
  const out = [];
  const walk = (node, prefix) => {
    for (const ch of node.children) {
      if (ch.type === 'config') {
        const full = prefix ? prefix + ' ' + ch.name : ch.name;
        const edits = ch.children.filter(c => c.type === 'edit').length;
        out.push({ path: full, edits, node: ch });
        walk(ch, full);
      }
    }
  };
  walk(root, '');
  return out;
}

/** Build flat searchable index across everything parsed. */
export function buildSearchIndex(parsed) {
  const items = [];
  const seen = new Set();
  const add = (pageId, menu, submenu, label, sub, keywords) => {
    const key = pageId + '|' + label + '|' + sub;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ pageId, menu, submenu, label, sub, hay: (label + ' ' + sub + ' ' + keywords).toLowerCase() });
  };

  for (const vdom of parsed.vdoms) {
    const vtag = vdom.isGlobal ? '' : `[${vdom.name}] `;
    for (const page of PAGES) {
      if (page.kind === 'table') {
        for (const e of getEntries(vdom.root, page.configName.trim())) {
          const name = e.name || '';
          const alias = e.set['alias'] || e.set['subnet'] || e.set['ip'] || e.set['remote-gw'] || e.set['interface'] || '';
          const comment = e.set['comment'] || e.set['comments'] || e.set['description'] || '';
          add(page.id, page.menu, page.submenu, vtag + name, page.title, alias + ' ' + comment + ' ' + e.raw.join(' '));
        }
      } else if (page.kind === 'settings') {
        for (const cfg of findConfigs(vdom.root, page.configName.trim())) {
          for (const [k, v] of cfg.sets) add(page.id, page.menu, page.submenu, vtag + k, page.title, v);
        }
      }
    }
  }
  return items;
}
