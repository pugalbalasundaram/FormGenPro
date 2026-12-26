const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/core.js');

test('parsePrompt: job application example from spec', () => {
  const f = C.parsePrompt('job application with name, email, resume upload, experience, skills');
  assert.strictEqual(f.title, 'Job Application');
  const types = f.fields.map(x => x.type);
  assert.ok(types.includes('email'));
  assert.ok(types.includes('file'));
  assert.ok(types.includes('number')); // experience
  assert.ok(types.includes('checkbox')); // skills
  assert.ok(f.fields.find(x => x.type === 'email').required);
});

test('parsePrompt: event registration', () => {
  const f = C.parsePrompt('Event registration with name, email, session, attendees, meal preference');
  assert.strictEqual(f.title, 'Event Registration');
  assert.ok(f.fields.some(x => x.type === 'select'));
  assert.ok(f.fields.some(x => x.type === 'radio'));
});

test('parsePrompt: vague prompt falls back to name/email/message', () => {
  const f = C.parsePrompt('make me a form');
  assert.strictEqual(f.fields.length, 3);
  assert.deepStrictEqual(f.fields.map(x => x.type), ['text', 'email', 'textarea']);
});

test('parsePrompt: dedupes repeated fields', () => {
  const f = C.parsePrompt('contact form with email, email, name, email');
  assert.strictEqual(f.fields.filter(x => x.type === 'email').length, 1);
});

test('parsePrompt: generic listed items become text fields', () => {
  const f = C.parsePrompt('survey with favourite colour, home town, nickname');
  assert.ok(f.fields.length >= 3);
  assert.ok(f.fields.some(x => /Colour/i.test(x.label)));
});

test('templates: all six load with fields', () => {
  for (const t of C.templateList()) {
    const tpl = C.template(t.id);
    assert.ok(tpl && tpl.fields.length >= 4, t.id);
    assert.ok(tpl.title.length > 2);
  }
  assert.strictEqual(C.template('nope'), null);
});

test('validate: required, email, phone, rating', () => {
  const form = C.template('job');
  let r = C.validate(form, {});
  assert.strictEqual(r.ok, false);
  assert.ok(r.errors.full_name);
  r = C.validate(form, { full_name: 'Pugal B', email_address: 'not-an-email', phone_number: '123', years_of_experience: '2', resume_upload: 'cv.pdf' });
  assert.ok(r.errors.email_address);
  assert.ok(r.errors.phone_number);
  r = C.validate(form, { full_name: 'Pugal B', email_address: 'a@b.com', phone_number: '+91 98765 43210', years_of_experience: '2', resume_upload: 'cv.pdf' });
  assert.strictEqual(r.ok, true);
  const fb = C.template('feedback');
  assert.strictEqual(C.validate(fb, { your_rating: 9 }).ok, false);
  assert.strictEqual(C.validate(fb, { your_rating: 5 }).ok, true);
});

test('exportHTML: contains fields, required, escaped', () => {
  const form = { title: 'Test <Form>', description: 'd', fields: [C.field('Email Address', 'email', { required: true }), C.field('Meal', 'radio', { options: ['Veg', 'Non-Veg'] })] };
  const html = C.exportHTML(form);
  assert.ok(html.includes('type="email"'));
  assert.ok(html.includes('required'));
  assert.ok(html.includes('Test &lt;Form&gt;'));
  assert.ok(html.includes('value="Veg"'));
});

test('exportJSON: round-trips structure', () => {
  const form = C.template('lead');
  const parsed = JSON.parse(C.exportJSON(form));
  assert.strictEqual(parsed.title, 'Lead Capture');
  assert.strictEqual(parsed.fields.length, form.fields.length);
  assert.ok(parsed.fields.every(f => f.name && f.type));
});

test('submissionsCSV: header, quoting, arrays', () => {
  const form = C.template('feedback');
  const csv = C.submissionsCSV(form, [{ at: '2026-12-26T00:00:00Z', values: { full_name: 'A, B', your_rating: 5, would_you_recommend_us: 'Yes', your_feedback: 'great "app"' } }]);
  const lines = csv.split('\n');
  assert.ok(lines[0].startsWith('submitted_at,full_name'));
  assert.ok(lines[1].includes('"A, B"'));
  assert.ok(lines[1].includes('"great ""app"""'));
});

test('completionEstimate: grows with fields', () => {
  const small = C.completionEstimate({ fields: [C.field('Name', 'text')] });
  const big = C.completionEstimate(C.template('job'));
  assert.ok(big.seconds > small.seconds);
  assert.ok(/sec|min/.test(big.label));
});

test('slug: stable field names', () => {
  assert.strictEqual(C.slug('Email Address'), 'email_address');
  assert.strictEqual(C.slug('  Years of Experience! '), 'years_of_experience');
});
