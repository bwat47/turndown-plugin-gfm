# @bwat47/turndown-plugin-gfm

A [Turndown](https://github.com/mixmark-io/turndown) plugin for converting HTML to GitHub Flavored Markdown (GFM).

The plugin supports tables, strikethrough, task lists, and highlighted code blocks.

> [!NOTE]
> This project is maintained with AI assistance.

## Installation

```bash
npm install turndown @bwat47/turndown-plugin-gfm
```

The plugin uses ES modules and requires Turndown `^7.2.5`. When running under Node.js, use version 18 or newer.

## Usage

Register `gfm` to enable all four plugins.

```javascript
import TurndownService from 'turndown'
import { gfm } from '@bwat47/turndown-plugin-gfm'

const service = new TurndownService()
service.use(gfm)

const html = '<table><tr><th>Name</th></tr><tr><td>John</td></tr></table>'
console.log(service.turndown(html))
// | Name |
// | --- |
// | John |
```

### Individual plugins

You can also register just the plugins you need.

```javascript
import TurndownService from 'turndown'
import { tables, strikethrough } from '@bwat47/turndown-plugin-gfm'

const service = new TurndownService()
service.use([tables, strikethrough])
```

| Export | Behavior |
| --- | --- |
| `tables` | Converts HTML tables to GFM tables |
| `strikethrough` | Converts `<del>`, `<s>`, and `<strike>` to `~~text~~` |
| `taskListItems` | Converts direct and single-level wrapped task checkboxes to `[x]` or `[ ]` |
| `highlightedCodeBlock` | Converts highlighted code blocks to fenced code blocks |

### TypeScript

The package includes TypeScript declarations and exports the plugin function type.

```typescript
import type { TurndownPlugin } from '@bwat47/turndown-plugin-gfm'
```

## About this fork

This project is a fork of [@truto/turndown-plugin-gfm](https://github.com/trutohq/turndown-plugin-gfm), which is based on the original [turndown-plugin-gfm](https://github.com/mixmark-io/turndown-plugin-gfm).

In addition to the caption, line break, and single-cell behavior shown below, this fork changes how the plugin handles table separators and escaping.

- Preserves existing Markdown escapes and escapes literal pipes in cell content.
- Emits exactly one separator, after the first row, so cell content that looks like a separator is preserved.
- Sizes the separator from the header, even when a body row has a wider `colspan`.

## Task list conversion

The `taskListItems` plugin recognizes checkbox inputs directly inside a list item, including disabled inputs. It also recognizes a checkbox at the start of the item's first `<p>` or `<div>` when that wrapper is the first child of the `<li>`. This covers loose GFM lists and editors that wrap task content in a block.

```html
<ul>
  <li><input type="checkbox" checked> Done</li>
  <li><p><input type="checkbox" disabled> Review changes</p></li>
  <li><div><input type="checkbox"> Publish</div></li>
</ul>
```

The rule converts only the input. Turndown handles paragraph breaks, list markers, and indentation. For deeper or editor-specific wrappers, normalize the HTML before calling `turndown()`.

## Table conversion

### Multiline cells and captions

Captions appear above the table as a separate paragraph. Links and inline formatting are preserved. Line breaks inside cells become `<br>` so each table row stays on one line.

```html
<table>
  <caption>Contact information</caption>
  <tr><th>Name</th><th>Address</th></tr>
  <tr><td>Alice</td><td>123 Main Street<br>New York</td></tr>
</table>
```

```markdown
Contact information

| Name | Address |
| --- | --- |
| Alice | 123 Main Street<br>New York |
```

### Single-cell tables

HTML emails and web pages sometimes use a single cell for layout. If the table has just one cell spanning one column, the plugin unwraps it and lets Turndown convert its contents normally.

```html
<table>
  <tr>
    <td><strong>Report:</strong> <a href="report.pdf">Download</a></td>
  </tr>
</table>
```

```markdown
**Report:** [Download](report.pdf)
```

### Tables without headers

When a table has no explicit header, the first row becomes the Markdown header. Literal pipes in cell content are escaped so they stay inside their cells.

```html
<table>
  <tr><td>Name</td><td>Value</td></tr>
  <tr><td>Example</td><td>A | B</td></tr>
</table>
```

```markdown
| Name | Value |
| --- | --- |
| Example | A \| B |
```

### Supported input

The `tables` plugin converts complete `<table>` elements inside the HTML string or DOM node passed to `turndown()`.

- Turndown doesn't apply rules to the root node itself. To convert a table element, pass `table.outerHTML` instead of `table`.
- Table sections or rows without an enclosing `<table>` are unsupported. Wrap them in a `<table>` first.
- The built-in `table` rule adds the separator row. A custom rule that replaces it receives the converted rows without a separator and must add its own.
- Custom `th` and `td` rules must return a valid cell on one line, with literal pipes escaped and a closing `|` preceded by a space.

### Limitations

The plugin converts tables to Markdown without falling back to raw HTML for complex tables (so complex tables may lose some fidelity). It intentionally omits column alignment and other presentational styles.

- `colspan` is approximated by inserting empty cells. `rowspan` is unsupported.
- GFM allows only one header row, so any additional `<thead>` rows become body rows.
- GFM renderers ignore cells beyond the width of the header row.
- Nested tables and block elements such as lists may lose structure inside cells.

## Performance

Some DOM implementations rebuild the row collection each time code accesses `table.rows`. Reading it on every iteration can make conversion time grow quadratically with the number of rows. The plugin reads the collection before iterating and shares the resulting table statistics across conversion rules.

## Development

### Requirements

Use Node.js 22.14 or later on the 22.x line, or a newer LTS release. Run `npm ci` to install dependencies.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm test` | Run Vitest in watch mode |
| `npm run test:run` | Run the test suite once |
| `npm run test:coverage` | Run tests with coverage |
| `npm run typecheck` | Check TypeScript declarations |
| `npm run lint` | Lint source and test files |
| `npm run lint:fix` | Apply automatic lint fixes |
| `npm run build` | Build the library into `lib/` |

### Testing

The Vitest suite includes unit tests and HTML fixtures for conversion edge cases and large-table performance. Integration tests render the generated Markdown with micromark's GFM extension and check the resulting HTML for table structure, cell positions, and inline formatting.

## License

[MIT](LICENSE)
