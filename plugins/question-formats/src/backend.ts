import type { PluginBackendContext } from "learnharness-plugin-api";
import { checkCloze, clozeProblems, readAnswer, type ClozePayload } from "./cloze.ts";
import { clozeDefinition, clozeInstructions, clozeProblemDefinition, orderDefinition, orderInstructions, orderProblemDefinition, practiceInstructions } from "./contract.ts";
import { checkOrder, orderAnswerProblems, orderProblems, readOrder, type OrderPayload } from "./order.ts";

// The host has already checked each payload against its schema.
const cloze = (input: { payload: unknown }) => input.payload as ClozePayload;
const order = (input: { payload: unknown }) => input.payload as OrderPayload;

export function activate(ctx: PluginBackendContext): () => void {
  const unregister = [
    ctx.registerQuestionType({
      ...clozeDefinition,
      validateQuestion: ({ input }) => clozeProblems(cloze(input)),
      gradeAnswer: ({ input, answer }) => checkCloze(cloze(input), readAnswer(answer)),
    }),
    ctx.registerQuestionType({
      ...orderDefinition,
      validateQuestion: ({ input }) => orderProblems(order(input)),
      validateAnswer: ({ input, answer }) => orderAnswerProblems(order(input), answer),
      gradeAnswer: ({ input, answer }) => checkOrder(order(input), readOrder(answer)),
    }),
    ctx.registerProblemType({
      ...clozeProblemDefinition,
      validateProblem: ({ input }) => clozeProblems(cloze(input)),
      processSubmission: ({ input, submission }) => checkCloze(cloze(input), readAnswer(submission)),
    }),
    ctx.registerProblemType({
      ...orderProblemDefinition,
      validateProblem: ({ input }) => orderProblems(order(input)),
      validateSubmission: ({ input, submission }) => orderAnswerProblems(order(input), submission),
      processSubmission: ({ input, submission }) => checkOrder(order(input), readOrder(submission)),
    }),
    ctx.registerInstructions({ agents: ["prober", "teacher"], text: `${clozeInstructions}\n\n${orderInstructions}` }),
    ctx.registerInstructions({ agents: ["practice"], text: practiceInstructions }),
  ];
  return () => { for (const dispose of unregister.reverse()) dispose(); };
}
