import React from 'react';

const BOOL_KEYS = new Set([
  'nat', 'status', 'visibility', 'stp', 'blackhole', 'two-factor', 'exchange-ip',
  'auto-negotiate', 'authenticate-only', 'allow-routing', 'dynamic-gateway',
  'ssl-https-allow-deny-server', 'mtu-override', 'edits',
]);

const ACCESS_LABELS = ['https', 'http', 'ping', 'snmp-host', 'ssh', 'fgf-restricted', 'fgt-registration'];

/** Read-only "Edit <Object>" panel, FortiGUI style. */
export function DetailModal({ page, entry, titlePrefix, onClose }) {
  if (!entry) return null;
  const set = entry.set || {};
  const fields = page.detailFields || page.columns.map(c => [c.key, c.label]);

  // collect all set keys for the "All attributes" section
  const allKeys = [...new Set(entry.sets.map(([k]) => k))];
  const shownKeys = new Set(fields.map(f => f[0]));
  const extraKeys = allKeys.filter(k => !shownKeys.has(k));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={ev => ev.stopPropagation()}>
        <div className="m-head">
          <span className="fg-logo-badge" style={{ width: 18, height: 18, fontSize: 10 }}>F</span>
          <h3>Edit {titlePrefix || page.title.replace(/s$/, '')}: “{entry.name}”</h3>
          <button className="m-close" onClick={onClose} title="Close">×</button>
        </div>
        <div className="m-body">
          <div className="field-grid">
            <div className="section-title">Basic</div>
            <div className="field-label">Name</div>
            <div className="field-value">{entry.name}</div>

            {fields.map(([key, label]) => {
              const raw = set[key];
              if (raw === undefined) return null;
              return (
                <React.Fragment key={key}>
                  <div className="field-label">{label}</div>
                  <FieldBox fieldKey={key} value={raw} />
                </React.Fragment>
              );
            })}

            {extraKeys.length > 0 && <>
              <div className="section-title">Other Attributes</div>
              {extraKeys.map(key => (
                <React.Fragment key={key}>
                  <div className="field-label">{prettyKey(key)}</div>
                  <FieldBox fieldKey={key} value={set[key]} />
                </React.Fragment>
              ))}
            </>}

            <div className="section-title">Raw Configuration Block</div>
            <pre className="raw-block">{renderRaw(entry)}</pre>
          </div>
        </div>
        <div className="m-foot">
          <button className="btn disabled" disabled title="Read-only mode">OK</button>
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

function FieldBox({ fieldKey, value }) {
  if (value === 'enable' || value === 'disable') {
    const on = value === 'enable';
    return (
      <div className="field-value">
        <span className="checkbox-sim">
          <span className={'box' + (on ? ' on' : '')}>{on ? '✓' : ''}</span> {on ? 'Enabled' : 'Disabled'}
        </span>
      </div>
    );
  }
  if (fieldKey === 'allowaccess') {
    const list = String(value).split(/\s+/).filter(Boolean);
    return (
      <div className="field-value">
        {ACCESS_LABELS.map(a => {
          const on = list.includes(a);
          return (
            <span key={a} className="checkbox-sim">
              <span className={'box' + (on ? ' on' : '')}>{on ? '✓' : ''}</span> {a}
            </span>
          );
        })}
        {list.filter(x => !ACCESS_LABELS.includes(x)).map(a => (
          <span key={a} className="checkbox-sim">
            <span className="box on">✓</span> {a}
          </span>
        ))}
      </div>
    );
  }
  if (fieldKey === 'passwd' || fieldKey === 'psksecret' || /secret|password/i.test(fieldKey)) {
    return <div className="field-value">••••••••••&nbsp;&nbsp;<span style={{ color: '#8a969f' }}>(hidden in backup)</span></div>;
  }
  const multi = /\s/.test(String(value)) && String(value).length > 40;
  return <div className={'field-value' + (BOOL_KEYS.has(fieldKey) ? (value === 'enable' ? ' bool-true' : ' bool-false') : '')}>{multi ? value : value}</div>;
}

function prettyKey(k) {
  return k.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function renderRaw(entry) {
  const lines = [`edit "${entry.name}"`];
  for (const l of entry.raw) lines.push('  ' + l);
  lines.push('next');
  const text = lines.join('\n');
  return text.length > 4000 ? text.slice(0, 4000) + '\n… (truncated)' : text;
}
