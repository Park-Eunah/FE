import { useMemo, useRef, type ReactNode } from "react";
import hljs from "highlight.js/lib/core";
import python from "highlight.js/lib/languages/python";

const highlighter = hljs.newInstance();
highlighter.registerLanguage("python", python);

/* ============ CodeEditor ============ */
export type CodeEditorProps = {
  value: string;
  /** FLAG가 걸린 줄(1부터) — 제출 직후 강조 */
  flagLines?: number[];
  filename?: string;
  language?: string;
  minLines?: number;
  highlightLanguage?: "python";
  /** 편집기 맨 아래 상태 줄 (예: "저장됨", "Spaces: 4 · UTF-8") */
  footer?: ReactNode;
} & (
  | { readOnly?: boolean; onChange: (value: string) => void }
  | { readOnly: true; onChange?: never }
);
const LH = 31; // 줄 높이 (px) — 줄 수에 따라 계산하는 값이라 style 로 전달
const PAD = 20; // 위아래 안쪽 여백 (px) — 위 py-5 와 같은 값
export function CodeEditor({
  value,
  onChange,
  flagLines = [],
  filename = "main.py",
  language = "Python 3.12",
  readOnly,
  minLines = 16,
  highlightLanguage,
  footer,
}: CodeEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const highlighted = useMemo(
    () => readOnly && highlightLanguage
      ? highlighter.highlight(value, { language: highlightLanguage }).value
      : undefined,
    [highlightLanguage, readOnly, value],
  );
  const lines = Math.max(value.split("\n").length, minLines);
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl bg-code-bg text-editor-tab">
      <div className="flex items-center justify-between border-b border-white/6 px-7 py-5">
        <span className="flex gap-2.5" aria-hidden>
          <span className="size-3.5 rounded-full bg-editor-red" />
          <span className="size-3.5 rounded-full bg-editor-amber" />
          <span className="size-3.5 rounded-full bg-editor-green" />
        </span>
        <span className="flex gap-2.5">
          <span className="rounded-md border border-white/8 bg-code-chip px-3.5 py-[9px] text-sm leading-none font-medium text-editor-tab">
            {language}
          </span>
          {filename && (
            <span className="rounded-md border border-white/8 bg-code-chip px-3.5 py-[9px] text-sm leading-none font-medium text-editor-tab">
              {filename}
            </span>
          )}
        </span>
      </div>
      <div
        className="relative box-content flex py-5 font-mono text-[19px] leading-[31px] font-normal"
        style={{ height: lines * LH }}
      >
        {flagLines.map((n) => (
          <div
            key={n}
            aria-hidden
            className="absolute inset-x-0 bg-editor-line/18"
            style={{ top: PAD + (n - 1) * LH, height: LH }}
          />
        ))}
        <div aria-hidden className="relative pr-[22px] pl-7 text-right text-code-no">
          {Array.from({ length: lines }, (_, i) => (
            <div key={i} style={{ height: LH }}>
              {i + 1}
            </div>
          ))}
        </div>
        {highlighted !== undefined ? (
          <pre
            aria-label="제출 코드 (읽기 전용)"
            tabIndex={0}
            className={[
              "relative m-0 min-w-0 flex-1 overflow-x-auto overflow-y-hidden pr-7",
              "whitespace-pre [font:inherit] focus-visible:shadow-ring focus-visible:outline-none",
              "[&_.hljs-keyword]:text-violet-300 [&_.hljs-built_in]:text-sky-300",
              "[&_.hljs-title]:text-sky-300 [&_.hljs-string]:text-emerald-300",
              "[&_.hljs-number]:text-amber-300 [&_.hljs-literal]:text-amber-300",
              "[&_.hljs-comment]:text-slate-400 [&_.hljs-meta]:text-violet-300",
            ].join(" ")}
          >
            {/* Highlight.js escapes the source before adding syntax spans. */}
            <code className="[font:inherit]" dangerouslySetInnerHTML={{ __html: highlighted }} />
          </pre>
        ) : (
          <textarea
            ref={ref}
            value={value}
            readOnly={readOnly}
            spellCheck={false}
            aria-label={readOnly ? "제출 코드 (읽기 전용)" : "Python 코드 입력"}
            onChange={readOnly || !onChange ? undefined : (event) => onChange(event.target.value)}
            onKeyDown={(e) => {
              if (readOnly || !onChange || e.key !== "Tab") return;
              e.preventDefault();
              const t = e.currentTarget,
                s = t.selectionStart;
              onChange(value.slice(0, s) + "    " + value.slice(t.selectionEnd));
              requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
            }}
            className={[
              "relative m-0 flex-1 resize-none border-0 bg-transparent py-0 pr-7 pl-0",
              "text-inherit outline-none whitespace-pre [font:inherit]",
              readOnly ? "min-w-0 overflow-x-auto overflow-y-hidden" : "overflow-hidden",
            ].join(" ")}
            style={{ lineHeight: `${LH}px` }}
          />
        )}
      </div>
      {footer && (
        <div className="flex items-center justify-between border-t border-white/6 px-7 py-4 text-xs leading-4 text-code-no">
          {footer}
        </div>
      )}
    </div>
  );
}
