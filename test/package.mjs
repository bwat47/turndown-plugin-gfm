// CI runs this file from a temporary project containing the installed tarball.
import assert from 'node:assert/strict'
import TurndownService from 'turndown'
import plugin, {
  gfm,
  highlightedCodeBlock,
  strikethrough,
  tables,
  taskListItems
} from '@bwat47/turndown-plugin-gfm'

assert.equal(plugin, gfm)
for (const rule of [highlightedCodeBlock, strikethrough, tables, taskListItems]) {
  assert.equal(typeof rule, 'function')
}

const service = new TurndownService()
service.use(gfm)
assert.equal(service.turndown('<del>old</del>'), '~~old~~')
