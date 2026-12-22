# LearnHarness fork: richer assessments — Plan

**Runs on:** local (`npm run dev`)   **Deploy:** none
**Stack:** upstream's (Next.js, TypeScript, plugin SDK, CodeMirror)   **Repo:** galitz-matt/learnharness, public fork   **Mode:** sequential

## Architecture
- New formats live in a core plugin, `plugins/question-formats`, using registerQuestionType (probe + teach) and registerProblemType (practice). Checking runs in the plugin backend after submission.
- Mixed mode is a core change: `quizMechanics` gains "mixed", which registers both native question tools per agent.
- Coding upgrades extend `plugins/coding-questions`: a backend call for Run, a probe variant, and an optional structured per-test report.
- New payload fields are optional so saved questions keep rendering.

## Phases
### Phase 1 — Thin slice: one fill-in-the-blanks question, answered in the real app
- Satisfies: R4 (part), R7
- Files: plugins/question-formats/, core-plugins.json
- Acceptance check: question renders, submits, and shows per-gap results in the running app; user confirms the feel
- parallel-safe: no
### Phase 2 — Order the steps; both formats in assessment, lessons and practice
- Satisfies: R4, R5, R6
- Files: plugins/question-formats/
- Acceptance check: plugin tests pass; both formats survive a reload
- parallel-safe: yes
### Phase 3 — Mixed mode
- Satisfies: R1, R2, R3
- Files: src/agent/tools.ts, src/agent/prompts/, src/core settings, components/settings/agent-section.tsx
- Acceptance check: registry and settings tests pass
- parallel-safe: yes
### Phase 4 — Code editor: Run, opening assessment, per-test results
- Satisfies: R8, R9, R10
- Files: plugins/coding-questions/
- Acceptance check: plugin tests pass; Run leaves the question unanswered
- parallel-safe: yes

## Critical components (only these get automated tests)
1. Gap and order checking — wrong results mislead both learner and agent
2. Mixed tool registry — a missing question tool stalls a session
3. Run versus Submit — Run must never save an answer
4. Per-test report parsing — malformed output must fall back to the old display
