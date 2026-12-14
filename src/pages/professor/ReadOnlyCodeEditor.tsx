import { useMemo } from "react";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";

const highlighter = hljs.newInstance();
highlighter.registerLanguage("python", python);

export function ReadOnlyCodeEditor({
  value,
  language,
}: {
  value: string;
  language?: string | null;
}) {
  const languageLabel = language?.trim() || "언어 미확인";
  const isPython = /^python(?:$|[\s_.-]|\d)/i.test(languageLabel);
  const highlighted = useMemo(
    () => isPython ? highlighter.highlight(value, { language: "python" }).value : null,
    [isPython, value],
  );
  const lineCount = value.split("\n").length;

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl bg-code-bg text-code-text">
      <div className="flex items-center justify-between border-b border-white/6 px-4 py-2">
        <span className="flex gap-2.5" aria-hidden>
          <span className="size-3.5 rounded-full bg-rose-400" />
          <span className="size-3.5 rounded-full bg-amber-300" />
          <span className="size-3.5 rounded-full bg-emerald-400" />
        </span>
        <span className="rounded-md border border-white/8 bg-code-chip px-2.5 py-1.5 text-sm font-medium leading-none">
          {languageLabel}
        </span>
      </div>
      <div className="max-h-80 overflow-auto">
        <div className="flex min-w-max py-4 font-mono text-[15px] leading-6">
          <ol aria-hidden className="m-0 flex-none list-none pl-4 pr-5 text-right text-slate-400">
            {Array.from({ length: lineCount }, (_, index) => (
              <li key={index + 1}>{index + 1}</li>
            ))}
          </ol>
          <pre
            aria-label="제출 코드 (읽기 전용)"
            tabIndex={0}
            className="m-0 flex-1 whitespace-pre pr-5 [font:inherit] focus-visible:shadow-ring
              focus-visible:outline-none [&_.hljs-keyword]:text-violet-300
              [&_.hljs-built_in]:text-sky-300 [&_.hljs-title]:text-sky-300
              [&_.hljs-string]:text-emerald-300 [&_.hljs-number]:text-amber-300
              [&_.hljs-literal]:text-amber-300 [&_.hljs-comment]:text-slate-400
              [&_.hljs-meta]:text-violet-300"
          >
            {highlighted === null ? (
              <code className="[font:inherit]">{value}</code>
            ) : (
              // Highlight.js escapes the submitted source before adding syntax spans.
              <code className="[font:inherit]" dangerouslySetInnerHTML={{ __html: highlighted }} />
            )}
          </pre>
        </div>
      </div>
    </div>
  );
}
