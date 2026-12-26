import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// The app composes screens. A screen can use its own presentation and shared
// graph code, never another screen or the other presentation.
const src = new URL('../', import.meta.url);
const allowed = {
  dependencies: ['graph-workspace', 'action-graph', 'orbital-map'],
  requirements: ['graph-workspace', 'orbital-map'],
  'action-workspace': ['graph-workspace', 'action-graph'],
  'orbital-map': ['graph-workspace'],
  'action-graph': ['graph-workspace'],
  'graph-workspace': [],
  '../domain/action-graph': [],
};

for (const [feature, imports] of Object.entries(allowed)) {
  test(feature + ' respects graph module boundaries', () => {
    const root = new URL('./', import.meta.url);
    const dir = new URL(feature + '/', root);
    const permitted = [dir, ...imports.map(name => new URL(name + '/', root))];
    if (dir.href.startsWith(root.href)) permitted.push(new URL('domain/', src));
    if (feature === 'action-workspace') permitted.push(new URL('canvas/', src), new URL('ui/', src));
    for (const file of readdirSync(dir, { recursive: true })) {
      if (!file.endsWith('.js') || file.endsWith('.test.js')) continue;
      const path = new URL(file, dir);
      const source = readFileSync(path, 'utf8');
      for (const [, specifier] of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)) {
        if (!specifier.startsWith('.') && !specifier.startsWith('/src/')) continue;
        const target = specifier.startsWith('/src/') ? new URL(specifier.slice(5), src) : new URL(specifier, path);
        assert.ok(permitted.some(base => target.href.startsWith(base.href)), feature + '/' + file + ' imports ' + specifier);
      }
    }
  });
}
