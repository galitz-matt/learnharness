import type { PluginQuestionTypeDefinition } from "learnharness-plugin-api";

export const CLOZE_TYPE_ID = "cloze";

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
