# LearnHarness fork: richer assessments — Spec

**One-liner:** A personal fork of LearnHarness where the agent picks the best question format each time, instead of defaulting to multiple choice.
**Ambition:** Polished for own use, run from source
**Look & feel:** Match the existing app (host cards, themes, keyboard behaviour)

## Already in upstream (reused, not rebuilt)
- Free-form `recall`/`explain` questions, but as an all-or-nothing swap for multiple choice
- `coding-questions` core plugin: CodeMirror editor, tests run on submit, lessons and practice only

## Requirements
### Mixing
- R1 — Settings → Agent → Quizzing mechanics gains a third option, **Mixed**, giving the agent multiple choice and free recall in the same session.
- R2 — Mixed is the fork's default; an existing saved choice of Multiple choice or Free recall still behaves as before.
- R3 — In Mixed, the prompts tell the agent when each format fits and to vary them by what is being tested.

### New formats (new core plugin `question-formats`)
- R4 — **Fill in the blanks:** gaps in prose or code; each gap is checked separately against accepted answers and shown right/wrong after submitting.
- R5 — **Order the steps:** shuffled steps reordered by drag or keyboard; the result shows which steps are out of place.
- R6 — Both work in the opening assessment, lessons and practice, and the agent receives the per-gap or per-step result.
- R7 — A gap that matches no accepted answer is reported to the agent as "unmatched", so it can still credit an equivalent answer.

### Code editor (extends `coding-questions`)
- R8 — A **Run** button executes the current code and shows its output without submitting or using up the answer.
- R9 — The agent can pose coding questions in the opening assessment.
- R10 — Submitted code shows a per-test list (name, pass/fail, expected, actual); older questions without it still display.

## Out of scope
- Find-the-flaw and match/categorize formats
- Sandboxing code execution (it runs with your user permissions, as upstream does today)
- Packaged installer, auto-update, upstream pull requests
- Changes to the knowledge graph or flashcards

## Done means
- One Mixed session shows at least three different formats, chosen by the agent
- Both new formats can be answered by keyboard and still display after a reload
- Run shows output, then Submit shows per-test results
- Existing upstream tests still pass

## Parking lot
