# Question formats

A core plugin adding question types beyond multiple choice.

**Fill in the blanks** (`fill_blanks`, `fill_blanks_probe`): the agent writes a passage or code with
`{{gap-id}}` markers and a list of accepted answers per gap. Each gap is checked on submission as
`correct`, `unmatched` or `blank`. `unmatched` means "not in the accepted list", not "wrong": the
agent reviews those and can credit an equivalent answer.

Text gaps ignore case unless `caseSensitive` is set; code gaps respect it. Surrounding and repeated
whitespace never matters. Tab moves to the next gap; Enter submits.

**Order the steps** (`order_steps`, `order_steps_probe`): the agent writes steps in their correct
order and the plugin shuffles them, the same way each time for a given question. Drag a step, or
press Space to pick it up and use the arrow keys. The check marks the fewest steps that would need to
move, against whichever accepted order is closest.

**Practice** uses `fill_blanks_problem` and `order_steps_problem`. Attempts show what matched but not
the expected answers, because the learner can try again; the solution appears when the agent concludes.

`node tests/demo.mjs` runs the real app with a scripted model and disposable data.

Enable it in **Settings → Core plugins**. Checks: `npm run typecheck && npm test && npm run build`.
