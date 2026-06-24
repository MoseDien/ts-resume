# ts-resume

TypeScript local resume workbench powered by bigmodel.cn.

It is a local web product:

- React frontend for editing, preview, facts, versions, and commands.
- Node TypeScript backend for file access, JSON memory, BigModel calls, versioning, and future browser/PDF export.
- Local files remain the source of truth.

## Quick Start

```bash
cp .env.example .env
# Edit .env and set BIGMODEL_API_KEY
npm install
npm run dev
```

Open:

```text
http://127.0.0.1:5173
```

Put source materials here:

```text
input/
resume/
```

Generated versions are saved in `resume/`, for example:

```text
resume/bxp-v1-0623-zh.md
resume/bxp-v2-0623-en.md
```

Structured memory is saved in:

```text
data/profile.json
data/facts.json
data/input_manifest.json
data/sessions/*.json
```

## Architecture

```text
web/ React UI
  -> /api/*
src/server local Node API
  -> src/core agent orchestration
  -> src/store local JSON and Markdown files
  -> src/llm bigmodel.cn client
  -> src/renderer Markdown/HTML rendering
  -> src/browser future Playwright PDF export
```

## MVP Features

- Sync `input/` into `data/profile.json` and `data/facts.json`.
- Show original resume and generated versions.
- Add user facts from the UI.
- Select output language.
- Generate a new Markdown resume version.
- Review the current Markdown version.

## Optional PDF Export

The placeholder PDF exporter uses Playwright, but Playwright is not installed by default to keep the MVP lightweight.

```bash
npm install -D playwright
```

## Notes

The backend keeps the API key server-side. The browser never receives it.
