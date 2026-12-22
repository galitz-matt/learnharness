import type { PluginBackendContext } from "learnharness-plugin-api";
import { definition, instructions, practiceInstructions, probeInstructions, problemDefinition, readRun, readTests } from "./contract.ts";
import { runTests } from "./runner.ts";

/** The posed payload, from the saved session. The browser names a question; it never supplies a program to execute. */
function posedPayload(ctx: PluginBackendContext, chatId: string, id: string): unknown {
  for (const message of ctx.learning.getSession(chatId)?.messages ?? []) {
    const saved = message as { lhQuestions?: Record<string, unknown>; details?: { pluginProblem?: unknown } };
    for (const entry of [...Object.values(saved.lhQuestions ?? {}), saved.details?.pluginProblem]) {
      const posed = entry as { questionId?: string; problemId?: string; pluginId?: string; input?: { payload?: unknown } } | undefined;
      if (posed?.pluginId === ctx.manifest.id && (posed.questionId ?? posed.problemId) === id) return posed.input?.payload;
    }
  }
  return undefined;
}

export function activate(ctx: PluginBackendContext): () => void {
  const unregisterQuestion = ctx.registerQuestionType({
    ...definition,
    gradeAnswer(context) {
      if (typeof context.answer !== "string") throw new Error("Coding answers must be strings.");
      return runTests({
        dataDirectory: ctx.dataDirectory,
        questionId: context.questionId,
        answer: context.answer,
        tests: readTests(context.input.payload),
        signal: context.signal,
      });
    },
  });
  const unregisterProblem = ctx.registerProblemType({
    ...problemDefinition,
    processSubmission(context) {
      if (typeof context.submission !== "string") throw new Error("Coding submissions must be strings.");
      return runTests({
        dataDirectory: ctx.dataDirectory,
        questionId: context.problemId,
        answer: context.submission,
        tests: readTests(context.input.payload),
        signal: context.signal,
      });
    },
  });
  const running = new Set<string>();
  const unregisterRun = ctx.handle("run", async input => {
    const { chatId, id, code } = (input ?? {}) as Record<string, unknown>;
    if (typeof chatId !== "string" || typeof id !== "string" || typeof code !== "string") throw new Error("Run needs a session, a question and code.");
    const recipe = readRun(posedPayload(ctx, chatId, id));
    if (!recipe) throw new Error("This question cannot be run.");
    if (running.has(id)) throw new Error("This code is already running.");
    running.add(id);
    try { return await runTests({ dataDirectory: ctx.dataDirectory, questionId: id, answer: code, tests: recipe, signal: ctx.signal }); }
    finally { running.delete(id); }
  });
  const unregisterProbeInstructions = ctx.registerInstructions({ agents: ["prober"], text: probeInstructions });
  const unregisterPracticeInstructions = ctx.registerInstructions({ agents: ["practice"], text: practiceInstructions });
  const unregisterInstructions = ctx.registerInstructions({ agents: ["teacher"], text: instructions });
  return () => {
    unregisterInstructions();
    unregisterPracticeInstructions();
    unregisterProbeInstructions();
    unregisterRun();
    unregisterProblem();
    unregisterQuestion();
  };
}
