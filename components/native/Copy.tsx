import type { ReactNode } from "react";
import { withBasePath } from "../../lib/base-path";

// The site's one copy renderer. Frozen copy from content/ may carry
// [label](/path/) markdown links; printed as a bare JSX expression those
// brackets show to the visitor, so every piece of copy prose on every native
// page renders through here — hero text, section bodies, item bodies, step
// bodies, FAQ answers and the footer note alike.
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const href = match[2];
    const external = /^https?:\/\//i.test(href);
    nodes.push(
      <a key={`${keyPrefix}-${match.index}`} href={withBasePath(href)} {...(external ? { rel: "noopener noreferrer" } : {})}>
        {match[1]}
      </a>,
    );
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

export function CopyProse({ text, className }: { text: string; className?: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (!paragraphs.length) return null;
  return (
    <>
      {paragraphs.map((paragraph, index) => (
        <p key={index} className={className}>
          {renderInline(paragraph, String(index))}
        </p>
      ))}
    </>
  );
}
