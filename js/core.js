/* FormGenPro core — pure logic: prompt parsing, templates, validation, export.
   Works in browser (window.FormGenCore) and Node (module.exports) for tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FormGenCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  let seq = 0;
  const uid = () => 'f' + (++seq).toString(36) + Date.now().toString(36).slice(-4);
  const slug = s => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'field';
  const titleCase = s => String(s || '').trim().replace(/\b\w/g, c => c.toUpperCase());

  function field(label, type, opts = {}) {
    return {
      id: opts.id || uid(), name: slug(label), label: titleCase(label),
      type: type || 'text', required: !!opts.required,
      placeholder: opts.placeholder || '', options: opts.options || [],
      section: opts.section || ''
    };
  }

  /* keyword -> field blueprint */
  const RULES = [
    [/full ?name|^name$|your name/, () => field('Full Name', 'text', { required: true, placeholder: 'e.g. Pugal B' })],
    [/e-?mail/, () => field('Email Address', 'email', { required: true, placeholder: 'you@example.com' })],
    [/phone|mobile|contact number|whatsapp/, () => field('Phone Number', 'phone', { required: true, placeholder: '+91 98765 43210' })],
    [/resume|cv\b/, () => field('Resume Upload', 'file', { required: true })],
    [/cover letter/, () => field('Cover Letter', 'textarea', { placeholder: 'Why are you a great fit?' })],
    [/experience|years/, () => field('Years of Experience', 'number', { required: true, placeholder: 'e.g. 2' })],
    [/skill/, () => field('Skills', 'checkbox', { options: ['Python', 'JavaScript', 'Machine Learning', 'SQL', 'React'] })],
    [/linkedin/, () => field('LinkedIn Profile', 'text', { placeholder: 'linkedin.com/in/you' })],
    [/github|portfolio/, () => field('Portfolio / GitHub', 'text', { placeholder: 'github.com/you' })],
    [/salary|ctc|expected pay/, () => field('Expected Salary (LPA)', 'number', { placeholder: 'e.g. 6' })],
    [/notice period/, () => field('Notice Period', 'select', { options: ['Immediate', '15 days', '30 days', '60 days', '90 days'] })],
    [/location|city/, () => field('Current City', 'text', { placeholder: 'e.g. Chennai' })],
    [/date of birth|dob|birth/, () => field('Date of Birth', 'date', {})],
    [/gender/, () => field('Gender', 'radio', { options: ['Female', 'Male', 'Prefer not to say'] })],
    [/age/, () => field('Age', 'number', { placeholder: 'e.g. 24' })],
    [/address/, () => field('Address', 'textarea', { placeholder: 'Street, area, city, PIN' })],
    [/company|organisation|organization/, () => field('Company', 'text', { placeholder: 'Company name' })],
    [/job title|role|position|designation/, () => field('Job Title', 'text', { placeholder: 'e.g. AI Engineer' })],
    [/department|team/, () => field('Department', 'select', { options: ['Engineering', 'Design', 'Marketing', 'Operations', 'HR'] })],
    [/rating|rate|stars|satisfaction|score/, () => field('Your Rating', 'rating', { required: true })],
    [/feedback|review|comment|suggestion/, () => field('Your Feedback', 'textarea', { placeholder: 'Tell us what you think…' })],
    [/message|description|details|query|issue|problem/, () => field('Message', 'textarea', { required: true, placeholder: 'Describe it here…' })],
    [/subject|topic/, () => field('Subject', 'text', { required: true, placeholder: 'Short subject' })],
    [/priority|urgency/, () => field('Priority', 'radio', { options: ['Low', 'Medium', 'High', 'Critical'] })],
    [/category|type of/, () => field('Category', 'select', { options: ['General', 'Technical', 'Billing', 'Account'] })],
    [/ticket/, () => field('Ticket Type', 'select', { options: ['Bug', 'Feature Request', 'Question', 'Other'] })],
    [/event|session|workshop/, () => field('Select Session', 'select', { required: true, options: ['Morning Session', 'Afternoon Session', 'Evening Session'] })],
    [/ticket count|seats|attendees|guests|how many/, () => field('Number of Attendees', 'number', { required: true, placeholder: 'e.g. 2' })],
    [/meal|food|diet/, () => field('Meal Preference', 'radio', { options: ['Vegetarian', 'Non-Vegetarian', 'Vegan'] })],
    [/t-?shirt|shirt size/, () => field('T-Shirt Size', 'select', { options: ['S', 'M', 'L', 'XL', 'XXL'] })],
    [/date/, () => field('Preferred Date', 'date', { required: true })],
    [/time/, () => field('Preferred Time', 'select', { options: ['9 AM', '11 AM', '2 PM', '4 PM', '6 PM'] })],
    [/budget/, () => field('Budget', 'select', { options: ['Under ₹10k', '₹10k–₹50k', '₹50k–₹1L', 'Above ₹1L'] })],
    [/website|url/, () => field('Website', 'text', { placeholder: 'https://' })],
    [/upload|attachment|document|file/, () => field('Upload File', 'file', {})],
    [/consent|agree|terms/, () => field('I agree to the terms', 'checkbox', { required: true, options: ['Yes, I agree'] })],
    [/newsletter|subscribe/, () => field('Subscribe to newsletter', 'checkbox', { options: ['Yes, keep me updated'] })],
    [/how did you hear|source|referral/, () => field('How did you hear about us?', 'select', { options: ['Google', 'LinkedIn', 'Friend', 'Event', 'Other'] })],
    [/recommend/, () => field('Would you recommend us?', 'radio', { options: ['Yes', 'Maybe', 'No'] })],
    [/qualification|education|degree/, () => field('Highest Qualification', 'select', { options: ['B.Tech', 'M.Tech', 'B.Sc', 'MBA', 'Other'] })],
    [/college|university|institution/, () => field('College / University', 'text', {})],
    [/password/, () => field('Password', 'text', { required: true, placeholder: '••••••••' })],
  ];

  function fieldForPhrase(phrase) {
    const p = phrase.toLowerCase().trim();
    for (const [re, make] of RULES) if (re.test(p)) return make();
    // generic: infer type from wording
    if (/select|choose|dropdown/.test(p)) return field(phrase, 'select', { options: ['Option 1', 'Option 2', 'Option 3'] });
    if (/long|essay|explain|why/.test(p)) return field(phrase, 'textarea', {});
    return field(phrase.replace(/\b(field|input|box)\b/g, '').trim() || 'Field', 'text', {});
  }

  const INTENTS = [
    [/job|hiring|career|apply|candidate|recruit/, 'Job Application'],
    [/event|registration|register|workshop|conference|meetup|webinar/, 'Event Registration'],
    [/feedback|review|satisfaction/, 'Feedback Form'],
    [/lead|enquiry|inquiry|contact|demo request|quote/, 'Lead Capture'],
    [/survey|questionnaire|poll/, 'Survey'],
    [/support|ticket|helpdesk|complaint/, 'Support Ticket'],
    [/admission|enroll|course/, 'Admission Enquiry'],
    [/order|booking|appointment/, 'Booking Form'],
  ];

  function parsePrompt(prompt) {
    const text = String(prompt || '').trim();
    const lower = text.toLowerCase();
    let title = 'Untitled Form';
    for (const [re, t] of INTENTS) if (re.test(lower)) { title = t; break; }
    const nameMatch = text.match(/^(.{3,40}?)\s+form\b/i);
    if (nameMatch && title === 'Untitled Form') title = titleCase(nameMatch[1]) + ' Form';

    // extract listed items: after with/including/asking for/fields: ... else whole text chunks
    let listPart = '';
    const m = lower.match(/(?:with|including|asking for|collect|fields?[:\s]|contains?)\s+(.+)$/);
    if (m) listPart = m[1];
    let phrases = [];
    if (listPart) {
      phrases = listPart.replace(/\.$/, '').split(/,|\band\b|;/).map(s => s.trim()).filter(s => s.length > 1 && s.length < 60);
    }
    let fields = [];
    const seen = new Set();
    const push = f => { if (f && !seen.has(f.name)) { seen.add(f.name); fields.push(f); } };
    phrases.forEach(p => push(fieldForPhrase(p)));

    // scan whole prompt for known concepts not in list
    if (fields.length < 3) {
      for (const [re, make] of RULES) if (re.test(lower)) push(make());
    }
    if (!fields.length) {
      push(field('Full Name', 'text', { required: true, placeholder: 'e.g. Pugal B' }));
      push(field('Email Address', 'email', { required: true, placeholder: 'you@example.com' }));
      push(field('Message', 'textarea', { required: true, placeholder: 'Your message…' }));
    }
    // required markers in prompt
    if (/required|mandatory/.test(lower)) fields.forEach(f => { if (['full_name', 'email_address'].includes(f.name)) f.required = true; });
    return { title, description: 'Generated by FormGenPro from: “' + text.slice(0, 120) + '”', fields };
  }

  function template(id) {
    const T = {
      job: { title: 'Job Application', description: 'Apply in two minutes. We reply within a week.', fields: [
        field('Full Name', 'text', { required: true, placeholder: 'e.g. Pugal B', section: 'About you' }),
        field('Email Address', 'email', { required: true, placeholder: 'you@example.com', section: 'About you' }),
        field('Phone Number', 'phone', { required: true, placeholder: '+91 98765 43210', section: 'About you' }),
        field('Current City', 'text', { placeholder: 'e.g. Chennai', section: 'About you' }),
        field('Years of Experience', 'number', { required: true, placeholder: 'e.g. 2', section: 'Experience' }),
        field('Skills', 'checkbox', { options: ['Python', 'JavaScript', 'Machine Learning', 'SQL', 'React'], section: 'Experience' }),
        field('Resume Upload', 'file', { required: true, section: 'Experience' }),
        field('Cover Letter', 'textarea', { placeholder: 'Why are you a great fit?', section: 'Experience' }),
      ]},
      event: { title: 'Event Registration', description: 'Reserve your seat — limited spots.', fields: [
        field('Full Name', 'text', { required: true, placeholder: 'e.g. Pugal B' }),
        field('Email Address', 'email', { required: true, placeholder: 'you@example.com' }),
        field('Select Session', 'select', { required: true, options: ['Morning Session', 'Afternoon Session', 'Evening Session'] }),
        field('Number of Attendees', 'number', { required: true, placeholder: 'e.g. 2' }),
        field('Meal Preference', 'radio', { options: ['Vegetarian', 'Non-Vegetarian', 'Vegan'] }),
        field('T-Shirt Size', 'select', { options: ['S', 'M', 'L', 'XL', 'XXL'] }),
      ]},
      feedback: { title: 'Feedback Form', description: 'Tell us how we did.', fields: [
        field('Full Name', 'text', { placeholder: 'Your name (optional)' }),
        field('Your Rating', 'rating', { required: true }),
        field('Would you recommend us?', 'radio', { options: ['Yes', 'Maybe', 'No'] }),
        field('Your Feedback', 'textarea', { placeholder: 'What did you love? What can improve?' }),
      ]},
      lead: { title: 'Lead Capture', description: 'Get a free demo and pricing.', fields: [
        field('Full Name', 'text', { required: true, placeholder: 'e.g. Pugal B' }),
        field('Email Address', 'email', { required: true, placeholder: 'you@company.com' }),
        field('Company', 'text', { required: true, placeholder: 'Company name' }),
        field('Budget', 'select', { options: ['Under ₹10k', '₹10k–₹50k', '₹50k–₹1L', 'Above ₹1L'] }),
        field('Message', 'textarea', { placeholder: 'What are you looking for?' }),
      ]},
      survey: { title: 'Survey', description: 'Two minutes, honest answers.', fields: [
        field('Age', 'number', { placeholder: 'e.g. 24' }),
        field('Current City', 'text', { placeholder: 'e.g. Chennai' }),
        field('How did you hear about us?', 'select', { options: ['Google', 'LinkedIn', 'Friend', 'Event', 'Other'] }),
        field('Your Rating', 'rating', { required: true }),
        field('Your Feedback', 'textarea', { placeholder: 'Anything else?' }),
      ]},
      support: { title: 'Support Ticket', description: 'We usually reply within 4 working hours.', fields: [
        field('Full Name', 'text', { required: true }),
        field('Email Address', 'email', { required: true, placeholder: 'you@example.com' }),
        field('Ticket Type', 'select', { required: true, options: ['Bug', 'Feature Request', 'Question', 'Other'] }),
        field('Priority', 'radio', { options: ['Low', 'Medium', 'High', 'Critical'] }),
        field('Subject', 'text', { required: true, placeholder: 'Short subject' }),
        field('Message', 'textarea', { required: true, placeholder: 'Describe the issue…' }),
        field('Upload File', 'file', {}),
      ]},
    };
    const t = T[id];
    return t ? JSON.parse(JSON.stringify(t)) : null;
  }
  const templateList = () => [
    { id: 'job', name: 'Job Application', desc: 'Name, contact, experience, skills, resume' },
    { id: 'event', name: 'Event Registration', desc: 'Session, attendees, meal, t-shirt size' },
    { id: 'feedback', name: 'Feedback', desc: 'Rating, recommend, comments' },
    { id: 'lead', name: 'Lead Capture', desc: 'Company, budget, enquiry message' },
    { id: 'survey', name: 'Survey', desc: 'Demographics, source, rating' },
    { id: 'support', name: 'Support Ticket', desc: 'Type, priority, subject, attachment' },
  ];

  function validate(form, values) {
    const errors = {};
    (form.fields || []).forEach(f => {
      const v = values ? values[f.name] : undefined;
      const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
      if (f.required && empty) { errors[f.name] = f.label + ' is required'; return; }
      if (empty) return;
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v))) errors[f.name] = 'Enter a valid email address';
      if (f.type === 'phone' && String(v).replace(/\D/g, '').length < 10) errors[f.name] = 'Enter a valid phone number';
      if (f.type === 'number' && isNaN(Number(v))) errors[f.name] = 'Enter a number';
      if (f.type === 'rating' && (Number(v) < 1 || Number(v) > 5)) errors[f.name] = 'Pick a rating from 1 to 5';
      if (f.type === 'date' && isNaN(Date.parse(v))) errors[f.name] = 'Pick a valid date';
    });
    return { ok: !Object.keys(errors).length, errors };
  }

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function fieldHTML(f) {
    const req = f.required ? ' required' : '';
    const label = `<label for="${f.name}">${esc(f.label)}${f.required ? ' *' : ''}</label>`;
    let input = '';
    if (f.type === 'textarea') input = `<textarea id="${f.name}" name="${f.name}" placeholder="${esc(f.placeholder)}"${req}></textarea>`;
    else if (f.type === 'select') input = `<select id="${f.name}" name="${f.name}"${req}><option value="">Select…</option>${f.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`;
    else if (f.type === 'radio' || f.type === 'checkbox')
      input = f.options.map(o => `<label class="opt"><input type="${f.type}" name="${f.name}" value="${esc(o)}"> ${esc(o)}</label>`).join('');
    else if (f.type === 'rating')
      input = [1, 2, 3, 4, 5].map(n => `<label class="opt"><input type="radio" name="${f.name}" value="${n}"> ${n}★</label>`).join('');
    else {
      const typeMap = { email: 'email', phone: 'tel', number: 'number', date: 'date', file: 'file', text: 'text' };
      input = `<input id="${f.name}" name="${f.name}" type="${typeMap[f.type] || 'text'}" placeholder="${esc(f.placeholder)}"${req}>`;
    }
    return `  <div class="fg-field">\n    ${label}\n    ${input}\n  </div>`;
  }

  function exportHTML(form) {
    return `<!-- Generated by FormGenPro -->\n<form class="fg-form" method="post">\n  <h2>${esc(form.title)}</h2>\n${form.description ? `  <p>${esc(form.description)}</p>\n` : ''}${form.fields.map(fieldHTML).join('\n')}\n  <button type="submit">Submit</button>\n</form>`;
  }

  function exportJSON(form) {
    return JSON.stringify({
      title: form.title, description: form.description || '',
      fields: form.fields.map(f => ({ name: f.name, label: f.label, type: f.type, required: f.required, placeholder: f.placeholder, options: f.options, section: f.section || undefined }))
    }, null, 2);
  }

  function submissionsCSV(form, subs) {
    const cols = ['submitted_at'].concat(form.fields.map(f => f.name));
    const cell = v => '"' + String(v == null ? '' : Array.isArray(v) ? v.join('; ') : v).replace(/"/g, '""') + '"';
    const rows = subs.map(s => cols.map(c => cell(c === 'submitted_at' ? s.at : s.values[c])).join(','));
    return cols.join(',') + '\n' + rows.join('\n');
  }

  function completionEstimate(form) {
    const secs = { text: 8, email: 8, phone: 10, number: 6, date: 8, select: 5, radio: 5, checkbox: 9, textarea: 35, file: 15, rating: 4 };
    const total = (form.fields || []).reduce((a, f) => a + (secs[f.type] || 8), 0);
    return { seconds: total, label: total < 60 ? '~' + total + ' sec' : '~' + Math.round(total / 60 * 10) / 10 + ' min' };
  }

  return { field, slug, parsePrompt, template, templateList, validate, exportHTML, exportJSON, submissionsCSV, completionEstimate };
});
