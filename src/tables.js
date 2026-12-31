// Escape pipe characters that are not already escaped while preserving existing Markdown escapes.
function escapeUnescapedPipes(value) {
  let result = ''
  let backslashRunLength = 0

  for (let i = 0; i < value.length; i++) {
    const char = value[i]

    if (char === '\\') {
      result += char
      backslashRunLength += 1
      continue
    }

    if (char === '|') {
      // Even number of backslashes (including 0) means the pipe is not escaped
      if (backslashRunLength % 2 === 0) {
        result += '\\|'
      } else {
        result += char
      }
    } else {
      result += char
    }

    backslashRunLength = 0
  }

  return result
}

// Helper function to safely get text content and clean it
function cleanCellContent(content) {
  if (!content) return '   ' // Default empty cell content
  
  // Clean and normalize content. Newlines here only come from block elements
  // (paragraphs, lists, ...) — BR elements are handled by the tableCellBr rule.
  let cleaned = content
    .trim()
    .replace(/\r\n?/g, '\n') // Normalize carriage returns to newlines
    .replace(/[ \t]+/g, ' ') // Collapse spaces/tabs
    .replace(/ ?\n ?/g, '<br>') // Convert newlines to <br> so cells stay on one line

  cleaned = escapeUnescapedPipes(cleaned)
  
  // If content is still empty or only whitespace, provide default
  if (!cleaned || cleaned.match(/^\s*$/)) {
    return '   '
  }
  
  // Ensure minimum width for table readability
  if (cleaned.length < 3) {
    cleaned += ' '.repeat(3 - cleaned.length)
  }
  
  return cleaned
}

// Enhanced cell replacement with colspan support
function cell(content, node, index) {
  if (index === null && node && node.parentNode) {
    index = Array.prototype.indexOf.call(node.parentNode.childNodes, node)
  }
  if (index === null) index = 0
  
  let prefix = ' '
  if (index === 0) prefix = '| '
  
  const cellContent = cleanCellContent(content)
  
  // Handle colspan by adding extra empty cells
  let colspan = 1
  if (node && node.getAttribute) {
    colspan = parseInt(node.getAttribute('colspan') || '1', 10)
    if (isNaN(colspan) || colspan < 1) colspan = 1
  }
  
  let result = prefix + cellContent + ' |'
  
  // Add empty cells for colspan
  for (let i = 1; i < colspan; i++) {
    result += '   |'
  }
  
  return result
}

// Check if a line is a valid GFM table separator row
function isSeparatorRow(line) {
  // Trim and require it to start and end with a pipe
  const s = (line || '').trim()
  if (!s.startsWith('|') || !s.endsWith('|')) return false

  // Each cell must be only dashes, optionally wrapped with colons, with optional spaces
  // e.g., '---', ':---', '---:', ':---:' (minimum 3 dashes per GFM)
  const cells = s.split('|').slice(1, -1) // inner cells
  if (cells.length === 0) return false

  return cells.every(c => /^ *:?-{3,}:? *$/.test(c))
}

// Check if this is a heading row (enhanced for edge cases)
function isHeadingRow(tr) {
  if (!tr || !tr.parentNode) return false
  
  const parentNode = tr.parentNode
  
  // Check if parent is THEAD
  if (parentNode.nodeName === 'THEAD') return true
  
  // Check if it's the first row and contains TH elements
  if (parentNode.firstChild === tr && 
      (parentNode.nodeName === 'TABLE' || parentNode.nodeName === 'TBODY')) {
    
    // Check if all child nodes are TH (ignore text nodes)
    const cellNodes = Array.prototype.filter.call(tr.childNodes, function(n) {
      return n.nodeType === 1 // Element nodes only
    })
    
    if (cellNodes.length === 0) return false
    
    return Array.prototype.every.call(cellNodes, function (n) {
      return n.nodeName === 'TH'
    })
  }
  
  return false
}

// Colspan of a TD/TH element, clamped to at least 1
function colspanOf(cell) {
  const colspan = parseInt(cell.getAttribute('colspan') || '1', 10)
  return isNaN(colspan) ? 1 : Math.max(1, colspan)
}

// Colspan-adjusted cell count of a single row
function rowColumnCount(tr) {
  let count = 0
  for (let i = 0; i < tr.childNodes.length; i++) {
    const n = tr.childNodes[i]
    if (n.nodeName === 'TD' || n.nodeName === 'TH') count += colspanOf(n)
  }
  return count
}

// Gather per-table facts in a single traversal.
// Both cell counts are kept because the checks below rely on different
// semantics: a lone empty <td colspan="2"> must be skipped (one cell element)
// but is not a single-cell table (two spanned cells).
function getTableStats(table) {
  const stats = {
    cellElements: 0, // raw TD/TH element count (colspan ignored)
    spannedCells: 0, // colspan-adjusted cell count
    rowsWithCells: 0 // rows containing at least one TD/TH
  }

  if (!table || !table.rows) return stats

  // Hoist the row list: `table.rows` is a live HTMLCollection that the DOM
  // implementation rebuilds on every property access, so reading it inside the
  // loop condition and body makes this traversal quadratic in row count.
  const rows = table.rows
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (!row || !row.childNodes) continue
    // Some DOM implementations (e.g. domino) include nested tables' rows here
    if (row.closest('table') !== table) continue

    let spannedInRow = 0

    for (let j = 0; j < row.childNodes.length; j++) {
      const cell = row.childNodes[j]
      if (cell.nodeType === 1 && (cell.nodeName === 'TD' || cell.nodeName === 'TH')) {
        stats.cellElements++
        spannedInRow += colspanOf(cell)
      }
    }

    if (spannedInRow > 0) {
      stats.rowsWithCells++
      stats.spannedCells += spannedInRow
    }
  }

  return stats
}

