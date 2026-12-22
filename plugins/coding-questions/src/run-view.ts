import type { CodingTestResult } from "./test-result.ts";

export type RunCode = (code: string) => Promise<CodingTestResult>;

/** Run and its latest output, below an open editor. Nothing here is saved or submitted. */
export function mountRun(frame: HTMLElement, readCode: () => string, runCode: RunCode) {
  const document = frame.ownerDocument;
  const bar = document.createElement("div");
  bar.className = "lh-coding-run";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Run";
  button.title = "Run your code without submitting (Alt+Enter)";
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  bar.append(button, status);
  const output = document.createElement("pre");
  output.className = "lh-coding-run__output";
  output.hidden = true;
  output.tabIndex = 0;
  output.setAttribute("aria-label", "Run output");
  frame.append(bar, output);

  let active = true, busy = false, disposed = false, ran = "";
  const refresh = () => { button.disabled = busy || !active || !/\S/.test(readCode()); };
  const show = (text: string, summary: string) => {
    output.textContent = text;
    output.hidden = text === "";
    status.textContent = summary;
    delete output.dataset.stale;
  };
  const run = async () => {
    refresh();
    if (button.disabled || disposed) return;
    busy = true;
    ran = readCode();
    refresh();
    status.textContent = "Running…";
    try {
      const result = await runCode(ran);
      if (disposed) return;
      const text = [result.stdout, result.stderr].filter(Boolean).join(result.stdout.endsWith("\n") ? "" : "\n");
      const cut = result.stdoutTruncated || result.stderrTruncated ? " · output cut at 64 KiB" : "";
      show(text, (result.message ?? (result.exitCode === 0 ? (text ? "Finished" : "Finished with no output") : `Exited with code ${result.exitCode}`)) + cut);
    } catch (error) {
      if (!disposed) show("", error instanceof Error ? error.message : String(error));
    } finally {
      busy = false;
      if (!disposed) { refresh(); edited(); }
    }
  };
  /** Output from earlier code stays readable, but must not pass for current. */
  const edited = () => {
    refresh();
    if (!busy && !output.hidden && readCode() !== ran && output.dataset.stale === undefined) {
      output.dataset.stale = "";
      status.textContent = "Code changed since this run";
    }
  };
  const click = () => { void run(); };
  button.addEventListener("click", click);
  refresh();
  return {
    run: click,
    edited,
    setActive(next: boolean) { active = next; refresh(); },
    dispose() { disposed = true; button.removeEventListener("click", click); bar.remove(); output.remove(); },
  };
}
