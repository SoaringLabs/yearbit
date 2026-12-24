import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

test('cancelling a nested picker leaves the importer and any repair session intact', async (t) => {
  // Resolve the same browser modules as the site build, without requiring dist/.
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === './version.mjs' && context.parentURL.endsWith('/web/import.mjs'))
        return { shortCircuit: true, url: 'data:text/javascript,export const locatorFile=null' };
      if (['../pixels.js', '../companions.js'].includes(specifier))
        return next(specifier.replace('../', '../service/'), context);
      return next(specifier, context);
    },
  });
  t.after(() => {
    hooks.deregister();
    delete globalThis.document;
    delete globalThis.location;
  });
  const nodes = new Map();
  function get(id) {
    if (!nodes.has(id)) {
      nodes.set(id, {
        id,
        hidden: true,
        dataset: {},
        classList: { toggle() {}, remove() {} },
        setAttribute() {},
        querySelectorAll: () => [],
        querySelector(selector) {
          return selector === '.discovery' ? this.discovery : {};
        },
        replaceChildren() {},
        focus() {},
        close() {
          this.open = false;
        },
      });
    }
    return nodes.get(id);
  }
  globalThis.document = { getElementById: get };
  globalThis.location = new URL('http://localhost/');
  await import('../web/import.mjs');
  const dialog = get('importer');
  dialog.open = true;
  for (const id of ['files', 'directory', 'repair-directory']) {
    get('reading').hidden = id !== 'repair-directory';
    dialog.oncancel({ target: get(id), currentTarget: dialog, preventDefault() {} });
    assert.equal(dialog.open, true, id);
    assert.equal(get('reading').hidden, id !== 'repair-directory', id);
  }
  // Escape on the dialog itself first stops reading, then closes the importer.
  const escape = { target: dialog, currentTarget: dialog, preventDefault() {} };
  const runners = get('runners');
  runners.dataset.reaction = 'photo';
  runners.discovery = { remove() { delete runners.discovery; } };
  dialog.oncancel(escape);
  assert.equal(runners.discovery, undefined);
  assert.equal(runners.dataset.reaction, undefined);
  assert.equal(get('reading').hidden, true);
  assert.equal(dialog.open, true);
  dialog.oncancel(escape);
  assert.equal(dialog.open, false);
});