// Check if table is a single-cell table (1 row, 1 cell)
function isSingleCellTable(stats) {
  return stats.rowsWithCells === 1 && stats.spannedCells === 1
}

// Check if table should be skipped (too simple or malformed):
// no cells at all, or a single cell with no meaningful content
function shouldSkipTable({ stats, hasContent }) {
  return stats.cellElements === 0 || (stats.cellElements === 1 && !hasContent)
}

// Check the converted Markdown as well as the text, so that cells holding only
// images or other non-text elements count. Line breaks alone do not, whether
// emitted as <br> or, in unwrapped cells, as the configured `br` option.
function hasCellContent(content, node, br) {
  return node.textContent.trim() !== '' ||
    content.replaceAll('<br>', '').replaceAll(br, '').trim() !== ''
}

function formatTable(content) {
  // Clean up content (remove extra newlines)
  content = content.replace(/\n+/g, '\n').trim()

  // If no content after cleaning, return empty
  if (!content) return ''

  // Split into lines and filter out empty lines
  const lines = content.split('\n').filter(line => line.trim())

  if (lines.length === 0) return ''

  // Check if we need to add a header row
  const hasHeaderSeparator = lines.length >= 2 && isSeparatorRow(lines[1])

  let result = lines.join('\n')

  // If no header separator exists, add a simple one
  if (!hasHeaderSeparator && lines.length >= 1) {
    // Pipes in cell content are always escaped, so each unescaped pipe after
    // the leading one marks the end of a column.
    const colCount = (lines[0].match(/[^\\]\|/g) || []).length

    if (colCount > 0) {
      let separator = '|'
      for (let i = 0; i < colCount; i++) {
        separator += ' --- |'
      }

      // Insert separator after first line
      const resultLines = [lines[0], separator, ...lines.slice(1)]
      result = resultLines.join('\n')
    }
  }

  return result
}

export default function tables(turndownService) {
  const rules = {}
  // Turndown visits children first. Share one traversal between the break,
  // cell, row and table rules without retaining tables after conversion.
  const tableData = new WeakMap()

  function getTableData(table) {
    let data = tableData.get(table)
    if (!data) {
      data = { stats: getTableStats(table), caption: '', hasContent: false }
      tableData.set(table, data)
    }
    return data
  }

  function isUnwrapped(node) {
    let table = node.parentNode
    while (table && table.nodeName !== 'TABLE') table = table.parentNode
    return table && isSingleCellTable(getTableData(table).stats)
  }

  // Whether any enclosing cell, at any nesting depth, is rendered as a GFM cell
  function isInsideRenderedCell(node) {
    let cell = node.closest('td, th')
    while (cell) {
      if (!isUnwrapped(cell)) return true
      cell = cell.parentNode.closest('td, th')
    }
    return false
  }

  // Line breaks inside cells: emit <br> directly from the BR node (overriding
  // Turndown's built-in br rule) so the output is independent of the configured
  // `br` option and can't collide with literal text resembling a break marker.
  rules.tableCellBr = {
    filter: function (node) {
      return node.nodeName === 'BR' && isInsideRenderedCell(node)
    },
    replacement: function () {
      return '<br>'
    }
  }

  rules.tableCell = {
    filter: ['th', 'td'],
    replacement: function (content, node, options) {
      const table = node.closest('table')
      if (table) {
        const data = getTableData(table)
        data.hasContent = data.hasContent || hasCellContent(content, node, options.br)
      }
      return isUnwrapped(node) ? content : cell(content, node, null)
    }
  }

  rules.tableRow = {
    filter: 'tr',
    replacement: function (content, node) {
      if (isUnwrapped(node)) return content

      // Skip empty rows
      if (!content || !content.trim()) return ''

      let borderCells = ''

      // Add separator row for heading. GFM requires the delimiter row to match
      // the header row's cell count exactly, so size it from this row rather than
      // the widest row in the table (body rows may be wider or narrower).
      if (isHeadingRow(node)) {
        const colCount = rowColumnCount(node)
        for (let i = 0; i < colCount; i++) {
          const prefix = i === 0 ? '| ' : ' '
          borderCells += prefix + '---' + ' |'
        }
      }

      return '\n' + content + (borderCells ? '\n' + borderCells : '')
    }
  }

  rules.table = {
    filter: 'table',
    replacement: function (content, node) {
      const data = getTableData(node)
      const { stats, caption } = data
      let body = ''
      if (!shouldSkipTable(data)) {
        // When unwrapping, remove surrounding block breaks but keep indented
        // Markdown intact.
        body = isSingleCellTable(stats)
          ? content.replace(/^\n+|\n+$/g, '')
          : formatTable(content)
      }

      const result = [caption, body].filter(Boolean).join('\n\n')
      return result ? '\n\n' + result + '\n\n' : ''
    }
  }

  // Remove table sections but keep content
  rules.tableSection = {
    filter: ['thead', 'tbody', 'tfoot'],
    replacement: function (content) {
      return content
    }
  }

  // Save converted Markdown separately so caption text never enters row parsing.
  // HTML allows one caption per table, but parsers keep extras, so join them all.
  rules.tableCaption = {
    filter: 'caption',
    replacement: function (content, node) {
      const data = getTableData(node.parentNode)
      data.caption = [data.caption, content.trim()].filter(Boolean).join('\n\n')
      return ''
    }
  }

  rules.tableColgroup = {
    filter: ['colgroup', 'col'],
    replacement: function() { return '' }
  }

  for (const key of Object.keys(rules)) {
    turndownService.addRule(key, rules[key])
  }
}
