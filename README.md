# turndown-plugin-gfm

> Enhanced Turndown plugin for GitHub Flavored Markdown with improved table conversion and performance

## Fork information

This is a fork of [@truto/turndown-plugin-gfm](https://github.com/trutohq/turndown-plugin-gfm) with the following changes:

- Convert multi-line content in table cells to `<br>` instead of flattening.
- Preserve captions above tables, including links and inline formatting.
- Unwrap single-cell tables while preserving the cell's Markdown content.
- Fixes for table conversion edge cases.
- Performance improvements.

## 📦 Installation

The plugin uses ES modules and requires Node.js 18 or newer when running under Node.js.

```bash
npm install @bwat47/turndown-plugin-gfm
```

## 🎯 Usage

### Basic Usage

```javascript
import TurndownService from "turndown";
import { gfm } from "@bwat47/turndown-plugin-gfm";

const turndownService = new TurndownService();
turndownService.use(gfm);

const markdown = turndownService.turndown(
  "<table><tr><th>Name</th></tr><tr><td>John</td></tr></table>",
);
console.log(markdown);
// | Name |
// | --- |
// | John |
```

### TypeScript Usage

```typescript
import TurndownService from "turndown";
import { gfm, TurndownPlugin } from "@bwat47/turndown-plugin-gfm";

const turndownService = new TurndownService();
turndownService.use(gfm);

// Type-safe plugin usage
const customPlugin: TurndownPlugin = (turndownService) => {
  // Your custom plugin logic
};

turndownService.use([gfm, customPlugin]);
```

### Individual Plugins

```javascript
import TurndownService from "turndown";
import {
  tables,
  strikethrough,
  taskListItems,
  highlightedCodeBlock,
} from "@bwat47/turndown-plugin-gfm";

const turndownService = new TurndownService();

// Use only specific plugins
turndownService.use([tables, strikethrough]);

// Or use them individually
turndownService.use(tables);
turndownService.use(taskListItems);
```

### Available Plugins

- **`tables`**: Convert HTML tables to GitHub-flavored markdown tables
- **`strikethrough`**: Convert `<del>`, `<s>`, `<strike>` to `~~text~~`
- **`taskListItems`**: Convert checkbox inputs to `[x]` and `[ ]`
- **`highlightedCodeBlock`**: Convert highlighted code blocks to fenced code blocks
- **`gfm`**: All plugins combined

## 🧪 Development

### Requirements

Use Node.js 22.14+ on the 22.x line or a newer LTS release. Run `npm ci` to install dependencies.

### Scripts

```bash
# Run tests
npm test

# Run tests once
npm run test:run

# Check TypeScript declarations
npm run typecheck

# Run tests with coverage
npm run test:coverage

# Build the library
npm run build

# Lint code
npm run lint

# Fix linting issues
npm run lint:fix
```
