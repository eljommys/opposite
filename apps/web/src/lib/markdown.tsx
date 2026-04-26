import { Fragment, type ReactNode } from "react";

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(s: string) {
  let html = escapeHtml(s);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  html = html.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    '<a href="$2" style="color:var(--text);text-decoration:underline;text-decoration-color:var(--border-2);">$1</a>',
  );
  return html;
}

export function renderMD(src: string): ReactNode {
  const lines = src.split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const ln = lines[i];
    if (ln.startsWith("### ")) {
      out.push(
        <h3 key={key++} dangerouslySetInnerHTML={{ __html: inline(ln.slice(4)) }} />,
      );
      i++;
      continue;
    }
    if (ln.startsWith("## ")) {
      out.push(
        <h2 key={key++} dangerouslySetInnerHTML={{ __html: inline(ln.slice(3)) }} />,
      );
      i++;
      continue;
    }
    if (ln.startsWith("# ")) {
      out.push(
        <h1 key={key++} dangerouslySetInnerHTML={{ __html: inline(ln.slice(2)) }} />,
      );
      i++;
      continue;
    }
    if (ln.trim() === "---") {
      out.push(<hr key={key++} />);
      i++;
      continue;
    }
    if (ln.trim() === "") {
      i++;
      continue;
    }
    if (ln.startsWith("> ")) {
      out.push(
        <blockquote key={key++} dangerouslySetInnerHTML={{ __html: inline(ln.slice(2)) }} />,
      );
      i++;
      continue;
    }
    if (/^[-*] /.test(ln)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) {
        items.push(lines[i].slice(2));
        i++;
      }
      out.push(
        <ul key={key++}>
          {items.map((it, k) => (
            <li key={k} dangerouslySetInnerHTML={{ __html: inline(it) }} />
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\d+\. /.test(ln)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\. /, ""));
        i++;
      }
      out.push(
        <ol key={key++} style={{ margin: "6px 0", paddingLeft: 22 }}>
          {items.map((it, k) => (
            <li key={k} dangerouslySetInnerHTML={{ __html: inline(it) }} />
          ))}
        </ol>,
      );
      continue;
    }
    out.push(
      <p key={key++} dangerouslySetInnerHTML={{ __html: inline(ln) }} />,
    );
    i++;
  }

  return <div className="md">{out.map((n, k) => <Fragment key={k}>{n}</Fragment>)}</div>;
}
