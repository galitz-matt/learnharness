import type { PluginQuestionEditorHandle } from "learnharness-plugin-api";
import { parseTemplate, readAnswer, type ClozeAnswer, type ClozePayload, type ClozeResult, type GapStatus } from "./cloze.ts";
import type { EditorProps } from "./order-view.ts";

const STATUS_LABEL: Record<GapStatus, string> = { correct: "correct", unmatched: "not matched", blank: "left blank" };

function createFrame(container: HTMLElement, payload: ClozePayload, gap: (id: string, index: number) => HTMLElement): HTMLElement {
  const document = container.ownerDocument;
  const frame = document.createElement("div");
  frame.className = "lh-cloze";
  frame.dataset.format = payload.format;
  if (payload.format === "code" && payload.language) {
    const header = document.createElement("div");
    header.className = "lh-cloze__header";
    header.textContent = payload.language;
    frame.append(header);
  }
  const body = document.createElement("div");
  body.className = "lh-cloze__body";
  let index = 0;
  for (const segment of parseTemplate(payload.template)) {
    body.append(segment.kind === "text" ? document.createTextNode(segment.text) : gap(segment.id, index++));
  }
  frame.append(body);
  container.append(frame);
  return frame;
}

export function mountClozeEditor(container: HTMLElement, props: EditorProps<ClozePayload>): PluginQuestionEditorHandle {
  const inputs = new Map<string, HTMLInputElement>();
  let active = props.active;
  let disposed = false;
  let answer: ClozeAnswer = props.answer.status === "empty" ? {} : readAnswer(props.answer.value);
  const resize = (input: HTMLInputElement) => { input.style.width = `${Math.min(Math.max(input.value.length + 2, 8), 40)}ch`; };
  const publish = () => {
    if (disposed || props.signal.aborted) return;
    const value = Object.fromEntries([...inputs].map(([id, input]) => [id, input.value]));
    answer = value;
    // A learner may leave a gap they do not know, but not submit nothing.
    props.onChange({ status: Object.values(value).some(text => /\S/.test(text)) ? "ready" : "unready", value });
  };
  const total = props.payload.gaps.length;
  const frame = createFrame(container, props.payload, (id, index) => {
    const input = container.ownerDocument.createElement("input");
    input.type = "text";
    input.className = "lh-cloze__input";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("aria-label", `Blank ${index + 1} of ${total}`);
    input.value = answer[id] ?? "";
    input.readOnly = !active;
    resize(input);
    input.addEventListener("input", () => { resize(input); publish(); });
    inputs.set(id, input);
    return input;
  });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    props.signal.removeEventListener("abort", dispose);
    frame.remove();
  };
  if (props.signal.aborted) dispose();
  else props.signal.addEventListener("abort", dispose, { once: true });
  const ordered = () => [...inputs.values()];
  return {
    update(next) {
      if (disposed) return;
      active = next.active;
      const value = next.answer.status === "empty" ? {} : readAnswer(next.answer.value);
      for (const [id, input] of inputs) {
        input.readOnly = !active;
        // Rewriting an identical value would reset the caret.
        if (input.value !== (value[id] ?? "")) { input.value = value[id] ?? ""; resize(input); }
      }
    },
    focus() {
      if (disposed || !active) return;
      (ordered().find(input => input.value === "") ?? ordered()[0])?.focus();
    },
    handleKeyDown(key) {
      if (disposed || !active || key !== "Tab") return "pass";
      const list = ordered();
      const next = list[list.indexOf(container.ownerDocument.activeElement as HTMLInputElement) + 1];
      if (!next || next === list[0]) return "pass";
      next.focus();
      return "handled";
    },
    dispose,
  };
}

export function mountClozeAnswered(container: HTMLElement, payload: ClozePayload, answer: ClozeAnswer, result: ClozeResult | null, reveal: boolean, signal: AbortSignal): () => void {
  const document = container.ownerDocument;
  const frame = createFrame(container, payload, id => {
    const gap = document.createElement("span");
    gap.className = "lh-cloze__answer";
    const status = result?.gaps.find(entry => entry.id === id)?.status;
    const given = document.createElement("span");
    given.textContent = answer[id]?.trim() || "blank";
    gap.append(given);
    if (status) {
      gap.dataset.status = status;
      const mark = document.createElement("span");
      mark.setAttribute("aria-label", STATUS_LABEL[status]);
      mark.setAttribute("role", "img");
      mark.textContent = status === "correct" ? "✓" : status === "unmatched" ? "?" : "–";
      gap.append(mark);
      const accepted = payload.gaps.find(entry => entry.id === id)?.accepted[0];
      if (reveal && status !== "correct" && accepted) {
        const expected = document.createElement("span");
        expected.className = "lh-cloze__expected";
        expected.textContent = accepted;
        expected.setAttribute("aria-label", `Expected: ${accepted}`);
        gap.append(expected);
      }
    }
    return gap;
  });
  const dispose = () => { signal.removeEventListener("abort", dispose); frame.remove(); };
  if (signal.aborted) dispose();
  else signal.addEventListener("abort", dispose, { once: true });
  return dispose;
}
