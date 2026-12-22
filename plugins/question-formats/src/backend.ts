import type { PluginBackendContext } from "learnharness-plugin-api";
import { checkCloze, clozeProblems, readAnswer, type ClozePayload } from "./cloze.ts";
import { clozeDefinition, clozeInstructions } from "./contract.ts";

export function activate(ctx: PluginBackendContext): () => void {
  const unregister = [
    ctx.registerQuestionType({
      ...clozeDefinition,
      validateQuestion: ({ input }) => clozeProblems(input.payload as unknown as ClozePayload),
      gradeAnswer: ({ input, answer }) => checkCloze(input.payload as unknown as ClozePayload, readAnswer(answer)),
    }),
    ctx.registerInstructions({ agents: ["prober", "teacher"], text: clozeInstructions }),
  ];
  return () => { for (const dispose of unregister.reverse()) dispose(); };
}
