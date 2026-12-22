import type { PluginProblemTypeDefinition, PluginQuestionTypeDefinition } from "learnharness-plugin-api";

export const CLOZE_TYPE_ID = "cloze";
export const ORDER_TYPE_ID = "order";

export const clozeInstructions = "Use fill-in-the-blanks when the learner should produce a specific term, value or expression in context, which multiple choice would give away. Keep to 1-5 gaps and blank only what the question tests; the surrounding text must make each gap's answer unambiguous without revealing it. List every reasonable equivalent in accepted, including synonyms, notations and spellings. The result marks each gap correct, unmatched or blank. Unmatched only means the text was not in your accepted list: judge it yourself and credit it if it is equivalent. Never mention the accepted list to the learner.";

export const clozeDefinition = {
  id: CLOZE_TYPE_ID,
  label: "Fill in the blanks",
  contractVersion: 1,
  showThinking: true,
  questionSchema: {
    type: "object",
    properties: {
      format: { type: "string", enum: ["text", "code"], description: "text for prose, code for a monospaced block that keeps its line breaks and indentation." },
      language: { type: "string", description: "Language name shown above a code block." },
      template: { type: "string", pattern: "\\S", description: "The passage or code, with each gap written as {{gap-id}}. Shown as plain text: put any Markdown or math in question instead." },
      gaps: {
        type: "array", minItems: 1, maxItems: 12,
        description: "One entry per marker in template.",
        items: {
          type: "object",
          properties: {
            id: { type: "string", pattern: "^[A-Za-z0-9_-]+$", description: "Matches the marker. Use a neutral id such as g1; never the answer." },
            accepted: { type: "array", minItems: 1, items: { type: "string" }, description: "Every answer to count as correct." },
            caseSensitive: { type: "boolean", description: "Defaults to true for code and false for text." },
          },
          required: ["id", "accepted"],
          additionalProperties: false,
        },
      },
      explanation: { type: "string", description: "Optional Markdown shown after submission." },
    },
    required: ["format", "template", "gaps"],
    additionalProperties: false,
  },
  answerSchema: { type: "object", additionalProperties: { type: "string" } },
  probe: {
    toolName: "fill_blanks_probe",
    description: "Assess the learner with a passage or code containing gaps to type into. Each gap is checked separately against your accepted answers.",
  },
  teach: {
    toolName: "fill_blanks",
    description: "Ask the learner to complete a passage or code by typing into gaps. Each gap is checked separately against your accepted answers.",
  },
} satisfies PluginQuestionTypeDefinition;

export const orderInstructions = "Use order-the-steps when what matters is how steps depend on each other: a derivation, a proof, a process or the lines of a program. Give 3-8 steps in their correct order; the host shuffles them. Each step must be distinguishable and must not give away its position with words such as first or finally. If other orders are equally valid, list them in alternatives, or merge the interchangeable steps. The result marks the fewest steps that would need to move as misplaced.";

export const practiceInstructions = "Practice can use fill_blanks_problem and order_steps_problem as well as the plain problem tool. Choose the format that makes the learner produce the knowledge being practised. The learner sees which gaps or steps matched after each attempt, but never the expected answers, and may try again. Do not reveal them before conclude. " + clozeInstructions + " " + orderInstructions;

export const orderDefinition = {
  id: ORDER_TYPE_ID,
  label: "Order the steps",
  contractVersion: 1,
  showThinking: true,
  questionSchema: {
    type: "object",
    properties: {
      format: { type: "string", enum: ["text", "code"], description: "text for prose steps, code for monospaced steps that keep their indentation." },
      language: { type: "string", description: "Language name shown above code steps." },
      steps: {
        type: "array", minItems: 3, maxItems: 10,
        description: "The steps in their correct order. The host shuffles them for the learner.",
        items: {
          type: "object",
          properties: {
            id: { type: "string", pattern: "^[A-Za-z0-9_-]+$", description: "Short unique id used in the result." },
            text: { type: "string", pattern: "\\S", description: "Shown as plain text, without Markdown or math." },
          },
          required: ["id", "text"],
          additionalProperties: false,
        },
      },
      alternatives: { type: "array", maxItems: 12, items: { type: "array", items: { type: "string" } }, description: "Other fully correct orders, each listing every step id." },
      explanation: { type: "string", description: "Optional Markdown shown after submission." },
    },
    required: ["format", "steps"],
    additionalProperties: false,
  },
  answerSchema: { type: "array", items: { type: "string" } },
  probe: { toolName: "order_steps_probe", description: "Assess whether the learner can put shuffled steps into a correct order." },
  teach: { toolName: "order_steps", description: "Ask the learner to put shuffled steps into a correct order by dragging or with the keyboard." },
} satisfies PluginQuestionTypeDefinition;

// Practice has the host's modelSolution, revealed only on conclusion, instead of an explanation.
const { explanation: _cloze, ...clozeProblemProperties } = clozeDefinition.questionSchema.properties;
const { explanation: _order, ...orderProblemProperties } = orderDefinition.questionSchema.properties;

export const clozeProblemDefinition = {
  id: CLOZE_TYPE_ID,
  label: "Fill in the blanks",
  contractVersion: 1,
  tool: { toolName: "fill_blanks_problem", description: "Pose a practice problem where the learner types into gaps in a passage or code. Each attempt reports which gaps matched; use conclude to assess and close it." },
  problemSchema: { ...clozeDefinition.questionSchema, properties: clozeProblemProperties },
  submissionSchema: clozeDefinition.answerSchema,
} satisfies PluginProblemTypeDefinition;

export const orderProblemDefinition = {
  id: ORDER_TYPE_ID,
  label: "Order the steps",
  contractVersion: 1,
  tool: { toolName: "order_steps_problem", description: "Pose a practice problem where the learner puts shuffled steps in order. Each attempt reports which steps are misplaced; use conclude to assess and close it." },
  problemSchema: { ...orderDefinition.questionSchema, properties: orderProblemProperties },
  submissionSchema: orderDefinition.answerSchema,
} satisfies PluginProblemTypeDefinition;
