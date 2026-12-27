/* UI layer for AI Haiku Noise. Every deterministic value comes from haiku-core.js,
   which must be loaded first and exposes the global `HaikuCore`. */

function init() {
  const core = globalThis.HaikuCore;
  const prompt = document.querySelector('#prompt');
  const count = document.querySelector('#char-count');
  const output = document.querySelector('#haiku-output');
  const meter = document.querySelector('#meter');
  const stamp = document.querySelector('#stamp');
  const copyButton = document.querySelector('#copy');
  const copyStatus = document.querySelector('#copy-status');
  const limitStatus = document.querySelector('#limit-status');
  const generateButton = document.querySelector('#generate');
  const remixButton = document.querySelector('#remix');
  const slider = document.querySelector('#variation');
  const number = document.querySelector('#variation-number');
  const draftStatus = document.querySelector('#draft-status');

  if (!core || !prompt || !count || !output || !meter || !stamp || !copyButton || !copyStatus || !limitStatus || !generateButton || !remixButton || !slider || !number || !draftStatus) return;

  let copyRequest = 0;
  let copyFeedbackTimer;
  let displayed = core.FALLBACK_TEXT;
  let seed = core.hash(displayed);
  let variation = 0;
  slider.max = String(core.VARIATIONS);

  function clearCopyFeedback() {
    clearTimeout(copyFeedbackTimer);
    copyButton.textContent = 'Copy haiku';
    copyStatus.textContent = '';
  }

  function generate() {
    if (core.promptSize(prompt.value).overLimit) {
      updateCount();
      return;
    }
    displayed = prompt.value.trim() || core.FALLBACK_TEXT;
    seed = core.hash(displayed);
    variation = 0;
    updateCount();
    renderPoem();
  }

  function renderPoem() {
    copyRequest += 1;
    clearCopyFeedback();
    slider.value = String(variation + 1);
    slider.setAttribute('aria-valuetext', (variation + 1) + ' of ' + core.VARIATIONS);
    number.textContent = slider.value;
    const lines = core.linesFor(seed, variation);
    output.replaceChildren(...lines.map((line) => { const p = document.createElement('p'); p.textContent = line; return p; }));
    meter.textContent = `absurdity: ${core.absurdityFor(seed)}%`;
    stamp.textContent = `seed ${seed} · ${variation + 1}/${core.VARIATIONS}`;
  }

  function updateCount() {
    const { length, overLimit } = core.promptSize(prompt.value);
    const max = core.MAX_CHARS;
    count.textContent = (overLimit ? max + '+' : length) + ' / ' + max;
    const remaining = max - length;
    limitStatus.textContent = !overLimit && remaining <= 20
      ? remaining + ' character' + (remaining === 1 ? '' : 's') + ' remaining'
      : '';
    generateButton.disabled = overLimit;
    prompt.setAttribute('aria-invalid', String(overLimit));
    draftStatus.textContent = overLimit
      ? 'Your draft is intact. Shorten it to ' + max + ' characters to generate a poem.'
      : (prompt.value.trim() || core.FALLBACK_TEXT) !== displayed
        ? 'Generate to use this edit. Remix still uses the displayed poem.'
        : '';
  }

  function selectOutput() {
    if (!document.createRange || typeof window === 'undefined' || !window.getSelection) return false;
    const range = document.createRange();
    range.selectNodeContents(output);
    const selection = window.getSelection();
    if (!selection) return false;
    selection.removeAllRanges();
    selection.addRange(range);
    return selection.toString().trim().length > 0;
  }

  // Copy plain text with exactly one newline between lines. Copying a DOM
  // selection of three paragraphs can introduce extra blank lines.
  function legacyCopy(text) {
    if (!document.execCommand || !document.body) return false;
    const field = document.createElement('textarea');
    const previous = document.activeElement;
    field.value = text;
    field.readOnly = true;
    field.className = 'visually-hidden';
    field.setAttribute('aria-label', 'Haiku text to copy');
    document.body.append(field);
    try {
      field.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      previous?.focus({ preventScroll: true });
    }
  }

  async function copyHaiku() {
    const request = ++copyRequest;
    clearCopyFeedback();
    const text = [...output.querySelectorAll('p')].map((line) => line.textContent).join('\n');
    let copied;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
    if (request !== copyRequest) return;

    if (!copied) copied = legacyCopy(text);
    const selected = !copied && selectOutput();
    if (copied) {
      copyButton.textContent = 'Copied';
      copyStatus.textContent = 'Haiku copied to clipboard.';
    } else if (selected) {
      copyButton.textContent = 'Press Ctrl/Cmd+C';
      copyStatus.textContent = 'Haiku selected. Press Control or Command plus C to copy it.';
    } else {
      copyButton.textContent = 'Copy manually';
      copyStatus.textContent = 'Select the haiku text and copy it manually.';
    }
    copyFeedbackTimer = setTimeout(clearCopyFeedback, 2000);
  }

  prompt.addEventListener('input', updateCount);
  prompt.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) generate();
  });
  slider.addEventListener('input', () => {
    const next = Number(slider.value);
    if (!Number.isInteger(next) || next < 1 || next > core.VARIATIONS) return;
    variation = next - 1;
    renderPoem();
  });
  generateButton.addEventListener('click', generate);
  remixButton.addEventListener('click', () => {
    variation = (variation + 1) % core.VARIATIONS;
    renderPoem();
  });
  document.querySelectorAll('[data-sample]').forEach((button) => button.addEventListener('click', () => {
    prompt.value = button.dataset.sample;
    generate();
  }));
  copyButton.addEventListener('click', copyHaiku);

  if (core.promptSize(prompt.value).overLimit) {
    updateCount();
    renderPoem();
  } else generate();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
