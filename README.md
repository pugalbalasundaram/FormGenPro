# FormGenPro

<img src="assets/banner.svg" alt="FormGenPro — Describe it. Get a working form." width="100%"/>

[![Tests](https://img.shields.io/badge/tests-12%20passing-315bff)](#tests)
[![Vanilla JS](https://img.shields.io/badge/vanilla-JS-0a0c14)](#tech-stack)
[![No build step](https://img.shields.io/badge/build-none-315bff)](#run-it)
[![License: MIT](https://img.shields.io/badge/license-MIT-0a0c14)](LICENSE)

**Describe it. Get a working form.** FormGenPro turns one sentence into a complete, validated web form — then lets you edit it visually, preview it live, collect submissions and export it anywhere.

> "Job application with name, email, resume upload, experience, skills" → a working form in seconds.

## The problem

Building a form means writing the same fields, labels, validation and layout again and again — for every application, registration, survey and ticket. FormGenPro removes that repetition: describe the form in plain language, get a sensible working version instantly, and refine it in a visual builder.

## Features

- **Prompt-to-form** — a rule-based NLP parser maps your description to typed fields (text, email, phone, number, date, select, radio, checkbox, textarea, file, rating) with labels, required flags, placeholders and options. Works fully offline in **Demo Mode**.
- **Optional Gemini** — bring your own Google Gemini API key (Settings) for smarter generation. The key stays in your browser's localStorage and is sent only to Google; failures fall back to the Demo parser, clearly labelled.
- **Visual builder** — three-pane studio (prompt rail · canvas · inspector): add, remove, duplicate, drag or arrow-reorder fields; edit label, type, required, placeholder, options and section.
- **Live preview** — fillable form with real validation (required, email, phone, number, rating, date), progress bar, and multi-step mode grouped by section.
- **Templates gallery** — job application, event registration, feedback, lead capture, survey, support ticket. One click to load.
- **Submissions** — submit the preview and responses are stored locally, shown in a table with a 7-day chart, exportable as CSV or JSON.
- **Export** — copy a standalone HTML form snippet or a JSON schema.
- **Analytics mini** — field count, required count, completion-time estimate, submission count.
- **Saved forms library** — save, reopen, duplicate and delete forms (localStorage).

## Screenshots

| Home | Builder |
|---|---|
| ![Home](screenshots/home.png) | ![Builder](screenshots/builder.png) |
| **Preview** | **Templates** |
| ![Preview](screenshots/preview.png) | ![Templates](screenshots/templates.png) |
| **Submissions** | **Mobile** |
| ![Submissions](screenshots/submissions.png) | ![Mobile](screenshots/mobile.png) |

## Architecture

```mermaid
flowchart TD
    U["👤 User<br/>one-sentence prompt"] --> P["▦ Prompt Parser<br/>intent + field rules, offline"]
    U -.->|"optional BYO key"| G["✨ Google Gemini<br/>smarter generation"]
    P --> F["⬢ Form Model<br/>typed fields, sections, validation rules"]
    G --> F
    T["◉ Templates<br/>6 ready forms"] --> F
    F --> B["◎ Visual Builder<br/>rail · canvas · inspector"]
    B --> F
    F --> V["▶ Live Preview<br/>validation · progress · multi-step"]
    V --> S["▤ Submissions<br/>localStorage · CSV / JSON export"]
    F --> E["⬆ Export<br/>standalone HTML · JSON schema"]
    F --> L["▣ Library<br/>saved forms, localStorage"]
```

**How it flows:** a prompt (or template) becomes a typed form model. The builder edits that model; the preview renders and validates it; submissions and saved forms persist locally. Gemini, when a key is provided, only replaces the parsing step — everything else is identical.

## Tech stack

- Vanilla JavaScript (no framework, no build step), semantic HTML, modern CSS (3D card stack, pointer tilt, reduced-motion aware)
- Poppins typography; light theme, strict dual-colour system — off-white `#f4f6ff`, ink `#0d1120`, cobalt `#315bff`
- `js/core.js` — pure parser/validation/export logic, shared by the app and the Node test suite
- Optional Google Gemini API (bring your own key)

## Run it

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Deep links work too: `index.html?view=builder`, `?view=preview`, `?view=templates`.

## Gemini key (optional)

1. Get a key from Google AI Studio.
2. In FormGenPro, open **Settings**, paste the key, save.
3. Generation now uses Gemini; remove the key any time to return to Demo Mode.

The key is stored only in your browser's localStorage and sent only to Google's API. Never commit a key to this repo.

## Data honesty

- Demo Mode parsing is deterministic rule-based NLP — no AI model, no network.
- Forms, submissions and the optional key live in **localStorage on your device**. There is no backend and no account; clearing browser data clears them. Export CSV/JSON for backup.
- File fields record the chosen file's name in submissions; file contents are not uploaded anywhere.

## Tests

```bash
node --test
```

12 tests covering prompt parsing, templates, validation, HTML/JSON export, CSV quoting and completion estimates.

## Project structure

```
FormGenPro/
├── index.html          # app shell: home, builder, preview, templates, submissions, library, settings
├── css/styles.css      # dual-colour light studio, 3D card stack, responsive + mobile nav
├── js/core.js          # pure logic: parser, templates, validation, export (browser + Node)
├── js/app.js           # UI wiring, Gemini client, localStorage
├── assets/             # logo.svg, favicon.svg, banner.svg
├── screenshots/        # README screenshots
└── tests/core.test.js  # node --test suite
```

## Roadmap

- Shareable form links with hosted submissions (optional backend)
- Conditional logic (show field X when Y is chosen)
- More field types: signature, payment, address autocomplete
- Theme presets within the dual-colour system

## License

MIT — see [LICENSE](LICENSE).

Built by **Pugal B** · [GitHub](https://github.com/pugalbalasundaram)
