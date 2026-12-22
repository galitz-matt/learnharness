import type { PluginQuestionAnswerState, PluginQuestionEditorHandle } from "learnharness-plugin-api";
import { readOrder, shuffledSteps, type OrderAnswer, type OrderPayload, type OrderResult } from "./order.ts";

/** Indentation becomes padding, so a long code line wraps under its own start instead of below it. */
function setStepText(element: HTMLElement, value: string): void {
  const indent = /^[ \t]*/.exec(value)?.[0] ?? "";
  element.textContent = value.slice(indent.length);
  if (indent) element.style.paddingLeft = `${indent.replaceAll("\t", "    ").length}ch`;
}

export type EditorProps<Q> = {
  readonly payload: Q;
  readonly seed: string;
  readonly signal: AbortSignal;
  readonly active: boolean;
  readonly answer: PluginQuestionAnswerState;
  onChange(state: PluginQuestionAnswerState): void;
};

function createFrame(container: HTMLElement, payload: OrderPayload) {
  const document = container.ownerDocument;
  const frame = document.createElement("div");
  frame.className = "lh-order";
  frame.dataset.format = payload.format;
  if (payload.format === "code" && payload.language) {
    const header = document.createElement("div");
    header.className = "lh-cloze__header";
    header.textContent = payload.language;
    frame.append(header);
  }
  const list = document.createElement("ol");
  list.className = "lh-order__list";
  frame.append(list);
  container.append(frame);
  return { frame, list };
}

export function mountOrderEditor(container: HTMLElement, props: EditorProps<OrderPayload>): PluginQuestionEditorHandle {
  const document = container.ownerDocument;
  const texts = new Map(props.payload.steps.map(step => [step.id, step.text]));
  const start = shuffledSteps(props.payload, props.seed);
  const valueOf = (answer: PluginQuestionAnswerState) => {
    const value = answer.status === "empty" ? [] : readOrder(answer.value);
    return value.length === start.length ? value : start;
  };
  let order: OrderAnswer = [...valueOf(props.answer)];
  let active = props.active, disposed = false;
  let current = order[0]!;
  let grabbed = false;
  let drag: string | undefined;

  const { frame, list } = createFrame(container, props.payload);
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Steps to put in order");
  const hint = document.createElement("div");
  hint.className = "lh-order__hint";
  hint.textContent = "Drag, or press Space to pick up a step and ↑ ↓ to move it";
  const live = document.createElement("div");
  live.className = "lh-order__live";
  live.setAttribute("aria-live", "polite");
  frame.append(hint, live);

  const rows = new Map<string, HTMLLIElement>();
  for (const id of order) {
    const row = document.createElement("li");
    row.className = "lh-order__step";
    row.setAttribute("role", "option");
    const grip = document.createElement("span");
    grip.className = "lh-order__grip";
    grip.setAttribute("aria-hidden", "true");
    grip.textContent = "⠿";
    const text = document.createElement("span");
    text.className = "lh-order__text";
    setStepText(text, texts.get(id) ?? "");
    row.append(grip, text);
    row.addEventListener("focus", () => { current = id; paint(); });
    row.addEventListener("pointerdown", event => {
      if (!active || event.button !== 0) return;
      event.preventDefault();
      grabbed = false;
      drag = current = id;
      row.focus();
      paint();
    });
    rows.set(id, row);
  }

  function paint() {
    order.forEach((id, index) => {
      const row = rows.get(id)!;
      // Only touch rows that moved: reinserting a focused row would blur it.
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
      row.tabIndex = active && id === current ? 0 : -1;
      row.setAttribute("aria-selected", String(id === current));
      row.toggleAttribute("data-grabbed", id === drag || (grabbed && id === current));
    });
    frame.toggleAttribute("data-inactive", !active);
  }
  function move(id: string, to: number) {
    const from = order.indexOf(id);
    if (to < 0 || to >= order.length || to === from) return;
    order = order.filter(other => other !== id);
    order.splice(to, 0, id);
    paint();
    rows.get(id)!.focus();
    live.textContent = `Moved to position ${to + 1} of ${order.length}`;
    // The starting order is never correct, so there is nothing to submit until a step moves.
    props.onChange({ status: "ready", value: [...order] });
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!drag || !active) return;
    const others = order.filter(id => id !== drag);
    const before = others.findIndex(id => {
      const box = rows.get(id)!.getBoundingClientRect();
      return event.clientY < box.top + box.height / 2;
    });
    move(drag, before === -1 ? others.length : before);
  };
  const endDrag = () => { if (drag) { drag = undefined; paint(); } };
  list.addEventListener("keydown", event => {
    if (!active || event.isComposing || event.metaKey || event.ctrlKey) return;
    const index = order.indexOf(current);
    if (event.key === " ") {
      grabbed = !grabbed;
      live.textContent = grabbed ? "Picked up" : `Dropped at position ${index + 1} of ${order.length}`;
      paint();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const to = index + (event.key === "ArrowUp" ? -1 : 1);
      if (grabbed || event.altKey) move(current, to);
      else if (order[to]) rows.get(order[to]!)!.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  });
  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    props.signal.removeEventListener("abort", dispose);
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", endDrag);
    document.removeEventListener("pointercancel", endDrag);
    frame.remove();
  };
  paint();
  if (props.signal.aborted) dispose();
  else props.signal.addEventListener("abort", dispose, { once: true });
  return {
    update(next) {
      if (disposed) return;
      active = next.active;
      if (!active) { grabbed = false; drag = undefined; }
      order = [...valueOf(next.answer)];
      paint();
    },
    focus() { if (!disposed && active) rows.get(current)?.focus(); },
    handleKeyDown(key) {
      if (disposed || !active || key !== "Escape" || !grabbed) return "pass";
      grabbed = false;
      paint();
      return "handled";
    },
    dispose,
  };
}

export function mountOrderAnswered(container: HTMLElement, payload: OrderPayload, answer: OrderAnswer, result: OrderResult | null, reveal: boolean, signal: AbortSignal): () => void {
  const document = container.ownerDocument;
  const { frame, list } = createFrame(container, payload);
  for (const id of answer) {
    const row = document.createElement("li");
    row.className = "lh-order__step";
    const status = result?.steps.find(step => step.id === id)?.status;
    if (status) {
      row.dataset.status = status;
      const mark = document.createElement("span");
      mark.className = "lh-order__grip";
      mark.setAttribute("role", "img");
      mark.setAttribute("aria-label", status === "in-order" ? "in order" : "misplaced");
      mark.textContent = status === "in-order" ? "✓" : "↕";
      row.append(mark);
    }
    const text = document.createElement("span");
    text.className = "lh-order__text";
    setStepText(text, payload.steps.find(step => step.id === id)?.text ?? id);
    row.append(text);
    if (reveal && status === "misplaced") {
      const expected = document.createElement("span");
      expected.className = "lh-order__expected";
      expected.textContent = `belongs at ${payload.steps.findIndex(step => step.id === id) + 1}`;
      row.append(expected);
    }
    list.append(row);
  }
  const dispose = () => { signal.removeEventListener("abort", dispose); frame.remove(); };
  if (signal.aborted) dispose();
  else signal.addEventListener("abort", dispose, { once: true });
  return dispose;
}
