// Serverless helper untuk Vercel: mengembalikan parsed config tree (JSON)
// dari file .conf yang berada di /public. Berguna untuk testing parser tanpa UI.
import fs from 'node:fs';
import path from 'node:path';
import { parseConfig as parseFortiConfig } from '../src/lib/parser.js';

export default async function handler(req, res) {
  const file = req.query.file || 'demo-backup.conf';
  const safe = path.basename(file); // cegah path traversal
  const full = path.join(process.cwd(), 'public', safe);
  if (!fs.existsSync(full)) {
    return res.status(404).json({ error: 'file not found: ' + safe });
  }
  const text = fs.readFileSync(full, 'utf8');
  const tree = parseFortiConfig(text);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(tree);
}
