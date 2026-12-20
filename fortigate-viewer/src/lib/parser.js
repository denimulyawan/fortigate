/*
 * FortiGate .conf parser — pure JS, independent from the UI layer.
 * Parses nested "config ... end" / "edit ... next" blocks into a tree:
 *   { name, type: 'config'|'edit', set:{...}, sets:[[k,v]], children:[...], raw:[...] }
 */

const RE_KV = /^set\s+([A-Za-z0-9_\-]+)\s+(.*)$/;
const RE_UNSET = /^unset\s+([A-Za-z0-9_\-]+)(\s+.*)?$/;
const RE_CONFIG = /^config\s+([A-Za-z0-9_.\-]+)\s*$/;
const RE_EDIT = /^edit\s+(.+)$/;
const RE_COMMENT = /^(#|comment:\s*"|start-aggregate|end-aggregate)/;

export function stripQuotes(s) {
  if (s == null) return '';
  let t = String(s).trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    try { return JSON.parse(t); } catch (e) { /* fall through */ }
    return t.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return t;
}

function parseEditName(arg) {
  const m = String(arg).trim().match(/^"((?:[^"\\]|\\.)*)"/);
  if (m) return m[1].replace(/\\"/g, '"');
  return String(arg).trim();
}

function newBlock(type, name) {
  return { name, type, set: {}, sets: [], unset: [], children: [], raw: [] };
}

function parseBlocks(lines, start, end) {
  const root = newBlock('root', '');
  const stack = [root];
  let i = start;

  while (i < end) {
    const line = lines[i];
    const trimmed = line.trim();
    i++;
    if (!trimmed) continue;
    const top = stack[stack.length - 1];
    top.raw.push(trimmed);

    if (RE_COMMENT.test(trimmed)) continue;

    let m;
    if ((m = trimmed.match(RE_CONFIG))) {
      const blk = newBlock('config', m[1]);
      top.children.push(blk);
      stack.push(blk);
    } else if ((m = trimmed.match(RE_EDIT))) {
      const blk = newBlock('edit', parseEditName(m[1]));
      top.children.push(blk);
      stack.push(blk);
    } else if (/^(next|end)$/.test(trimmed)) {
      // Only pop the stack when we are actually inside a config/edit block.
      // FortiGate backups also contain standalone "end" lines (e.g. closing
      // "system global" after its own end) — those must not collapse depth.
      if (stack.length > 1 && (top.type === 'config' || top.type === 'edit')) stack.pop();
    } else if ((m = trimmed.match(RE_KV))) {
      const key = m[1].toLowerCase();
      const value = stripQuotes(m[2]);
      if (!(key in top.set)) top.set[key] = value;
      top.sets.push([key, value]);
    } else if ((m = trimmed.match(RE_UNSET))) {
      top.unset.push(m[1].toLowerCase());
    }
  }
  return root;
}

/** Direct child config blocks matching a dotted name, e.g. 'system interface'. */
export function findConfigs(node, name) {
  return node.children.filter(c => c.type === 'config' && c.name.toLowerCase() === name.toLowerCase());
}

/** All edit-blocks under config blocks named `name` (direct children only). */
export function getEntries(root, name) {
  const out = [];
  for (const cfg of findConfigs(root, name)) {
    for (const ch of cfg.children) {
      if (ch.type === 'edit') out.push(ch);
    }
  }
  return out;
}

/** Direct `set` values inside a config block itself (not inside edits). */
export function getConfigProps(root, name) {
  const props = {};
  for (const cfg of findConfigs(root, name)) {
    for (const [k, v] of cfg.sets) if (!(k in props)) props[k] = v;
  }
  return props;
}

function splitTopLevel(text) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && text[i - 1] !== '\\') { inQ = !inQ; cur += c; continue; }
    if (c === ' ' && !inQ) { if (cur) { out.push(cur); cur = ''; } continue; }
    cur += c;
  }
  if (cur) out.push(cur);
  return out.map(stripQuotes);
}

/** Turn "get/set/unset/show" sub-lines into command objects (for system setting pages). */
function parseSubLines(entries) {
  return entries.map(e => {
    const commands = e.raw
      .filter(l => /^(get|set|unset)\s/.test(l) || l === 'show')
      .map(l => {
        const parts = splitTopLevel(l);
        return { cmd: parts[0], key: parts[1] ? parts[1].toLowerCase() : '', value: parts.slice(2).join(' ') };
      });
    return { ...e, commands };
  });
}

/**
 * Main entry. Returns:
 * { root, meta:{hostname, version, serial}, vdoms:[{name, root, isGlobal}], cliDb, header, totalLines }
 */
export function parseConfig(text) {
  const lines = text.split(/\r?\n/);
  const root = parseBlocks(lines, 0, lines.length);

  const globals = getConfigProps(root, 'system global');
  const hostname = globals['hostname'] || 'FortiGate';
  let version = globals['version'] || globals['build'] || '';
  if (!version) {
    // Fallback: read version from backup header comment, e.g.
    // "# FortiGate 90G v7.4.4,build2555,241018 (GA)"
    for (const l of lines.slice(0, 40)) {
      const m = l.match(/v(\d+\.\d+(?:\.\d+)?)(?:,build\d+)?/);
      if (m) { version = 'v' + m[1]; break; }
    }
  }

  // VDOMs declared inside "config system vdom"
  const vdoms = [{ name: 'root', root, isGlobal: true }];
  for (const v of getEntries(root, 'system vdom')) {
    for (const nm of v.children) {
      if (nm.type === 'config' && nm.name.toLowerCase() === 'vdom') {
        for (const ed of nm.children) {
          if (ed.type === 'edit') vdoms.push({ name: ed.name, root: ed, isGlobal: false });
        }
      }
    }
  }

  const cliDb = parseSubLines(getEntries(root, 'system cli-database'));

  const header = [];
  for (const l of lines.slice(0, 40)) {
    const t = l.trim();
    if (t.startsWith('#')) header.push(t);
  }

  const firstGlobal = findConfigs(root, 'system global')[0];
  const serial = firstGlobal ? (firstGlobal.set['serial-number'] || '') : '';

  return {
    root,
    meta: { hostname, version, serial },
    vdoms,
    cliDb,
    header,
    totalLines: lines.length,
  };
}
