import type { PluginBadgeProps, PluginFrontendContext } from "learnharness-plugin-api";
import { mountDisclosure } from "./disclosure.ts";
import type { CodingTestCase, CodingTestResult } from "./test-result.ts";

export function testResultBadge({ status, cases }: CodingTestResult): PluginBadgeProps {
  if (cases && status !== "error") {
    const passed = cases.filter(entry => entry.passed).length;
    // The exit status stays authoritative: a full list with a failing exit is not a pass.
    if (passed < cases.length || status === "passed") {
      return { text: `${passed} of ${cases.length} tests passed`, color: status === "passed" && passed === cases.length ? "var(--lh-success)" : "var(--lh-error)" };
    }
  }
  if (status === "passed") return { text: "Tests passed", color: "var(--lh-success)" };
  if (status === "failed") return { text: "Tests failed", color: "var(--lh-error)" };
  return { text: "Could not run tests" };
}

function createCaseList(document: Document, cases: CodingTestCase[]): HTMLElement {
  const list = document.createElement("ul");
  list.className = "lh-coding-cases";
  for (const entry of cases) {
    const row = document.createElement("li");
    row.dataset.passed = String(entry.passed);
    const mark = document.createElement("span");
    mark.className = "lh-coding-cases__mark";
    mark.setAttribute("role", "img");
    mark.setAttribute("aria-label", entry.passed ? "Passed" : "Failed");
    mark.textContent = entry.passed ? "✓" : "✗";
    const name = document.createElement("span");
    name.className = "lh-coding-cases__name";
    name.textContent = entry.name;
    row.append(mark, name);
    if (!entry.passed) {
      for (const [label, value] of [["expected", entry.expected], ["got", entry.actual]] as const) {
        if (value === undefined) continue;
        const detail = document.createElement("span");
        detail.className = "lh-coding-cases__detail";
        const code = document.createElement("code");
        code.textContent = value;
        detail.append(`${label} `, code);
        row.append(detail);
      }
    }
    list.append(row);
  }
  return list;
}

/** Output stays in the provided footer/body. Only legacy hosts need us to mount the badge. */
export function mountTestResult(container: HTMLElement, ui: Pick<PluginFrontendContext["ui"], "mountBadge">, result: CodingTestResult, signal: AbortSignal, legacyBadge?: { headerContainer?: HTMLElement }): () => void {
  if (signal.aborted) return () => {};
  const document = container.ownerDocument;
  const root = document.createElement("div");
  root.className = "lh-coding-test-result";
  root.dataset.testStatus = result.status;
  const badgeRoot = legacyBadge ? document.createElement("span") : undefined;
  if (badgeRoot) {
    badgeRoot.className = "lh-coding-test-result__badge";
    badgeRoot.dataset.testStatus = result.status;
    (legacyBadge?.headerContainer ?? root).append(badgeRoot);
  }
  container.append(root);
  let badge: ReturnType<PluginFrontendContext["ui"]["mountBadge"]> | undefined;
  let outputCleanup: (() => void) | undefined;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    signal.removeEventListener("abort", dispose);
    try { outputCleanup?.(); }
    finally {
      try { badge?.dispose(); }
      finally { badgeRoot?.remove(); root.remove(); }
    }
  };
  signal.addEventListener("abort", dispose, { once: true });
  try {
    if (badgeRoot) {
      badge = ui.mountBadge(badgeRoot, testResultBadge(result), { signal });
      if (disposed) { badge.dispose(); return dispose; }
    }
    if (result.cases) root.append(createCaseList(document, result.cases));
    if (result.stdout !== "" || result.stderr !== "" || result.message || result.stdoutTruncated || result.stderrTruncated) {
      outputCleanup = mountDisclosure(root, "test-output", "Test output", signal, body => {
        if (result.message) {
          const message = document.createElement("p");
          message.textContent = result.message;
          body.append(message);
        }
        for (const [label, text, truncated] of [["Stdout", result.stdout, result.stdoutTruncated], ["Stderr", result.stderr, result.stderrTruncated]] as const) {
          if (text !== "") {
            const block = document.createElement("div");
            block.className = "lh-coding-question";
            const heading = document.createElement("div");
            heading.className = "lh-coding-question__header";
            heading.textContent = label;
            const output = document.createElement("pre");
            output.textContent = text;
            block.append(heading, output);
            body.append(block);
          }
          if (truncated) {
            const notice = document.createElement("p");
            notice.textContent = `${label} truncated at 64 KiB.`;
            body.append(notice);
          }
        }
      });
      if (disposed) outputCleanup();
    }
  } catch (error) { dispose(); throw error; }
  return dispose;
}
