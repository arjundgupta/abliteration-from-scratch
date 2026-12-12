// Check the text marks without building: every [words](part:id) in a step must name a part drawn in that step's own
// panel of its drawing.   node build/check-marks.mjs
import fs from 'node:fs';
import path from 'node:path';
import { renderSVG } from './excali.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const data = {};
for (const f of fs.readdirSync(path.join(ROOT, 'data')).filter((f) => f.endsWith('.json'))) data[path.basename(f, '.json')] = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const parts = {};
for (const file of fs.readdirSync(path.join(ROOT, 'scenes')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_'))) {
  try {
    const scene = (await import(path.join(ROOT, 'scenes', file) + `?t=${Date.now()}`)).default(data).compact();
    parts[scene.name] = renderSVG(scene).parts;
  } catch (err) { console.log(`could not load scenes/${file}: ${err.message}`); }
}
let errors = 0, marks = 0;
const used = new Set();
for (const file of fs.readdirSync(path.join(ROOT, 'content')).filter((f) => f.endsWith('.md')).sort()) {
  let step = null;
  for (const [n, line] of fs.readFileSync(path.join(ROOT, 'content', file), 'utf8').split('\n').entries()) {
    const st = line.match(/^@step\s+(\S+)\s+scene=(\S+)(?:.*?focus=(\S+))?/);
    if (st) { step = { id: st[1], scene: st[2], focus: st[3] }; continue; }
    for (const m of line.matchAll(/\]\(part:([^)\s]+)\)/g)) {
      marks++;
      const where = `${file}:${n + 1} (${step?.id})`;
      const [kind, name] = (step?.scene ?? '').split(':');
      const p = kind === 'canvas' ? parts[name]?.[m[1]] : null;
      if (!p) { errors++; console.log(`${where}: part:${m[1]} is not a part of ${step?.scene}`); continue; }
      if (p.panel !== step.focus) { errors++; console.log(`${where}: part:${m[1]} is drawn in panel ${p.panel}, not ${step.focus}`); continue; }
      used.add(`${name}:${m[1]}`);
    }
  }
}
for (const [name, ps] of Object.entries(parts)) for (const id of Object.keys(ps)) if (!used.has(`${name}:${id}`)) console.log(`note: ${name} part ${id} is never marked in the text`);
console.log(`${marks} marks, ${errors} errors`);
process.exit(errors ? 1 : 0);
