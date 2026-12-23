# How to use this fork

This is LearnHarness plus richer assessments: a Mixed quizzing mode, fill-in-the-blanks and
order-the-steps questions, and a code editor with a Run button and per-test results.

## You need

- Node.js 24 or newer (upstream uses 26) and Git
- A model: an API key, a supported subscription, or the Claude Code CLI already signed in
- For coding questions, the language you are learning, such as Python, installed on your computer

## Install (once)

```bash
git clone https://github.com/galitz-matt/learnharness.git
```
```bash
cd learnharness && git switch feat/richer-assessments && npm ci && npm run plugins:setup
```

## Start

```bash
npm run dev
```

Open http://localhost:3000. Press Ctrl+C in the terminal to stop.

## Set up (once)

1. **Settings → Providers:** connect a model. For Claude Code, turn on External CLI → Claude Code.
2. Choose your models when the app asks.
3. **Settings → Core plugins:** turn on **Question formats** and **Coding questions**. Both start off.
4. **Settings → Agent → Quizzing:** **Mixed** is the default. Choose Multiple choice or Free recall to
   use only that one. The plugin formats stay available in every mode.

## Answering questions

| Format | How |
| --- | --- |
| Fill in the blanks | Type; Tab moves to the next gap; Enter submits. You can leave a gap empty. |
| Order the steps | Drag, or press Space to pick up a step, ↑ ↓ to move it, Space to drop it. Enter submits. |
| Code | **Run** or Alt+Enter tries your code without submitting. Ctrl/Cmd+Enter submits and runs the tests. |

From the thinking box, Tab returns to the answer. Shift+Tab does nothing.

In lessons, the expected answers appear after you submit. In practice you see only what matched, so you
can try again.

**Code is not sandboxed.** Your code and the agent's tests run on your computer with your permissions.

## Try it without a model

This opens the real app with scripted questions and throwaway data:

```bash
npm run plugins:build-core && node plugins/question-formats/tests/demo.mjs
```

It prints two links: a lesson and a practice session.

## If the page keeps reloading

This happened twice after a restart during development. The cause is not known. Close the browser tab,
stop the server, delete the `.next` folder (it is rebuilt automatically) and start again.

## Get updates from the original project

```bash
git fetch upstream && git merge upstream/main
```

If `upstream` is missing, add it once:

```bash
git remote add upstream https://github.com/amosblomqvist/learnharness.git
```
