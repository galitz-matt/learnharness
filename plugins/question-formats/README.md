# Question formats

A core plugin adding question types beyond multiple choice.

**Fill in the blanks** (`fill_blanks`, `fill_blanks_probe`): the agent writes a passage or code with
`{{gap-id}}` markers and a list of accepted answers per gap. Each gap is checked on submission as
`correct`, `unmatched` or `blank`. `unmatched` means "not in the accepted list", not "wrong": the
agent reviews those and can credit an equivalent answer.

Text gaps ignore case unless `caseSensitive` is set; code gaps respect it. Surrounding and repeated
whitespace never matters. Tab moves to the next gap; Enter submits.

Enable it in **Settings → Core plugins**. Checks: `npm run typecheck && npm test && npm run build`.
