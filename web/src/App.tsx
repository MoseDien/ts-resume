import { useEffect, useMemo, useState } from "react";
import { marked } from "marked";
import "./styles.css";

type Status = {
  inputFiles: string[];
  originalResumes: string[];
  versions: string[];
  needsInputSync: boolean;
  memory: {
    profile: Record<string, unknown>;
    facts: { facts: Array<{ content: string; kind: string }> };
  };
};

type Version = {
  path: string;
  markdown: string;
};

export default function App() {
  const [status, setStatus] = useState<Status | null>(null);
  const [original, setOriginal] = useState("");
  const [versions, setVersions] = useState<Version[]>([]);
  const [selectedMarkdown, setSelectedMarkdown] = useState("");
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [language, setLanguage] = useState("Chinese");
  const [review, setReview] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    const [statusRes, originalRes, versionsRes] = await Promise.all([
      fetch("/api/status"),
      fetch("/api/resume/original"),
      fetch("/api/resume/versions")
    ]);
    const nextStatus = await statusRes.json();
    const nextOriginal = await originalRes.json();
    const nextVersions = await versionsRes.json();
    setStatus(nextStatus);
    setOriginal(nextOriginal.markdown || "");
    setVersions(nextVersions.versions || []);
    if (!selectedMarkdown && nextOriginal.markdown) setSelectedMarkdown(nextOriginal.markdown);
  }

  useEffect(() => {
    refresh().catch((error) => setMessage(String(error)));
  }, []);

  const html = useMemo(() => ({ __html: marked.parse(selectedMarkdown || original || "") as string }), [selectedMarkdown, original]);

  async function syncInput() {
    setBusy(true);
    setMessage("Syncing input...");
    try {
      const response = await fetch("/api/input/sync", { method: "POST" });
      const data = await response.json();
      setMessage(data.synced ? "Input synced into data/." : "Input unchanged. Using data/.");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function addFact() {
    if (!note.trim()) return;
    setNotes((current) => [...current, note.trim()]);
    await fetch("/api/facts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: note.trim() })
    });
    setNote("");
    await refresh();
  }

  async function generate() {
    setBusy(true);
    setMessage("Generating resume...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, notes })
      });
      const data = await response.json();
      if (!data.ok) throw new Error(data.error || "Generate failed");
      setSelectedMarkdown(data.markdown);
      setMessage(`Generated ${data.path}`);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runReview() {
    setBusy(true);
    setMessage("Reviewing...");
    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown: selectedMarkdown || original })
      });
      setReview(await response.json());
      setMessage("Review complete.");
    } finally {
      setBusy(false);
    }
  }

  function exportPdf() {
    const markdown = selectedMarkdown || original;
    if (!markdown.trim()) {
      setMessage("No resume content to export.");
      return;
    }

    const printWindow = window.open("", "_blank", "noopener,noreferrer");
    if (!printWindow) {
      setMessage("Popup blocked. Allow popups and try Export PDF again.");
      return;
    }

    const content = marked.parse(markdown) as string;
    printWindow.document.write(`<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>Resume PDF</title>
    <style>
      body {
        margin: 0;
        color: #111827;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        line-height: 1.5;
      }
      article {
        max-width: 820px;
        margin: 0 auto;
        padding: 32px 40px;
      }
      h1 { font-size: 28px; margin: 0 0 14px; }
      h2 { font-size: 18px; margin: 22px 0 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; }
      h3 { font-size: 15px; margin: 16px 0 6px; }
      p, li { font-size: 12px; }
      ul { padding-left: 20px; }
      @page { size: A4; margin: 14mm; }
      @media print {
        article { padding: 0; max-width: none; }
      }
    </style>
  </head>
  <body>
    <article>${content}</article>
    <script>
      window.addEventListener("load", () => {
        window.focus();
        window.print();
      });
    </script>
  </body>
</html>`);
    printWindow.document.close();
  }

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <h1>ts-resume</h1>
          <p>Local resume workbench</p>
        </div>
        <div className="actions">
          <select value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option>Chinese</option>
            <option>English</option>
            <option>same as source resume</option>
          </select>
          <button onClick={syncInput} disabled={busy}>Sync Input</button>
          <button onClick={generate} disabled={busy}>Generate</button>
          <button onClick={runReview} disabled={busy}>Review</button>
          <button onClick={exportPdf} disabled={busy}>Export PDF</button>
        </div>
      </header>

      {message && <div className="message">{message}</div>}

      <section className="grid">
        <aside className="panel sidebar">
          <h2>Review</h2>
          <ReviewPanel review={review} />

          <h2>Workspace</h2>
          <p><strong>Input:</strong> {status?.inputFiles.join(", ") || "empty"}</p>
          <p><strong>Original:</strong> {status?.originalResumes.join(", ") || "missing"}</p>
          <p><strong>Needs sync:</strong> {String(status?.needsInputSync ?? false)}</p>

          <h2>Facts</h2>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add a fact, metric, target role, or project detail"
          />
          <button onClick={addFact}>Add Fact</button>
          <ul className="facts">
            {status?.memory.facts.facts.slice(-12).map((fact, index) => (
              <li key={`${fact.content}-${index}`}>{fact.content}</li>
            ))}
          </ul>
        </aside>

        <section className="panel editor">
          <h2>Versions</h2>
          <button onClick={() => setSelectedMarkdown(original)}>Original</button>
          {versions.map((version) => (
            <button key={version.path} onClick={() => setSelectedMarkdown(version.markdown)}>
              {version.path}
            </button>
          ))}
          <textarea value={selectedMarkdown || original} onChange={(event) => setSelectedMarkdown(event.target.value)} />
        </section>

        <section className="panel preview">
          <h2>Preview</h2>
          <article dangerouslySetInnerHTML={html} />
        </section>
      </section>
    </main>
  );
}

function ReviewPanel({ review }: { review: unknown }) {
  if (!review) {
    return <p className="empty">No review yet.</p>;
  }

  if (typeof review !== "object" || review === null) {
    return <pre className="reviewBox">{JSON.stringify(review, null, 2)}</pre>;
  }

  const data = review as Record<string, unknown>;
  return (
    <div className="reviewBox">
      {typeof data.score === "number" ? <div className="score">{data.score}/10</div> : null}
      <ReviewList title="Highlights" value={data.highlights} />
      <ReviewList title="Risks" value={data.risks} />
      <ReviewList title="Consistency" value={data.consistency_checks} />
    </div>
  );
}

function ReviewList({ title, value }: { title: string; value: unknown }) {
  if (!Array.isArray(value) || value.length === 0) return null;
  return (
    <section className="reviewGroup">
      <h3>{title}</h3>
      <ul>
        {value.map((item, index) => (
          <li key={`${title}-${index}`}>{String(item)}</li>
        ))}
      </ul>
    </section>
  );
}
