// Run a throwaway copy of the real static page in Chrome. No npm dependencies.
'use strict';

const { spawnSync } = require('node:child_process');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const chrome = process.env.CHROME_BIN ||
  (process.env.GITHUB_ACTIONS && process.platform === 'linux' ? 'google-chrome' : '');
if (!chrome) {
  console.log('Browser tests skipped. Set CHROME_BIN to a Chrome or Chromium executable to run them.');
  process.exit(0);
}

function exercise() {
  const $ = (selector) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error('Missing element ' + selector);
    return element;
  };
  const click = (selector) => $(selector).click();
  const enter = (selector, value, event = 'input') => {
    const el = $(selector);
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  };
  let passed = 0;
  const check = (ok, message) => {
    if (!ok) throw new Error('Check ' + (passed + 1) + ' failed. ' + message);
    passed++;
  };
  const prompt = $('#prompt');
  const stamp = () => $('#stamp').textContent;
  const poem = () => Array.from(document.querySelectorAll('#haiku-output p'), p => p.textContent).join('\n');
  const submit = (modifiers) => prompt.dispatchEvent(new KeyboardEvent('keydown', {
    bubbles: true, cancelable: true, key: 'Enter', ...modifiers
  }));
  const first = poem();
  check(first.split('\n').length === 3, 'three lines');
  check(stamp() === 'seed 4122987913 · 1/216', 'stable initial result');
  const poems = new Set([first]);
  for (let i = 2; i <= 216; i++) {
    click('#remix');
    poems.add(poem());
    if ($('#variation').value !== String(i)) throw new Error('Lost position at ' + i);
  }
  check(poems.size === 216, 'each remix is unique until wraparound');
  check($('#variation').getAttribute('aria-valuetext') === '216 of 216', 'accessible position');
  click('#remix');
  check(poem() === first, 'remix wraps');
  enter('#variation', '137');
  check(stamp().endsWith('137/216'), 'direct jump');
  const other = poem();
  check(other === [...poems][136], 'direct jump reproduces a sequential remix');
  enter('#prompt', '新草稿');
  check($('#draft-status').textContent.includes('Generate'), 'draft is explained');
  click('#remix');
  check(poem() === [...poems][137], 'draft stays separate');
  check(stamp().endsWith('138/216'), 'remix keeps displayed seed');
  submit({ ctrlKey: true, isComposing: true });
  submit({ metaKey: true, repeat: true });
  submit({});
  check(stamp().endsWith('138/216'), 'IME, repeats and plain Enter do not generate');
  submit({ ctrlKey: true });
  check(stamp().endsWith('1/216') && !stamp().includes('4122987913'), 'Ctrl+Enter generates');
  check(!$('#draft-status').textContent, 'draft notice clears');
  const text = '🧑🏿‍🚀e\u0301山'.repeat(80);
  enter('#prompt', text);
  check($('#char-count').textContent === '240 / 240', 'grapheme count');
  check(!$('#generate').disabled && $('#limit-status').textContent === '0 characters remaining', 'exact limit');
  const prior = stamp();
  enter('#prompt', text + '！');
  check($('#generate').disabled && prompt.getAttribute('aria-invalid') === 'true', 'over limit');
  check(prompt.value === text + '！' && $('#draft-status').textContent.includes('Shorten'), 'preserve full draft');
  submit({ metaKey: true });
  check(stamp() === prior, 'keyboard respects limit');
  enter('#prompt', text);
  submit({ metaKey: true });
  check(stamp() !== prior && !$('#draft-status').textContent, 'shortening recovers');
  enter('#variation', '216');
  click('[data-sample]');
  check($('#variation-number').textContent === '1', 'sample returns to first variation');
  check(prompt.value === $('[data-sample]').dataset.sample, 'sample fills prompt');
  check(!$('#generate').disabled && prompt.getAttribute('aria-invalid') === 'false', 'ready for more');
  return passed;
}

function report() {
  try {
    const n = exercise();
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      throw new Error('Page overflow. Width ' + root.clientWidth + ' content ' + root.scrollWidth);
    }
    if (window.firstPageError) throw new Error(window.firstPageError);
    window.parent.document.body.textContent = 'Checks passed ' + n + ' at ' + window.innerWidth;
  } catch (err) {
    window.parent.document.body.textContent = 'Check failure ' + encodeURIComponent(err.stack || err.message);
  }
}

const root = join(__dirname, '..');
const temp = mkdtempSync(join(tmpdir(), 'static-ui-'));
try {
  for (const file of ["haiku-core.js","app.js","style.css"]) {
    copyFileSync(join(root, file), join(temp, file));
  }
  const entry = join(temp, 'index.html');
  const html = readFileSync(join(root, 'index.html'), 'utf8')
    .replace('<head>', () => '<head><script>addEventListener("error", e => { window.firstPageError ||= e.message || "Script error"; });</script>')
    .replace('</body>', () => '<script>' + exercise + '\nwindow.addEventListener(\'load\', ' + report + ', { once: true });</script></body>');
  for (const width of [320,768,1280]) {
    // A desktop Chrome window may silently clamp 320px to 500px. A same-origin
    // inline frame gives the page the requested CSS viewport, even on a laptop.
    const escaped = html.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const frame = '<!doctype html><meta charset="utf-8"><body><iframe width="' +
      width + '" height="900" srcdoc="' + escaped + '"></iframe></body>';
    writeFileSync(entry, width < 500 ? frame : html);
    const result = spawnSync(chrome, [
      '--headless', '--window-size=' + width + ',900', '--no-first-run', '--disable-background-networking', '--disable-sync',
      '--user-data-dir=' + join(temp, 'profile-' + width), '--dump-dom', pathToFileURL(entry).href,
    ], { encoding: 'utf8', timeout: 45000, maxBuffer: 8 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error('Chrome exited early. ' + result.stderr.slice(-800));
    const output = result.stdout.match(/<body[^>]*>Checks passed (\d+) at (\d+)\s*<\/body>/);
    if (!output) {
      const error = result.stdout.match(/<body[^>]*>Check failure ([^<]*)<\/body>/);
      throw new Error(error ? decodeURIComponent(error[1].trim()) : 'No test result from Chrome');
    }
    if (Number(output[2]) !== width) {
      throw new Error('Expected viewport ' + width + 'px but got ' + output[2] + 'px');
    }
    console.log('Browser checks passed ' + output[1] + ' at ' + output[2] + 'px');
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
}
