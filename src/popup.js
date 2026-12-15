/* Webling: popup controls. Writes settings to chrome.storage, which the
   content script picks up live via storage.onChanged. */
const DEFAULTS = { enabled: true, follow: true, scale: 0.5, speed: 1, debug: false };

const els = {
  enabled: document.getElementById('enabled'),
  follow: document.getElementById('follow'),
  scale: document.getElementById('scale'),
  scaleOut: document.getElementById('scaleOut'),
  speed: document.getElementById('speed'),
  speedOut: document.getElementById('speedOut'),
  debug: document.getElementById('debug'),
  summon: document.getElementById('summon'),
  reset: document.getElementById('reset')
};

function render(s) {
  els.enabled.checked = s.enabled;
  els.follow.checked = s.follow;
  els.scale.value = s.scale;
  els.speed.value = s.speed;
  els.debug.checked = s.debug;
  els.scaleOut.textContent = Number(s.scale).toFixed(1) + 'x';
  els.speedOut.textContent = Number(s.speed).toFixed(1) + 'x';
}

function save(patch) {
  chrome.storage.local.set(patch);
}

function sendToTab(message) {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) return;
    chrome.tabs.sendMessage(tab.id, message, () => void chrome.runtime.lastError);
  });
}

chrome.storage.local.get(DEFAULTS, (stored) => render(Object.assign({}, DEFAULTS, stored || {})));

els.enabled.addEventListener('change', () => save({ enabled: els.enabled.checked }));
els.follow.addEventListener('change', () => save({ follow: els.follow.checked }));
els.debug.addEventListener('change', () => save({ debug: els.debug.checked }));

els.scale.addEventListener('input', () => {
  els.scaleOut.textContent = Number(els.scale.value).toFixed(1) + 'x';
  save({ scale: parseFloat(els.scale.value) });
});

els.speed.addEventListener('input', () => {
  els.speedOut.textContent = Number(els.speed.value).toFixed(1) + 'x';
  save({ speed: parseFloat(els.speed.value) });
});

els.summon.addEventListener('click', () => sendToTab({ type: 'webling:summon' }));

els.reset.addEventListener('click', () => {
  save(DEFAULTS);
  render(DEFAULTS);
});
