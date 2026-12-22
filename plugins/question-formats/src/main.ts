import type { PluginFrontendContext, PluginQuestionRenderer } from "learnharness-plugin-api";
import { readAnswer, type ClozeAnswer, type ClozePayload, type ClozeResult } from "./cloze.ts";
import { mountClozeAnswered, mountClozeEditor } from "./cloze-view.ts";
import { CLOZE_TYPE_ID } from "./contract.ts";

function readResult(outcome: { result: unknown } | { error: string } | undefined): ClozeResult | null {
  if (!outcome || !("result" in outcome)) return null;
  const result = outcome.result as Partial<ClozeResult> | null;
  return result && Array.isArray(result.gaps) && typeof result.correct === "number" && typeof result.total === "number" ? result as ClozeResult : null;
}

function mountMarkdown(container: HTMLElement, ctx: PluginFrontendContext, text: string, signal: AbortSignal): () => void {
  const root = container.ownerDocument.createElement("div");
  root.className = "lh-cloze-markdown";
  container.append(root);
  const handle = ctx.ui.mountMarkdown(root, { text }, { signal });
  return () => { handle.dispose(); root.remove(); };
}

export function activate(ctx: PluginFrontendContext): () => void {
  return ctx.registerQuestionRenderer({
    id: CLOZE_TYPE_ID,
    supportedContractVersions: [1],
    mountAnswerEditor: mountClozeEditor,
    formatGradingBadge(outcome) {
      const result = readResult(outcome);
      if (!result) return { text: "Could not check answers" };
      // Unmatched is not proof of a wrong answer, so never colour it as an error.
      return { text: `${result.correct} of ${result.total} matched`, color: result.correct === result.total ? "var(--lh-success)" : "var(--lh-warning)" };
    },
    mountAnswered(container, props) {
      if (props.signal.aborted) return;
      const cleanups = [
        mountMarkdown(container, ctx, props.input.question, props.signal),
        mountClozeAnswered(container, props.input.payload, readAnswer(props.answer), readResult(props.grading), props.signal),
      ];
      if (props.input.payload.explanation) cleanups.push(mountMarkdown(props.footerContainer ?? container, ctx, props.input.payload.explanation, props.signal));
      return () => { for (const cleanup of cleanups.reverse()) cleanup(); };
    },
  } satisfies PluginQuestionRenderer<ClozePayload, ClozeAnswer>);
}
