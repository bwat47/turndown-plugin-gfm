## Project

- This is an ES module library that adds GitHub Flavored Markdown support to Turndown.
- Source files are in `src/`; Vitest tests and HTML fixtures are in `test/`.
- Keep public exports in `src/index.js` and declarations in `src/index.d.ts` synchronized.
- Do not edit generated files in `lib/`.

## Development Commands

- `npm run test:run` — Run the test suite once.
- `npm run lint` — Lint source and test files.
- `npm run format` — Format source, tests, and the Vite config with oxfmt.
- `npm run format:check` — Check formatting without writing changes.
- `npm run build` — Build the library into `lib/`.
- `npm test` — Run Vitest in watch mode during development.

## Table Conversion Scope

- Support complete `<table>` elements inside the converted HTML or DOM node.
- A `<table>` passed as the conversion root, and sections or rows without an enclosing `<table>`, are unsupported. Do not add code paths for them or report them as bugs in review.
- Custom `th` and `td` rules must return a valid cell on one line, with literal pipes escaped and a closing `|` preceded by a space. Malformed or ambiguous output from custom cell rules is out of scope; do not add handling for it or report it as a bug in review.
- Generate the separator only in `rules.table`, after the first emitted row.

## Coding and Testing

- Match the existing JavaScript style and use ES modules.
- Add or update regression tests for behavior changes.
- For table conversion cases, reuse or add HTML fixtures under `test/` when helpful.
- Before finishing, run `npm run test:run`, `npm run lint`, `npm run format:check`, and `npm run build`.

## Git

- Use conventional commit messages.
- Do not create commits unless explicitly requested.