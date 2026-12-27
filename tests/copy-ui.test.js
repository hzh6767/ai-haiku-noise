const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const core = require('../haiku-core.js');

function loadPage(writeText, documentOptions = {}) {
  const nodes = new Map();
  function element(selector) {
    if (!nodes.has(selector)) nodes.set(selector, {
      value: '', textContent: '', children: [],
      setAttribute(key, value) { this[key] = String(value); },
      addEventListener(type, listener) { this[type] = listener; },
      replaceChildren(...children) { this.children = children; },
      querySelectorAll() { return this.children; }
    });
    return nodes.get(selector);
  }
  const document = {
    querySelector: element,
    querySelectorAll: () => [],
    createElement: () => ({}),
    ...documentOptions
  };
  vm.runInNewContext(readFileSync(join(__dirname, '..', 'app.js'), 'utf8'), {
    document, HaikuCore: core, navigator: { clipboard: { writeText } },
    setTimeout: () => 1, clearTimeout() {}
  });
  return element;
}

test('remix copies the displayed poem and generating again restores the original', async () => {
  let clipboard;
  const element = loadPage(text => { clipboard = text; });
  const poem = () => element('#haiku-output').children.map(p => p.textContent).join('\n');
  const first = poem();
  element('#remix').click();
  assert.notEqual(poem(), first);
  assert.match(element('#stamp').textContent, /2\/216$/);
  await element('#copy').click();
  assert.equal(clipboard, poem());
  element('#generate').click();
  assert.equal(poem(), first);
  assert.match(element('#stamp').textContent, /1\/216$/);
});

test('generating a poem invalidates a pending clipboard fallback', async () => {
  let rejectCopy;
  const element = loadPage(() => new Promise((resolve, reject) => { rejectCopy = reject; }));
  const pending = element('#copy').click();
  element('#prompt').value = 'another poem';
  element('#generate').click();
  rejectCopy(new Error('permission denied'));
  await pending;
  assert.equal(element('#copy').textContent, 'Copy haiku');
  assert.equal(element('#copy-status').textContent, '');
});

test('only the latest copy attempt updates feedback', async () => {
  let finishCopy;
  const element = loadPage(() => new Promise((resolve) => { finishCopy = resolve; }));
  const first = element('#copy').click();
  const finishFirst = finishCopy;
  const second = element('#copy').click();
  finishFirst();
  await first;
  assert.equal(element('#copy-status').textContent, '');
  finishCopy();
  await second;
  assert.equal(element('#copy').textContent, 'Copied');
  element('#generate').click();
  assert.equal(element('#copy').textContent, 'Copy haiku');
  assert.equal(element('#copy-status').textContent, '');
});

test('a rejected clipboard write falls back to exactly three plain text lines', async () => {
  let field, selected, copied, removed, refocused;
  const element = loadPage(async () => { throw new Error('permission denied'); }, {
    activeElement: { focus() { refocused = true; } },
    createElement(tag) {
      if (tag !== 'textarea') return {};
      return {
        setAttribute() {},
        select() { selected = true; },
        remove() { removed = true; }
      };
    },
    body: { append(node) { field = node; } },
    execCommand(command) {
      if (command !== 'copy' || !selected || removed) return false;
      copied = field.value;
      return true;
    }
  });
  element('#variation').value = '136';
  element('#variation').input();
  await element('#copy').click();
  assert.equal(copied, core.linesFor(core.hash(core.FALLBACK_TEXT), 135).join('\n'));
  assert.equal(removed, true);
  assert.equal(refocused, true);
  assert.equal(element('#copy').textContent, 'Copied');
});

test('switching variation invalidates an outstanding successful copy', async () => {
  let resolve;
  const element = loadPage(() => new Promise(done => { resolve = done; }));
  const copy = element('#copy').click();
  element('#variation').value = '216';
  element('#variation').input();
  resolve();
  await copy;
  assert.equal(element('#copy-status').textContent, '');
  assert.equal(element('#copy').textContent, 'Copy haiku');
  assert.equal(element('#variation-number').textContent, '216');
});

test('an unavailable clipboard gives an honest manual fallback', async () => {
  const element = loadPage(undefined);
  await element('#copy').click();
  assert.equal(element('#copy').textContent, 'Copy manually');
  assert.match(element('#copy-status').textContent, /manually/);
});
