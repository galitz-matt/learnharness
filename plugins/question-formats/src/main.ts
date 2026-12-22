import type { PluginBadgeProps, PluginFrontendContext, PluginProblemRenderer, PluginQuestionEditorHandle, PluginQuestionRenderer } from "learnharness-plugin-api";
import { readAnswer, type ClozeAnswer, type ClozePayload, type ClozeResult } from "./cloze.ts";
import { mountClozeAnswered, mountClozeEditor } from "./cloze-view.ts";
import { CLOZE_TYPE_ID, ORDER_TYPE_ID } from "./contract.ts";
import { readOrder, type OrderAnswer, type OrderPayload, type OrderResult } from "./order.ts";
import { mountOrderAnswered, mountOrderEditor, type EditorProps } from "./order-view.ts";

type Outcome = { result: unknown } | { error: string } | undefined;
type Format<Q, A> = {
  id: string;
  mountEditor(container: HTMLElement, props: EditorProps<Q>): PluginQuestionEditorHandle;
  /** reveal is false in practice, where the learner may try again. */
  mountAnswered(container: HTMLElement, payload: Q, answer: A, outcome: Outcome, reveal: boolean, signal: AbortSignal): () => void;
  badge(outcome: Outcome): PluginBadgeProps;
};

function readResult<R>(outcome: Outcome, list: "gaps" | "steps"): R | null {
  const result = outcome && "result" in outcome ? outcome.result as Record<string, unknown> | null : null;
  return result && Array.isArray(result[list]) ? result as R : null;
}
/** Amber, not red: unmatched text can still be right, and the agent decides. */
const partial = (text: string, complete: boolean): PluginBadgeProps => ({ text, color: complete ? "var(--lh-success)" : "var(--lh-warning)" });

const cloze: Format<ClozePayload, ClozeAnswer> = {
  id: CLOZE_TYPE_ID,
  mountEditor: mountClozeEditor,
  mountAnswered: (container, payload, answer, outcome, reveal, signal) => mountClozeAnswered(container, payload, readAnswer(answer), readResult<ClozeResult>(outcome, "gaps"), reveal, signal),
  badge(outcome) {
    const result = readResult<ClozeResult>(outcome, "gaps");
    return result ? partial(`${result.correct} of ${result.total} matched`, result.correct === result.total) : { text: "Could not check answer" };
  },
};
const order: Format<OrderPayload, OrderAnswer> = {
  id: ORDER_TYPE_ID,
  mountEditor: mountOrderEditor,
  mountAnswered: (container, payload, answer, outcome, reveal, signal) => mountOrderAnswered(container, payload, readOrder(answer), readResult<OrderResult>(outcome, "steps"), reveal, signal),
  badge(outcome) {
    const result = readResult<OrderResult>(outcome, "steps");
    return result ? partial(result.correct ? "Correct order" : `${result.inOrder} of ${result.total} in order`, result.correct) : { text: "Could not check answer" };
  },
};

function mountMarkdown(container: HTMLElement, ctx: PluginFrontendContext, text: string, signal: AbortSignal): () => void {
  const root = container.ownerDocument.createElement("div");
  root.className = "lh-formats-markdown";
  container.append(root);
  const handle = ctx.ui.mountMarkdown(root, { text }, { signal });
  return () => { handle.dispose(); root.remove(); };
}

function registerFormat<Q extends { explanation?: string }, A>(ctx: PluginFrontendContext, format: Format<Q, A>): (() => void)[] {
  const question: PluginQuestionRenderer<Q, A> = {
    id: format.id,
    supportedContractVersions: [1],
    mountAnswerEditor: (container, props) => format.mountEditor(container, {
      payload: props.input.payload, seed: props.questionId, signal: props.signal, active: props.active, answer: props.answer, onChange: props.onChange,
    }),
    formatGradingBadge: format.badge,
    mountAnswered(container, props) {
      if (props.signal.aborted) return;
      const { payload } = props.input;
      const cleanups = [
        mountMarkdown(container, ctx, props.input.question, props.signal),
        format.mountAnswered(container, payload, props.answer, props.grading, true, props.signal),
      ];
      if (payload.explanation) cleanups.push(mountMarkdown(props.footerContainer ?? container, ctx, payload.explanation, props.signal));
      return () => { for (const cleanup of cleanups.reverse()) cleanup(); };
    },
  };
  const problem: PluginProblemRenderer<Q, A> = {
    id: format.id,
    supportedContractVersions: [1],
    mountSubmissionEditor(container, props) {
      const handle = format.mountEditor(container, {
        payload: props.input.payload, seed: props.problemId, signal: props.signal, active: props.active, answer: props.submission, onChange: props.onChange,
      });
      return { ...handle, update: next => handle.update({ answer: next.submission, active: next.active }) };
    },
    formatProcessingBadge: format.badge,
    mountSubmitted(container, props) {
      if (props.signal.aborted) return;
      return format.mountAnswered(container, props.input.payload, props.submission, props.processing, false, props.signal);
    },
  };
  // Registration takes the JSON-wide types; the host schema-checks every payload and answer first.
  return [
    ctx.registerQuestionRenderer(question as unknown as PluginQuestionRenderer),
    ctx.registerProblemRenderer(problem as unknown as PluginProblemRenderer),
  ];
}

export function activate(ctx: PluginFrontendContext): () => void {
  const unregister = [...registerFormat(ctx, cloze), ...registerFormat(ctx, order)];
  return () => { for (const dispose of unregister.reverse()) dispose(); };
}
