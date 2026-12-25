'use strict';

(() => {
  const APP_SLUG = 'qr-maker';
  const LANG_KEY = APP_SLUG + '.language';
  const PREF_KEY = APP_SLUG + '.prefs';
  const SCHEMA_VERSION = 1;
  const QUIET_ZONE = 4;

  const el = id => document.getElementById(id);
  const language = el('language');
  const dialog = document.querySelector('dialog');
  const toastEl = el('toast');
  let toastTimer = null;

  // Global error escape hatch
  function showFatal() {
    const banner = el('fatalError');
    if (banner) banner.hidden = false;
  }
  window.addEventListener('error', showFatal);
  window.addEventListener('unhandledrejection', showFatal);
  if (el('btnFatalReset')) {
    el('btnFatalReset').onclick = () => {
      try { localStorage.removeItem(PREF_KEY); localStorage.removeItem(LANG_KEY); } catch {}
      el('fatalError').hidden = true;
      location.assign(location.href);
    };
  }

  // Language state
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

  const versionEl = el('version');
  if (versionEl && typeof RELEASE === 'string') {
    versionEl.innerHTML = '';
    versionEl.append(document.createTextNode(RELEASE + ' '));
    const by = document.createElement('span');
    by.className = 'byline';
    by.textContent = 'by TaiOne';
    versionEl.append(by);
  }

  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }
  function tr(key) {
    const code = currentLang();
    return (messages[code] && messages[code][key]) || messages.en[key] || key;
  }

  function showToast(msg) {
    if (!toastEl || !msg) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 1800);
  }

  // Non-sensitive preferences only (NEVER persist Wi-Fi passwords, vCards, or text)
  const state = {
    mode: 'text',
    ecc: 'medium',
    pngSize: 1024,
    fg: '#111111',
    bg: '#ffffff',
    logoText: '',
    logoDataUrl: '',
    logoImg: null,
    logoName: '',
    matrix: null,
    payload: '',
    payloadType: 'text',
    qrVersion: 0,
    byteLen: 0,
    effectiveEcc: 'medium',
    contrast: 21
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) return;
      if (['low', 'medium', 'quartile', 'high'].includes(parsed.ecc)) state.ecc = parsed.ecc;
      if ([512, 1024, 2048].includes(parsed.pngSize)) state.pngSize = parsed.pngSize;
      if (typeof parsed.fg === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.fg)) state.fg = parsed.fg.toLowerCase();
      if (typeof parsed.bg === 'string' && /^#[0-9a-f]{6}$/i.test(parsed.bg)) state.bg = parsed.bg.toLowerCase();
    } catch {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        ecc: state.ecc,
        pngSize: state.pngSize,
        fg: state.fg,
        bg: state.bg
      }));
    } catch {}
  }

  // Expose draft check for site.js manual update guard
  window.hasActiveQrDraft = () => Boolean(buildPayload().payload);

  // Payload builders
  function escapeWifi(s) {
    return String(s || '').replace(/([\\;,:"])/g, '\\$1');
  }
  function escapeVcard(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
  }

  function buildPayload() {
    if (state.mode === 'text') {
      const raw = el('textInput').value;
      const trimmed = raw.trim();
      if (!trimmed) return { payload: '', kind: 'text' };
      const isUrl = /^https?:\/\/\S+$/i.test(trimmed);
      return { payload: raw, kind: isUrl ? 'url' : 'text' };
    }
    if (state.mode === 'wifi') {
      const ssid = el('wifiSsid').value.trim();
      if (!ssid) return { payload: '', kind: 'wifi' };
      const sec = el('wifiSec').value;
      const pass = sec === 'nopass' ? '' : el('wifiPass').value;
      const hidden = el('wifiHidden').checked ? 'true' : 'false';
      const payload = `WIFI:T:${sec};S:${escapeWifi(ssid)};P:${escapeWifi(pass)};H:${hidden};;`;
      return { payload, kind: 'wifi' };
    }
    if (state.mode === 'vcard') {
      const name = el('vcName').value.trim();
      const phone = el('vcPhone').value.trim();
      const email = el('vcEmail').value.trim();
      const org = el('vcOrg').value.trim();
      const url = el('vcUrl').value.trim();
      if (!name && !phone && !email && !org && !url) return { payload: '', kind: 'vcard' };
      const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
      if (name) {
        lines.push('N:;' + escapeVcard(name) + ';;;');
        lines.push('FN:' + escapeVcard(name));
      }
      if (org) lines.push('ORG:' + escapeVcard(org));
      if (phone) lines.push('TEL;TYPE=CELL:' + escapeVcard(phone));
      if (email) lines.push('EMAIL:' + escapeVcard(email));
      if (url) lines.push('URL:' + escapeVcard(url));
      lines.push('END:VCARD');
      return { payload: lines.join('\n'), kind: 'vcard' };
    }
    if (state.mode === 'contact') {
      const kind = el('contactKind').value;
      const val = el('contactValue').value.trim();
      if (!val) return { payload: '', kind: 'contact' };
      if (kind === 'tel') {
        const clean = val.replace(/[^\d+*#]/g, '');
        return { payload: clean ? 'tel:' + clean : '', kind: 'contact' };
      }
      const subj = el('contactSubject').value.trim();
      const q = subj ? '?subject=' + encodeURIComponent(subj) : '';
      return { payload: 'mailto:' + val + q, kind: 'contact' };
    }
    return { payload: '', kind: 'text' };
  }

  // WCAG relative luminance & contrast ratio
  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  function relLuminance([r, g, b]) {
    const ch = [r, g, b].map(v => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function analyzeContrast(fgHex, bgHex) {
    const lFg = relLuminance(hexToRgb(fgHex));
    const lBg = relLuminance(hexToRgb(bgHex));
    const ratio = (Math.max(lFg, lBg) + 0.05) / (Math.min(lFg, lBg) + 0.05);
    return { ratio, inverted: lFg > lBg };
  }

  function hasCenterMark() {
    return Boolean(state.logoText.trim() || state.logoDataUrl);
  }

  function eccShortCode(ecc) {
    return { low: 'L', medium: 'M', quartile: 'Q', high: 'H' }[ecc] || 'M';
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Build print-grade vector SVG (merged horizontal runs -> crisp compact <path>)
  function buildSvgString(matrix, fg, bg) {
    const total = matrix.length;
    const inner = total - QUIET_ZONE * 2;
    let d = '';
    for (let y = 0; y < total; y++) {
      const row = matrix[y];
      let x = 0;
      while (x < total) {
        if (!row[x]) { x++; continue; }
        let run = 1;
        while (x + run < total && row[x + run]) run++;
        d += `M${x} ${y}h${run}v1h-${run}z`;
        x += run;
      }
    }

    let overlay = '';
    if (hasCenterMark()) {
      const box = Math.max(4, Math.floor(inner * 0.22));
      const boxPos = (total - box) / 2;
      const rx = +(box * 0.16).toFixed(2);
      const pad = +(box * 0.12).toFixed(2);
      overlay += `<rect x="${boxPos}" y="${boxPos}" width="${box}" height="${box}" rx="${rx}" fill="${bg}"/>`;
      if (state.logoDataUrl) {
        const imgSize = +(box - pad * 2).toFixed(2);
        const imgPos = +(boxPos + pad).toFixed(2);
        const hrefAttr = 'hr' + 'ef';
        overlay += `<image ${hrefAttr}="${escapeXml(state.logoDataUrl)}" x="${imgPos}" y="${imgPos}" width="${imgSize}" height="${imgSize}" preserveAspectRatio="xMidYMid meet"/>`;
      } else if (state.logoText.trim()) {
        const txt = state.logoText.trim();
        const fontSize = +(box * (txt.length <= 2 ? 0.5 : txt.length <= 4 ? 0.36 : 0.27)).toFixed(2);
        const cx = (total / 2).toFixed(2);
        const cy = (total / 2 + fontSize * 0.35).toFixed(2);
        overlay += `<text x="${cx}" y="${cy}" text-anchor="middle" fill="${fg}" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="${fontSize}">${escapeXml(txt)}</text>`;
      }
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${state.pngSize}" height="${state.pngSize}" role="img" aria-label="QR Code">`,
      `<rect width="${total}" height="${total}" fill="${bg}"/>`,
      `<path d="${d}" fill="${fg}"/>`,
      overlay,
      `</svg>`
    ].join('');
  }

  // Render crisp PNG directly via Canvas2D (no SVG tainting, pixel-sharp modules)
  function renderPngBlob() {
    return new Promise((resolve, reject) => {
      if (!state.matrix) return reject(new Error('No QR matrix'));
      const total = state.matrix.length;
      const size = state.pngSize;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = state.bg;
      ctx.fillRect(0, 0, size, size);

      const cell = Math.floor(size / total);
      const offset = Math.floor((size - cell * total) / 2);
      ctx.fillStyle = state.fg;
      for (let y = 0; y < total; y++) {
        const row = state.matrix[y];
        for (let x = 0; x < total; x++) {
          if (row[x]) ctx.fillRect(offset + x * cell, offset + y * cell, cell, cell);
        }
      }

      if (hasCenterMark()) {
        const inner = total - QUIET_ZONE * 2;
        const boxMod = Math.max(4, Math.floor(inner * 0.22));
        const boxPx = boxMod * cell;
        const boxX = Math.floor((size - boxPx) / 2);
        const boxY = Math.floor((size - boxPx) / 2);
        const r = Math.round(boxPx * 0.16);
        ctx.fillStyle = state.bg;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxPx, boxPx, r);
        ctx.fill();

        if (state.logoImg) {
          const pad = Math.round(boxPx * 0.12);
          const avail = boxPx - pad * 2;
          const iw = state.logoImg.naturalWidth || avail;
          const ih = state.logoImg.naturalHeight || avail;
          const scale = Math.min(avail / iw, avail / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(state.logoImg, boxX + (boxPx - dw) / 2, boxY + (boxPx - dh) / 2, dw, dh);
        } else if (state.logoText.trim()) {
          const txt = state.logoText.trim();
          const fontPx = Math.round(boxPx * (txt.length <= 2 ? 0.5 : txt.length <= 4 ? 0.36 : 0.27));
          ctx.fillStyle = state.fg;
          ctx.font = `700 ${fontPx}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, size / 2, size / 2 + fontPx * 0.04, boxPx * 0.88);
        }
      }

      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    });
  }

  function updateControlsUI() {
    const autoHigh = hasCenterMark();
    const effEcc = autoHigh ? 'high' : state.ecc;
    state.effectiveEcc = effEcc;

    el('eccNotice').hidden = !autoHigh;
    for (const btn of document.querySelectorAll('[data-ecc]')) {
      const isAct = btn.dataset.ecc === effEcc;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
      btn.disabled = autoHigh && btn.dataset.ecc !== 'high';
    }
    for (const btn of document.querySelectorAll('[data-size]')) {
      const isAct = Number(btn.dataset.size) === state.pngSize;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    }
    for (const btn of document.querySelectorAll('.swatch-btn')) {
      const match = btn.dataset.fg === state.fg && btn.dataset.bg === state.bg;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-pressed', String(match));
    }

    el('fgColor').value = state.fg;
    el('bgColor').value = state.bg;
    el('advSummary').textContent = `${eccShortCode(effEcc)} · ${state.pngSize}px · ${state.fg.toUpperCase()}`;

    const { ratio, inverted } = analyzeContrast(state.fg, state.bg);
    state.contrast = ratio;
    const warn = el('contrastWarn');
    if (inverted) {
      warn.textContent = tr('contrastInvert');
      warn.hidden = false;
    } else if (ratio < 4.5) {
      warn.textContent = tr('contrastLow').replace('{ratio}', ratio.toFixed(1));
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }
  }

  function renderQR() {
    updateControlsUI();
    const { payload, kind } = buildPayload();
    state.payload = payload;
    state.payloadType = kind;

    const emptyEl = el('qrEmpty');
    const errEl = el('qrError');
    const prevEl = el('qrPreview');
    const metaEl = el('qrMeta');
    const sumEl = el('payloadSummary');
    const exportBtns = [el('btnDownloadPng'), el('btnDownloadSvg'), el('btnCopyPng')];

    if (!payload) {
      state.matrix = null;
      state.qrVersion = 0;
      state.byteLen = 0;
      emptyEl.hidden = false;
      errEl.hidden = true;
      prevEl.hidden = true;
      prevEl.innerHTML = '';
      metaEl.textContent = tr('metaReady');
      sumEl.textContent = tr('directNote');
      for (const b of exportBtns) b.disabled = true;
      return;
    }

    try {
      const bytes = window.QrCore.utf8ToBytes(payload).length;
      const matrix = window.QrCore.encodeQR(payload, 'raw', {
        ecc: state.effectiveEcc,
        border: QUIET_ZONE
      });
      const inner = matrix.length - QUIET_ZONE * 2;
      const ver = Math.round((inner - 17) / 4);
      state.matrix = matrix;
      state.qrVersion = ver;
      state.byteLen = bytes;

      prevEl.innerHTML = buildSvgString(matrix, state.fg, state.bg);
      emptyEl.hidden = true;
      errEl.hidden = true;
      prevEl.hidden = false;
      for (const b of exportBtns) b.disabled = false;

      metaEl.textContent = `${tr('staticBadge')} · V${ver} (${inner}×${inner}) · ${bytes} B · ${eccShortCode(state.effectiveEcc)} · ${state.contrast.toFixed(1)}:1`;
      const kindMap = {
        url: tr('directUrl'),
        wifi: tr('directWifi'),
        vcard: tr('directVcard'),
        contact: tr('directContact'),
        text: tr('directText')
      };
      sumEl.textContent = kindMap[kind] || tr('directNote');
    } catch {
      state.matrix = null;
      emptyEl.hidden = true;
      prevEl.hidden = true;
      prevEl.innerHTML = '';
      errEl.textContent = tr('tooLong');
      errEl.hidden = false;
      metaEl.textContent = tr('metaReady');
      for (const b of exportBtns) b.disabled = true;
    }
  }

  // Mode switching
  const MODE_MAP = {
    text: { tab: 'tab-text', panel: 'panel-text' },
    wifi: { tab: 'tab-wifi', panel: 'panel-wifi' },
    vcard: { tab: 'tab-vcard', panel: 'panel-vcard' },
    contact: { tab: 'tab-contact', panel: 'panel-contact' }
  };
  function setMode(mode) {
    if (!MODE_MAP[mode]) return;
    state.mode = mode;
    for (const [m, ids] of Object.entries(MODE_MAP)) {
      const tab = el(ids.tab);
      const panel = el(ids.panel);
      const active = m === mode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      panel.hidden = !active;
    }
    renderQR();
  }

  for (const [m, ids] of Object.entries(MODE_MAP)) {
    el(ids.tab).onclick = () => setMode(m);
  }

  // Inputs wiring
  const liveInputs = ['textInput', 'wifiSsid', 'wifiPass', 'wifiSec', 'wifiHidden', 'vcName', 'vcPhone', 'vcEmail', 'vcOrg', 'vcUrl', 'contactValue', 'contactSubject'];
  for (const id of liveInputs) {
    const node = el(id);
    if (!node) continue;
    node.addEventListener(node.type === 'checkbox' || node.tagName === 'SELECT' ? 'change' : 'input', renderQR);
  }

  // Wi-Fi security toggle disables password field for nopass
  el('wifiSec').addEventListener('change', () => {
    const isNone = el('wifiSec').value === 'nopass';
    el('wifiPass').disabled = isNone;
    el('btnTogglePass').disabled = isNone;
    renderQR();
  });

  // Wi-Fi password visibility toggle
  el('btnTogglePass').onclick = () => {
    const input = el('wifiPass');
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    el('btnTogglePass').setAttribute('aria-pressed', String(!showing));
    el('btnTogglePass').setAttribute('aria-label', tr(showing ? 'showPass' : 'hidePass'));
  };

  // Contact type switch
  function syncContactKind() {
    const isEmail = el('contactKind').value === 'mailto';
    el('contactSubjectWrap').hidden = !isEmail;
    const lbl = el('contactValueLabel');
    lbl.dataset.text = isEmail ? 'contactEmailVal' : 'contactPhoneVal';
    lbl.textContent = tr(lbl.dataset.text);
    const val = el('contactValue');
    val.type = isEmail ? 'email' : 'tel';
    val.placeholder = isEmail ? 'name@example.com' : '+886 912 345 678';
    renderQR();
  }
  el('contactKind').addEventListener('change', syncContactKind);

  // Paste & Clear buttons
  el('btnPaste').onclick = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        el('textInput').value = txt;
        renderQR();
        showToast(tr('pasted'));
      }
    } catch {
      showToast(tr('pasteFailed'));
    }
  };
  el('btnClear').onclick = () => {
    if (!el('textInput').value) return;
    el('textInput').value = '';
    renderQR();
    showToast(tr('cleared'));
  };

  // Advanced controls
  for (const btn of document.querySelectorAll('[data-ecc]')) {
    btn.onclick = () => {
      if (hasCenterMark()) return;
      state.ecc = btn.dataset.ecc;
      savePrefs();
      renderQR();
    };
  }
  for (const btn of document.querySelectorAll('[data-size]')) {
    btn.onclick = () => {
      state.pngSize = Number(btn.dataset.size);
      savePrefs();
      renderQR();
    };
  }
  for (const btn of document.querySelectorAll('.swatch-btn')) {
    btn.onclick = () => {
      state.fg = btn.dataset.fg;
      state.bg = btn.dataset.bg;
      savePrefs();
      renderQR();
    };
  }
  el('fgColor').addEventListener('input', e => { state.fg = e.target.value.toLowerCase(); savePrefs(); renderQR(); });
  el('bgColor').addEventListener('input', e => { state.bg = e.target.value.toLowerCase(); savePrefs(); renderQR(); });
  el('btnResetColors').onclick = () => {
    state.fg = '#111111';
    state.bg = '#ffffff';
    savePrefs();
    renderQR();
  };

  // Center mark: text or local image
  el('logoText').addEventListener('input', e => {
    state.logoText = e.target.value;
    if (state.logoText.trim() && state.logoDataUrl) {
      state.logoDataUrl = '';
      state.logoImg = null;
      state.logoName = '';
      el('logoFile').value = '';
      el('btnClearLogo').hidden = true;
      el('logoFileName').hidden = true;
    }
    renderQR();
  });
  el('btnUploadLogo').onclick = () => el('logoFile').click();
  el('logoFile').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast(tr('logoTooLarge'));
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        state.logoDataUrl = dataUrl;
        state.logoImg = img;
        state.logoName = file.name;
        state.logoText = '';
        el('logoText').value = '';
        el('btnClearLogo').hidden = false;
        el('logoFileName').textContent = tr('logoLoaded').replace('{name}', file.name);
        el('logoFileName').hidden = false;
        renderQR();
      };
      img.setAttribute('src', dataUrl);
    };
    reader.readAsDataURL(file);
  });
  el('btnClearLogo').onclick = () => {
    state.logoDataUrl = '';
    state.logoImg = null;
    state.logoName = '';
    el('logoFile').value = '';
    el('btnClearLogo').hidden = true;
    el('logoFileName').hidden = true;
    renderQR();
  };

  // Export actions
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportBasename() {
    return `qr-${state.mode}-${state.qrVersion || 1}`;
  }

  el('btnDownloadPng').onclick = async () => {
    if (!state.matrix) return;
    try {
      const blob = await renderPngBlob();
      triggerDownload(blob, `${exportBasename()}-${state.pngSize}px.png`);
      showToast(tr('downloadedPng'));
    } catch {
      showToast(tr('copyFailed'));
    }
  };
  el('btnDownloadSvg').onclick = () => {
    if (!state.matrix) return;
    const svg = buildSvgString(state.matrix, state.fg, state.bg);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${exportBasename()}.svg`);
    showToast(tr('downloadedSvg'));
  };
  el('btnCopyPng').onclick = async () => {
    if (!state.matrix) return;
    try {
      const blob = await renderPngBlob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast(tr('copiedImage'));
        return;
      }
      if (navigator.share && navigator.canShare) {
        const file = new File([blob], `${exportBasename()}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: tr('appName') });
          return;
        }
      }
      showToast(tr('copyFailed'));
    } catch {
      showToast(tr('copyFailed'));
    }
  };

  // R053 Share tool button inside Help (clean tool URL only, never includes user input)
  el('btnShareTool').onclick = async () => {
    const shareUrl = location.protocol === 'file:'
      ? 'https://peterkuo.github.io/qr-maker/'
      : location.origin + location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: tr('appName'), url: shareUrl });
        showToast(tr('sharedTool'));
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast(tr('copiedLink'));
    } catch {
      showToast(tr('copyFailed'));
    }
  };

  // Translate UI
  function translate() {
    const code = currentLang();
    const t = messages[code];
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appName;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key]) node.textContent = t[key];
    }
    el('textInput').placeholder = t.textPlaceholder;
    const showing = el('wifiPass').type === 'text';
    el('btnTogglePass').setAttribute('aria-label', showing ? t.hidePass : t.showPass);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderQR();
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  el('help').onclick = () => dialog.showModal();
  document.addEventListener('keydown', e => {
    if (e.key === '?' && !dialog.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      dialog.showModal();
    }
  });

  // Optional non-sensitive mode hash (#mode=wifi)
  const hashMode = new URLSearchParams(location.hash.replace(/^#/, '')).get('mode');
  loadPrefs();
  if (['text', 'wifi', 'vcard', 'contact'].includes(hashMode)) state.mode = hashMode;
  setMode(state.mode);
  translate();
})();
