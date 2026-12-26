/* FormGenPro app — UI wiring. Core logic in js/core.js */
(function () {
  'use strict';
  const C = window.FormGenCore;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const TYPES = ['text', 'email', 'phone', 'number', 'date', 'select', 'radio', 'checkbox', 'textarea', 'file', 'rating'];
  const ICONS = { text: 'Aa', email: '✉', phone: '☎', number: '#', date: '▦', select: '▾', radio: '◎', checkbox: '☑', textarea: '¶', file: '⬆', rating: '★' };
  const LS = { forms: 'formgenpro.forms', subs: 'formgenpro.submissions', key: 'formgenpro.geminiKey', model: 'formgenpro.geminiModel', current: 'formgenpro.current' };
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  let form = load(LS.current, null) || C.template('job');
  let selectedId = null;
  let step = 0;
  let previewValues = {};

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const geminiKey = () => localStorage.getItem(LS.key) || '';
  function refreshMode() {
    $('modePill').textContent = geminiKey() ? 'Gemini Mode' : 'Demo Mode';
    $('genHint').textContent = geminiKey()
      ? 'Gemini is on — generation uses your key, with Demo fallback if it fails.'
      : 'Demo parser works offline. Add a Gemini key in Settings for smarter generation.';
    $('keyStatus').textContent = geminiKey() ? '✓ Key saved locally. Gemini generation is on.' : 'No key saved — Demo parser is active.';
  }

  /* ---------- navigation ---------- */
  function switchView(view) {
    if (!$('view-' + view)) view = 'home';
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    document.querySelectorAll('#nav button, #mobileNav button').forEach(b => {
      b.classList.toggle('active', b.dataset.view === view);
      if (b.dataset.view === view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.body.dataset.view = view;
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (view === 'preview') renderPreview();
    if (view === 'submissions') renderSubmissions();
    if (view === 'library') renderLibrary();
  }
  document.querySelectorAll('#nav button, #mobileNav button').forEach(b =>
    b.addEventListener('click', () => switchView(b.dataset.view)));
  $('brandHome').addEventListener('click', e => { e.preventDefault(); switchView('home'); });

  /* ---------- generation ---------- */
  async function geminiGenerate(prompt) {
    const model = localStorage.getItem(LS.model) || 'gemini-2.5-flash';
    const instruction = 'You design web forms. Reply ONLY with JSON: {"title":"...","description":"...","fields":[{"label":"...","type":"text|email|phone|number|date|select|radio|checkbox|textarea|file|rating","required":true,"placeholder":"...","options":["..."]}]}. Max 12 fields. Form request: ' + prompt;
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
      body: JSON.stringify({ contents: [{ parts: [{ text: instruction }] }] })
    });
    if (!res.ok) throw new Error('Gemini ' + res.status);
    const data = await res.json();
    const text = (data.candidates[0].content.parts || []).map(p => p.text || '').join('');
    const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
    if (!parsed.fields || !parsed.fields.length) throw new Error('empty');
    return {
      title: parsed.title || 'Untitled Form', description: parsed.description || '',
      fields: parsed.fields.slice(0, 14).map(f => C.field(f.label || 'Field', TYPES.includes(f.type) ? f.type : 'text',
        { required: !!f.required, placeholder: f.placeholder || '', options: Array.isArray(f.options) ? f.options : [] }))
    };
  }
  async function generate(prompt) {
    prompt = (prompt || '').trim();
    if (!prompt) { toast('Describe your form first'); return; }
    let used = 'Demo';
    if (geminiKey()) {
      try { form = await geminiGenerate(prompt); used = 'Gemini'; }
      catch (e) { form = C.parsePrompt(prompt); toast('Gemini failed — used Demo parser'); }
    } else form = C.parsePrompt(prompt);
    selectedId = null; step = 0; previewValues = {};
    persist(); renderAll(); switchView('builder');
    toast('✓ ' + form.title + ' generated (' + used + ') — ' + form.fields.length + ' fields');
  }
  $('heroGenerate').addEventListener('click', () => generate($('heroPrompt').value));
  $('heroPrompt').addEventListener('keydown', e => { if (e.key === 'Enter') generate(e.target.value); });
  $('generateBtn').addEventListener('click', () => generate($('promptInput').value));

  const EXAMPLES = [
    'Job application with name, email, resume upload, experience, skills',
    'Event registration with name, email, session, attendees, meal preference',
    'Feedback form with rating, recommend, comments',
    'Support ticket with subject, priority, message, attachment',
  ];
  $('exampleChips').innerHTML = EXAMPLES.map(e => `<button class="chip">${esc(e.split(' with ')[0])}</button>`).join('');
  document.querySelectorAll('#exampleChips .chip').forEach((c, i) =>
    c.addEventListener('click', () => { $('heroPrompt').value = EXAMPLES[i]; generate(EXAMPLES[i]); }));

  /* ---------- builder ---------- */
  $('addGrid').innerHTML = TYPES.map(t => `<button data-add="${t}">+ ${t}</button>`).join('');
  document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
    const f = C.field('New ' + b.dataset.add + ' field', b.dataset.add,
      { options: ['select', 'radio', 'checkbox'].includes(b.dataset.add) ? ['Option 1', 'Option 2'] : [] });
    form.fields.push(f); selectedId = f.id; persist(); renderAll();
  }));
  $('insType').innerHTML = TYPES.map(t => `<option value="${t}">${t}</option>`).join('');

  function persist() { save(LS.current, form); }
  function renderAll() { renderBuilder(); renderHeroCard(); }
  function renderHeroCard() {
    $('scTitle').textContent = form.title;
    $('scFields').innerHTML = form.fields.slice(0, 4).map(f =>
      `<div class="sc-field"><label>${esc(f.label)}${f.required ? ' *' : ''}</label><div class="sc-input">${esc(f.placeholder || f.type)}</div></div>`).join('');
    $('statFields').textContent = form.fields.length;
    $('statTime').textContent = C.completionEstimate(form).label;
    $('statSubs').textContent = load(LS.subs, []).length;
  }
  function renderBuilder() {
    $('formTitle').value = form.title;
    $('formDesc').value = form.description || '';
    $('canvasTitle').textContent = form.title;
    $('canvasMeta').textContent = form.fields.length + ' fields · ' + C.completionEstimate(form).label;
    const list = $('fieldList');
    let html = '', lastSection = null;
    form.fields.forEach((f, i) => {
      if (f.section && f.section !== lastSection) { html += `<div class="section-label">${esc(f.section)}</div>`; lastSection = f.section; }
      html += `<div class="field-card${f.id === selectedId ? ' selected' : ''}" data-id="${f.id}" draggable="true">
        <div class="f-icon">${ICONS[f.type] || 'Aa'}</div>
        <div class="f-main"><strong>${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</strong>
        <span>${f.type}${f.options.length ? ' · ' + f.options.length + ' options' : ''}${f.section ? ' · ' + esc(f.section) : ''}</span></div>
        <div class="f-tools">
          <button data-move="-1" data-i="${i}" title="Move up" aria-label="Move up">↑</button>
          <button data-move="1" data-i="${i}" title="Move down" aria-label="Move down">↓</button>
        </div></div>`;
    });
    list.innerHTML = html;
    $('fieldEmpty').hidden = form.fields.length > 0;
    list.querySelectorAll('.field-card').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('[data-move]')) return;
        selectedId = card.dataset.id; renderBuilder();
      });
      card.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', card.dataset.id));
      card.addEventListener('dragover', e => e.preventDefault());
      card.addEventListener('drop', e => {
        e.preventDefault();
        const dragId = e.dataTransfer.getData('text/plain');
        const from = form.fields.findIndex(x => x.id === dragId);
        const to = form.fields.findIndex(x => x.id === card.dataset.id);
        if (from < 0 || to < 0 || from === to) return;
        const [moved] = form.fields.splice(from, 1);
        form.fields.splice(to, 0, moved); persist(); renderAll();
      });
    });
    list.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i, j = i + (+b.dataset.move);
      if (j < 0 || j >= form.fields.length) return;
      [form.fields[i], form.fields[j]] = [form.fields[j], form.fields[i]];
      persist(); renderAll();
    }));
    renderInspector(); renderAnalytics();
  }
  function renderAnalytics() {
    const req = form.fields.filter(f => f.required).length;
    const subs = load(LS.subs, []).filter(s => s.formTitle === form.title).length;
    $('analytics').innerHTML =
      `<div><strong>${form.fields.length}</strong><span>fields</span></div>
       <div><strong>${req}</strong><span>required</span></div>
       <div><strong>${C.completionEstimate(form).label}</strong><span>completion est.</span></div>
       <div><strong>${subs}</strong><span>submissions</span></div>`;
  }
  function selected() { return form.fields.find(f => f.id === selectedId); }
  function renderInspector() {
    const f = selected();
    $('inspectorEmpty').hidden = !!f;
    $('inspectorBody').hidden = !f;
    if (!f) return;
    $('insLabel').value = f.label;
    $('insType').value = f.type;
    $('insPlaceholder').value = f.placeholder || '';
    $('insSection').value = f.section || '';
    $('insRequired').checked = !!f.required;
    $('insOptionsWrap').style.display = ['select', 'radio', 'checkbox'].includes(f.type) ? '' : 'none';
    $('insOptions').value = (f.options || []).join('\n');
  }
  function bindInspector(id, fn) { $(id).addEventListener('input', e => { const f = selected(); if (!f) return; fn(f, e.target); persist(); renderBuilder(); renderHeroCard(); }); }
  bindInspector('insLabel', (f, el) => { f.label = el.value; f.name = C.slug(el.value); });
  bindInspector('insType', (f, el) => { f.type = el.value; if (['select', 'radio', 'checkbox'].includes(f.type) && !f.options.length) f.options = ['Option 1', 'Option 2']; });
  bindInspector('insPlaceholder', (f, el) => f.placeholder = el.value);
  bindInspector('insSection', (f, el) => f.section = el.value);
  bindInspector('insOptions', (f, el) => f.options = el.value.split('\n').map(s => s.trim()).filter(Boolean));
  $('insRequired').addEventListener('change', e => { const f = selected(); if (f) { f.required = e.target.checked; persist(); renderAll(); } });
  $('insDelete').addEventListener('click', () => {
    form.fields = form.fields.filter(f => f.id !== selectedId); selectedId = null; persist(); renderAll(); toast('Field deleted');
  });
  $('insDuplicate').addEventListener('click', () => {
    const f = selected(); if (!f) return;
    const copy = JSON.parse(JSON.stringify(f));
    copy.id = 'f' + Date.now().toString(36); copy.label = f.label + ' Copy'; copy.name = C.slug(copy.label);
    form.fields.splice(form.fields.indexOf(f) + 1, 0, copy); selectedId = copy.id; persist(); renderAll();
  });
  $('formTitle').addEventListener('input', e => { form.title = e.target.value; persist(); $('canvasTitle').textContent = form.title; renderHeroCard(); });
  $('formDesc').addEventListener('input', e => { form.description = e.target.value; persist(); });
  $('multiStep').addEventListener('change', e => { $('previewMulti').checked = e.target.checked; });

  function copyText(text, label) {
    $('exportBox').value = text;
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('✓ ' + label + ' copied')).catch(() => toast(label + ' ready below'));
    else toast(label + ' ready below');
  }
  $('copyHtml').addEventListener('click', () => copyText(C.exportHTML(form), 'HTML snippet'));
  $('copyJson').addEventListener('click', () => copyText(C.exportJSON(form), 'JSON schema'));

  /* ---------- templates ---------- */
  const TICONS = { job: '▤', event: '▦', feedback: '★', lead: '◎', survey: '☑', support: '✦' };
  function templateCards(el) {
    el.innerHTML = C.templateList().map(t => {
      const tpl = C.template(t.id);
      return `<button class="template-card" data-template="${t.id}">
        <div class="t-icon">${TICONS[t.id]}</div><h3>${t.name}</h3><p>${t.desc}</p>
        <span class="t-meta">${tpl.fields.length} FIELDS · ${C.completionEstimate(tpl).label.toUpperCase()}</span></button>`;
    }).join('');
    el.querySelectorAll('[data-template]').forEach(c => c.addEventListener('click', () => {
      form = C.template(c.dataset.template); selectedId = null; step = 0; previewValues = {};
      persist(); renderAll(); switchView('builder'); toast('✓ ' + form.title + ' loaded');
    }));
  }
  templateCards($('homeTemplates'));
  templateCards($('templateGrid'));

  /* ---------- preview ---------- */
  function stepsOf() {
    const groups = [];
    form.fields.forEach(f => {
      const key = f.section || 'Form';
      let g = groups.find(x => x.name === key);
      if (!g) { g = { name: key, fields: [] }; groups.push(g); }
      g.fields.push(f);
    });
    return groups.length ? groups : [{ name: 'Form', fields: [] }];
  }
  function inputHTML(f) {
    const v = previewValues[f.name];
    if (f.type === 'textarea') return `<textarea name="${f.name}" placeholder="${esc(f.placeholder)}">${esc(v || '')}</textarea>`;
    if (f.type === 'select') return `<select name="${f.name}"><option value="">Select…</option>${f.options.map(o =>
      `<option${v === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    if (f.type === 'radio' || f.type === 'checkbox') return `<div class="opt-row">${f.options.map(o =>
      `<label class="opt"><input type="${f.type}" name="${f.name}" value="${esc(o)}"${(Array.isArray(v) ? v.includes(o) : v === o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</div>`;
    if (f.type === 'rating') return `<div class="stars" data-rating="${f.name}">${[1, 2, 3, 4, 5].map(n =>
      `<button type="button" data-star="${n}" class="${+v >= n ? 'on' : ''}" aria-label="${n} stars">★</button>`).join('')}</div>`;
    const typeMap = { email: 'email', phone: 'tel', number: 'number', date: 'date', file: 'file', text: 'text' };
    return `<input name="${f.name}" type="${typeMap[f.type] || 'text'}" placeholder="${esc(f.placeholder)}" value="${f.type === 'file' ? '' : esc(v || '')}">`;
  }
  function collectValues() {
    const fd = new FormData($('previewForm'));
    form.fields.forEach(f => {
      if (f.type === 'checkbox') previewValues[f.name] = fd.getAll(f.name);
      else if (f.type === 'file') { const file = fd.get(f.name); previewValues[f.name] = file && file.name ? file.name : (previewValues[f.name] || ''); }
      else if (f.type !== 'rating') previewValues[f.name] = fd.get(f.name) || '';
    });
    return previewValues;
  }
  function renderPreview() {
    $('previewTitle').textContent = form.title;
    $('previewDesc').textContent = form.description || '';
    $('submitSuccess').hidden = true;
    const multi = $('previewMulti').checked;
    const groups = stepsOf();
    if (step >= groups.length) step = groups.length - 1;
    const fields = multi ? groups[step].fields : form.fields;
    let html = '', lastSection = null;
    fields.forEach(f => {
      if (!multi && f.section && f.section !== lastSection) { html += `<div class="section-label">${esc(f.section)}</div>`; lastSection = f.section; }
      html += `<div class="p-field" data-field="${f.name}"><label>${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ''}</label>
        ${inputHTML(f)}<div class="error"></div></div>`;
    });
    $('previewForm').innerHTML = html || '<p class="empty">No fields yet.</p>';
    document.querySelectorAll('[data-rating]').forEach(wrap => {
      wrap.querySelectorAll('[data-star]').forEach(btn => btn.addEventListener('click', () => {
        previewValues[wrap.dataset.rating] = +btn.dataset.star;
        wrap.querySelectorAll('[data-star]').forEach(b => b.classList.toggle('on', +b.dataset.star <= +btn.dataset.star));
        updateProgress();
      }));
    });
    $('previewForm').querySelectorAll('input,textarea,select').forEach(el =>
      el.addEventListener('input', () => { collectValues(); updateProgress(); }));
    $('prevStep').hidden = !multi || step === 0;
    $('nextStep').hidden = !multi || step >= groups.length - 1;
    $('submitPreview').hidden = multi && step < groups.length - 1;
    updateProgress();
  }
  function updateProgress() {
    const multi = $('previewMulti').checked;
    const groups = stepsOf();
    let pct, label;
    if (multi) {
      pct = Math.round((step + 1) / groups.length * 100);
      label = 'Step ' + (step + 1) + ' of ' + groups.length + ' — ' + groups[step].name;
    } else {
      const filled = form.fields.filter(f => {
        const v = previewValues[f.name];
        return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length);
      }).length;
      pct = form.fields.length ? Math.round(filled / form.fields.length * 100) : 0;
      label = filled + ' of ' + form.fields.length + ' fields completed · ' + C.completionEstimate(form).label;
    }
    $('progressFill').style.width = pct + '%';
    $('progressLabel').textContent = label + ' · ' + pct + '%';
  }
  $('previewMulti').addEventListener('change', e => { $('multiStep').checked = e.target.checked; step = 0; renderPreview(); });
  $('prevStep').addEventListener('click', () => { collectValues(); step = Math.max(0, step - 1); renderPreview(); });
  $('nextStep').addEventListener('click', () => {
    collectValues();
    const groups = stepsOf();
    const part = { fields: groups[step].fields };
    const { ok, errors } = C.validate(part, previewValues);
    showErrors(errors);
    if (!ok) { toast('Fix the highlighted fields'); return; }
    step++; renderPreview();
  });
  function showErrors(errors) {
    document.querySelectorAll('.p-field').forEach(wrap => {
      const err = errors[wrap.dataset.field];
      wrap.classList.toggle('invalid', !!err);
      wrap.querySelector('.error').textContent = err || '';
    });
  }
  $('submitPreview').addEventListener('click', () => {
    collectValues();
    const { ok, errors } = C.validate(form, previewValues);
    showErrors(errors);
    if (!ok) { toast('Please fix the highlighted fields'); return; }
    const subs = load(LS.subs, []);
    subs.unshift({ id: 's' + Date.now().toString(36), formTitle: form.title, at: new Date().toISOString(), values: JSON.parse(JSON.stringify(previewValues)) });
    save(LS.subs, subs);
    $('submitSuccess').hidden = false;
    previewValues = {}; step = 0;
    renderHeroCard(); renderAnalytics();
    toast('✓ Submission saved');
    setTimeout(renderPreview, 900);
  });

  /* ---------- submissions ---------- */
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }
  function renderSubmissions() {
    const subs = load(LS.subs, []);
    $('subsMeta').textContent = subs.length + ' submission(s) stored locally';
    $('subsEmpty').hidden = subs.length > 0;
    // last 7 days chart
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ key, label: d.toLocaleDateString('en', { weekday: 'short' }), n: subs.filter(s => s.at.slice(0, 10) === key).length });
    }
    const max = Math.max(1, ...days.map(d => d.n));
    $('subsChart').innerHTML = days.map(d =>
      `<div class="bar" style="height:${Math.max(6, d.n / max * 100)}%" title="${d.label}: ${d.n}"><span>${d.n}</span></div>`).join('');
    if (!subs.length) { $('subsTable').innerHTML = ''; return; }
    const cols = ['Form', 'Submitted'].concat(form.fields.map(f => f.label));
    $('subsTable').innerHTML = '<tr>' + cols.map(c => `<th>${esc(c)}</th>`).join('') + '</tr>' +
      subs.map(s => '<tr><td>' + esc(s.formTitle) + '</td><td>' + new Date(s.at).toLocaleString() + '</td>' +
        form.fields.map(f => `<td>${esc(Array.isArray(s.values[f.name]) ? s.values[f.name].join(', ') : s.values[f.name] || '—')}</td>`).join('') + '</tr>').join('');
  }
  $('exportCsv').addEventListener('click', () => {
    const subs = load(LS.subs, []);
    if (!subs.length) return toast('No submissions to export');
    download('submissions.csv', C.submissionsCSV(form, subs), 'text/csv'); toast('✓ CSV downloaded');
  });
  $('exportJsonSubs').addEventListener('click', () => {
    const subs = load(LS.subs, []);
    if (!subs.length) return toast('No submissions to export');
    download('submissions.json', JSON.stringify(subs, null, 2), 'application/json'); toast('✓ JSON downloaded');
  });
  $('clearSubs').addEventListener('click', () => { save(LS.subs, []); renderSubmissions(); renderHeroCard(); toast('Submissions cleared'); });

  /* ---------- library ---------- */
  $('saveTopBtn').addEventListener('click', () => {
    const forms = load(LS.forms, []);
    const existing = forms.findIndex(f => f.title === form.title);
    const copy = JSON.parse(JSON.stringify(form));
    if (existing >= 0) forms[existing] = copy; else forms.unshift(copy);
    save(LS.forms, forms); toast('✓ “' + form.title + '” saved to Library');
  });
  function renderLibrary() {
    const forms = load(LS.forms, []);
    $('libraryEmpty').hidden = forms.length > 0;
    $('libraryGrid').innerHTML = forms.map((f, i) =>
      `<div class="template-card"><div class="t-icon">▤</div><h3>${esc(f.title)}</h3>
       <p>${esc(f.description || 'Saved form')}</p><span class="t-meta">${f.fields.length} FIELDS</span>
       <div class="row-btns"><button class="btn primary" data-load="${i}">Open</button>
       <button class="btn ghost" data-dup="${i}">Duplicate</button>
       <button class="btn danger" data-del="${i}">Delete</button></div></div>`).join('');
    $('libraryGrid').querySelectorAll('[data-load]').forEach(b => b.addEventListener('click', () => {
      form = JSON.parse(JSON.stringify(forms[+b.dataset.load])); selectedId = null; step = 0; previewValues = {};
      persist(); renderAll(); switchView('builder'); toast('✓ ' + form.title + ' opened');
    }));
    $('libraryGrid').querySelectorAll('[data-dup]').forEach(b => b.addEventListener('click', () => {
      const copy = JSON.parse(JSON.stringify(forms[+b.dataset.dup])); copy.title += ' Copy';
      forms.unshift(copy); save(LS.forms, forms); renderLibrary();
    }));
    $('libraryGrid').querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      forms.splice(+b.dataset.del, 1); save(LS.forms, forms); renderLibrary(); toast('Form deleted');
    }));
  }

  /* ---------- settings ---------- */
  $('geminiModel').value = localStorage.getItem(LS.model) || 'gemini-2.5-flash';
  $('saveKey').addEventListener('click', () => {
    const k = $('geminiKey').value.trim();
    if (!k) return toast('Paste a key first');
    localStorage.setItem(LS.key, k);
    localStorage.setItem(LS.model, $('geminiModel').value);
    $('geminiKey').value = ''; refreshMode(); toast('✓ Gemini key saved locally');
  });
  $('clearKey').addEventListener('click', () => { localStorage.removeItem(LS.key); refreshMode(); toast('Key removed — Demo Mode'); });
  $('geminiModel').addEventListener('change', e => localStorage.setItem(LS.model, e.target.value));

  /* card-stack pointer tilt */
  const stack = $('cardStack');
  if (stack && matchMedia('(pointer:fine)').matches) {
    stack.parentElement.addEventListener('pointermove', e => {
      const r = stack.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      stack.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 10}deg)`;
    });
    stack.parentElement.addEventListener('pointerleave', () => stack.style.transform = '');
  }

  /* deep links ?view=builder etc. */
  const params = new URLSearchParams(location.search);
  refreshMode(); renderAll();
  if (params.get('prompt')) { $('heroPrompt').value = params.get('prompt'); }
  switchView(params.get('view') || 'home');
})();
