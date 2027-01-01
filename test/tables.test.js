import { readFileSync } from 'fs'
import { join } from 'path'
import TurndownService from 'turndown'
import { beforeEach, describe, expect, it } from 'vitest'
import { tables } from '../src/index.js'

describe('Tables Plugin', () => {
  let turndownService

  beforeEach(() => {
    turndownService = new TurndownService({
      headingStyle: 'atx',
      codeBlockStyle: 'fenced'
    })
    turndownService.use(tables)
  })

  describe('Table captions', () => {
    it('keeps caption text separate from headerless rows and escapes Markdown', () => {
      const html = '<table><caption># A | B</caption><tr><td>One</td><td>Two</td></tr></table>'
      expect(turndownService.turndown(html)).toBe('\\# A | B\n\n| One | Two |\n| --- | --- |')
    })

    it('preserves a formatted caption once above an unwrapped cell', () => {
      const html = `
        <table>
          <caption>Report for <strong>2025</strong></caption>
          <tr><td><p>First</p><p>Second</p></td></tr>
        </table>
      `
      expect(turndownService.turndown(html)).toBe('Report for **2025**\n\nFirst\n\nSecond')
    })

    it('preserves an image caption and indentation in an unwrapped code block', () => {
      const html =
        '<table><caption><img src="logo.svg"></caption><tr><td><pre><code>code</code></pre></td></tr></table>'
      const service = new TurndownService({ codeBlockStyle: 'indented' }).use(tables)
      expect(service.turndown(html)).toBe('![](logo.svg)\n\n    code')
    })

    it.each(['', '<tr><td></td></tr>', '<tr><td colspan="2"></td></tr>'])(
      'keeps the caption when the table body is empty (%s)',
      (rows) => {
        const html = `<table><caption>Results pending</caption>${rows}</table>`
        expect(turndownService.turndown(html)).toBe('Results pending')
      }
    )

    it('keeps every caption in order when a table has several', () => {
      const html =
        '<table><caption>One</caption><caption> </caption><caption><em>Two</em></caption><tr><td>A</td><td>B</td></tr></table>'
      expect(turndownService.turndown(html)).toBe('One\n\n_Two_\n\n| A   | B   |\n| --- | --- |')
    })

    it('isolates captions between tables and ignores whitespace-only captions', () => {
      const html = `
        <table><caption>First</caption><tr><td>A</td></tr></table>
        <table><caption>   </caption><tr><td>B</td></tr></table>
        <table><caption>Third</caption><tr><td>C</td></tr></table>
      `
      expect(turndownService.turndown(html)).toBe('First\n\nA\n\nB\n\nThird\n\nC')
    })
  })

  describe('Basic table functionality', () => {
    it('should convert simple tables', () => {
      const html = `
        <table>
          <tr><th>Name</th><th>Age</th></tr>
          <tr><td>John</td><td>30</td></tr>
          <tr><td>Jane</td><td>25</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Name\s*\|\s*Age\s*\|/)
      expect(result).toMatch(/\|\s*---\s*\|\s*---\s*\|/)
      expect(result).toMatch(/\|\s*John\s*\|\s*30\s*\|/)
      expect(result).toMatch(/\|\s*Jane\s*\|\s*25\s*\|/)
    })

    it('should handle tables without headers', () => {
      const html = `
        <table>
          <tr><td>Row 1 Col 1</td><td>Row 1 Col 2</td></tr>
          <tr><td>Row 2 Col 1</td><td>Row 2 Col 2</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Row 1 Col 1\s*\|\s*Row 1 Col 2\s*\|/)
      expect(result).toMatch(/\|\s*---\s*\|\s*---\s*\|/)
      expect(result).toMatch(/\|\s*Row 2 Col 1\s*\|\s*Row 2 Col 2\s*\|/)
    })

    it('should ignore literal pipes when sizing a headerless table separator', () => {
      const html = '<table><tr><td>A|B</td><td>C</td></tr><tr><td>D</td><td>E</td></tr></table>'

      expect(turndownService.turndown(html)).toBe('| A\\|B | C   |\n| --- | --- |\n| D   | E   |')
    })

    it('should count colspan in the first nonempty row of a headerless table', () => {
      const html = '<table><tr></tr><tr><td colspan="2">A||B</td><td>C</td></tr></table>'

      expect(turndownService.turndown(html)).toBe('| A\\|\\|B |   | C   |\n| --- | --- | --- |')
    })

    it('should size a headerless separator from the first row in document order', () => {
      // Guards against sizing from `table.rows[0]`: `table.rows` lists tfoot rows
      // last, but the tfoot row is emitted first here.
      const html =
        '<table><tfoot><tr><td>F</td></tr></tfoot><tbody><tr><td>A</td><td>B</td></tr></tbody></table>'

      expect(turndownService.turndown(html)).toBe('| F   |\n| --- |\n| A   | B   |')
    })

    it('should convert tables to markdown format only', () => {
      const html = '<table><tr><th>A</th></tr><tr><td>1</td></tr></table>'
      const result = turndownService.turndown(html)

      expect(result).not.toContain('<table')
      expect(result).not.toContain('</table>')
      expect(result).toMatch(/\|.*\|/)
    })
  })

  describe('Edge cases', () => {
    it('should handle empty tables gracefully', () => {
      const html = '<table></table>'
      const result = turndownService.turndown(html)

      expect(result.trim()).toBe('')
    })

    it('should handle single cell tables', () => {
      const html = '<table><tr><td>Single Cell</td></tr></table>'
      const result = turndownService.turndown(html)

      // Single cell tables should return text content, not a markdown table
      expect(result.trim()).toBe('Single Cell')
      expect(result).not.toMatch(/\|/)
    })

    it.each(['td', 'th'])('unwraps a single %s using normal Markdown conversion', (tag) => {
      const content =
        '<p><strong>Bold</strong> | <a href="report.pdf">Report</a></p><p># Details</p>'
      const html = `<table><tr><${tag}>${content}</${tag}></tr></table>`

      expect(turndownService.turndown(html)).toBe(turndownService.turndown(content))
    })

    it('uses the configured line break in unwrapped cells only', () => {
      const service = new TurndownService({ br: '!' }).use(tables)
      const html = '<table><tr><td>A<br>B</td></tr></table>'

      expect(service.turndown(html)).toBe('A!\nB')
      expect(service.turndown('<table><tr><td>A<br>B</td><td>C</td></tr></table>')).toContain(
        'A<br>B'
      )
    })

    it.each(['  ', '\\', '!'])(
      'uses <br> in an unwrapped table nested in a rendered cell (br: "%s")',
      (br) => {
        const service = new TurndownService({ br }).use(tables)
        const inner = '<table><tr><td>A<br>B</td></tr></table>'

        expect(service.turndown(`<table><tr><td>${inner}</td><td>C</td></tr></table>`)).toBe(
          '| A<br>B | C   |\n| --- | --- |'
        )
        expect(service.turndown(`<table><tr><td>${inner}</td></tr></table>`)).toBe(`A${br}\nB`)
      }
    )

    it('preserves an image-only cell between paragraphs', () => {
      const html =
        '<p>Before</p><table><tr><td><img src="a.png" alt="A"></td></tr></table><p>After</p>'
      expect(turndownService.turndown(html)).toBe('Before\n\n![A](a.png)\n\nAfter')
    })

    it('keeps an image-only cell with colspan', () => {
      const html = '<table><tr><td colspan="2"><img src="a.png" alt="A"></td></tr></table>'
      expect(turndownService.turndown(html)).toBe('| ![A](a.png) |   |\n| --- | --- |')
    })

    it('keeps a colspan cell containing only a kept element', () => {
      const service = new TurndownService().use(tables).keep('iframe')
      const html = '<table><tr><td colspan="2"><iframe src="a.html"></iframe></td></tr></table>'
      expect(service.turndown(html)).toContain('<iframe src="a.html"></iframe>')
    })

    it.each(['<br>', '&nbsp;', '<p><br></p>'])(
      'skips a colspan cell containing only %s',
      (content) => {
        const html = `<table><tr><td colspan="2">${content}</td></tr></table>`
        expect(turndownService.turndown(html)).toBe('')
      }
    )

    it.each(['  ', '\\', '!'])(
      'skips an unwrapped cell without visible content (br: "%s")',
      (br) => {
        const service = new TurndownService({ br }).use(tables)

        for (const content of ['', '<br>', '<br><br>', '&nbsp;', '<p><br></p>']) {
          const html = `<p>Before</p><table><tr><td>${content}</td></tr></table><p>After</p>`
          expect(service.turndown(html)).toBe('Before\n\nAfter')
        }
      }
    )

    it('should skip a table whose only cell is empty, even with colspan', () => {
      // getTableStats counts this as one cell element with no content, so the
      // table is dropped entirely rather than rendered as empty columns.
      const html = '<table><tr><td colspan="2"></td></tr></table>'
      const result = turndownService.turndown(html)

      expect(result.trim()).toBe('')
    })

    it('should not treat a lone spanning cell as a single cell table', () => {
      // Counterpart to the case above: the same lone cell with content spans
      // two columns, so it stays a markdown table instead of collapsing to
      // bare text the way <td>Single Cell</td> does.
      const html = '<table><tr><td colspan="2">Spanning</td></tr></table>'
      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Spanning\s*\|\s{3}\|/)
      expect(result).toMatch(/\|\s*---\s*\|\s*---\s*\|/)
    })

    it('should escape pipe characters in content', () => {
      const html = '<table><tr><th>Column</th></tr><tr><td>A | B | C</td></tr></table>'
      const result = turndownService.turndown(html)

      expect(result).toMatch(/A \\\| B \\\| C/)
    })

    it('should not double escape hyphen-only cells', () => {
      const html = `
        <table>
          <tr><th>Region</th><th>Status</th></tr>
          <tr><td>North America</td><td>-</td></tr>
          <tr><td>Europe</td><td>-</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*\\-\s*\|/)
      expect(result).not.toMatch(/\\\\\\\\-/)
    })

    it('should handle line breaks in cells', () => {
      const html = `
        <table>
          <tr><th>Name</th></tr>
          <tr><td>John<br>Doe</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*John<br>Doe\s*\|/)
    })

    it('should emit a single <br> per line break for any configured br option', () => {
      const html = `
        <table>
          <tr><th>Name</th></tr>
          <tr><td>John<br>Doe</td></tr>
        </table>
      `

      for (const br of ['  ', '\\', '<br>', '<br />']) {
        const service = new TurndownService({ br })
        service.use(tables)

        const result = service.turndown(html)

        expect(result).toMatch(/\|\s*John<br>Doe\s*\|/)
        expect(result).not.toContain('<br><br>')
        expect(result).not.toContain('\\<br>')
      }
    })

    it('should not delete literal text that matches the br marker', () => {
      // Literal "<br>" text (escaped in HTML) must survive cell cleaning even
      // when the configured br marker produces the same character sequence
      const html =
        '<table><tr><th>H</th></tr><tr><td><p>&lt;br&gt;</p><p>next</p></td></tr></table>'

      const service = new TurndownService({ br: '<br>' })
      service.use(tables)

      const result = service.turndown(html)

      expect(result).toContain('next')
      // The literal <br> text is retained (Turndown does not escape "<" in text,
      // so it passes through as-is followed by the paragraph break)
      expect(result).toMatch(/\|\s*<br><br><br>next\s*\|/)
    })

    it('should handle empty cells', () => {
      const html = `
        <table>
          <tr><th>Name</th><th>Value</th></tr>
          <tr><td>Item 1</td><td></td></tr>
          <tr><td></td><td>123</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Item 1\s*\|\s*\|\s*/)
      expect(result).toMatch(/\|\s*\|\s*123\s*\|/)
    })

    it('should handle colspan', () => {
      const html = `
        <table>
          <tr><th>Name</th><th colspan="2">Contact</th></tr>
          <tr><td>John</td><td>Email</td><td>Phone</td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Contact\s*\|\s{3}\|/)
    })

    it.each([1000, 1001])('renders colspan="%i" as 1000 columns', (colspan) => {
      const html = `<table><tr><td colspan="${colspan}">Cell</td></tr></table>`
      const expected = '| Cell |' + '   |'.repeat(999) + '\n|' + ' --- |'.repeat(1000)

      expect(turndownService.turndown(html)).toBe(expected)
    })

    it('should handle malformed HTML gracefully', () => {
      const html = `
        <table>
          <tr>
            <td>Cell 1
            <td>Cell 2</td>
          </tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*Cell 1\s*\|\s*Cell 2\s*\|/)
    })

    it('should handle nested content', () => {
      const html = `
        <table>
          <tr><th>Content</th></tr>
          <tr><td><strong>Bold</strong> and <em>italic</em></td></tr>
        </table>
      `

      const result = turndownService.turndown(html)

      expect(result).toMatch(/\|\s*\*\*Bold\*\* and _italic_\s*\|/)
    })

    it('should handle very wide tables', () => {
      const html = `
        <table>
          <tr>
            <th>C1</th><th>C2</th><th>C3</th><th>C4</th><th>C5</th>
            <th>C6</th><th>C7</th><th>C8</th><th>C9</th><th>C10</th>
          </tr>
          <tr>
            <td>1</td><td>2</td><td>3</td><td>4</td><td>5</td>
            <td>6</td><td>7</td><td>8</td><td>9</td><td>10</td>
          </tr>
        </table>
      `

      const result = turndownService.turndown(html)

      // Should have 10 columns
      const headerRow = result.split('\n').find((line) => line.includes('C1'))
      expect((headerRow.match(/\|/g) || []).length).toBe(11) // 11 pipes for 10 columns
    })
  })

  describe('Comprehensive HTML file tests', () => {
    it('should handle empty tables from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'empty-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      // Should handle empty tables gracefully - they get skipped
      expect(result).not.toContain('<table')
      // The result should contain the heading but no tables
      expect(result).toContain('Empty Table Test')
    })

    it('should handle single cell tables from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'single-cell-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Single Cell Table Test')
      // Single cell tables should return text content, not a markdown table
      expect(result).toContain('Single Cell')
      expect(result).toContain('Header Only')
      expect(result).not.toContain('|')
      expect(result).not.toContain('<table')
    })

    it('should handle tables without headers from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'no-headers-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Table Without Headers Test')
      expect(result).toMatch(/\|\s*Row 1 Col 1\s*\|\s*Row 1 Col 2\s*\|\s*Row 1 Col 3\s*\|/)
      expect(result).toMatch(/\|\s*---\s*\|\s*---\s*\|\s*---\s*\|/)
      expect(result).not.toContain('<table')
    })

    it('should handle colspan and rowspan from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'colspan-rowspan-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Colspan and Rowspan Table Test')
      expect(result).toMatch(/\|\s*Contact Info\s*\|\s{3}\|/) // Colspan creates extra cells
      expect(result).not.toContain('<table')
    })

    it('should size the separator from the header row when a body row is wider', () => {
      const htmlPath = join(process.cwd(), 'test', 'wide-body-colspan-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)
      const lines = result.split('\n')
      const headerIndex = lines.findIndex((line) => /^\|\s*Gear\s*\|/.test(line))

      expect(lines[headerIndex]).toMatch(/^\|\s*Gear\s*\|\s*Type\s*\|\s*Effect\s*\|$/)
      // GFM requires the delimiter row to match the header's cell count exactly
      expect(lines[headerIndex + 1]).toBe('| --- | --- | --- |')
      expect(result).toMatch(/\|\s*Steel Sword\s*\|/)
      expect(result).not.toContain('<table')
    })

    it('should handle nested content from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'nested-content-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Table with Nested Content Test')
      expect(result).toMatch(/\*\*Lists\*\*/) // Bold text
      expect(result).toContain('* Item 1') // List items converted (with space)
      expect(result).not.toContain('<table')
    })

    it('should handle line breaks from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'line-breaks-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Table with Line Breaks Test')
      expect(result).toMatch(/\|\s*John<br>Doe\s*\|/) // Line breaks converted to <br>
      expect(result).toMatch(/\|\s*Jane Smith\s*\|/) // Soft-wrapped source text stays a space
      expect(result).not.toContain('<table')
    })

    it('should handle tables with lists inside cells from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'list-in-cell-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      // Force dash bullets to reproduce the original bug
      turndownService.options.bulletListMarker = '-'

      const result = turndownService.turndown(html)

      expect(result).toContain('Table with List in Cell Test')
      expect(result).toMatch(/^\|\s*---\s*\|\s*---\s*\|$/m)
      expect(result).toMatch(/\|\s*- Item one<br>- Item two\s*\|/)
      expect(result).not.toContain('<table')
    })

    it('should handle special characters from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'special-characters-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Table with Special Characters Test')
      expect(result).toMatch(/A \\\| B \\\| C/) // Pipes escaped
      expect(result).toContain('C:\\\\Users') // Backslashes escaped
      expect(result).not.toContain('<table')
    })

    it('should handle malformed HTML from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'malformed-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Malformed Table Test')
      expect(result).toMatch(/\|\s*Cell 1\s*\|\s*Cell 2\s*\|/) // Handles missing closing tags
      expect(result).toMatch(/\|\s*Cell 3\s*\|\s*Cell 4\s*\|/)
      expect(result).not.toContain('<table')
    })

    it('should handle empty cells from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'empty-cells-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Table with Empty Cells Test')
      expect(result).toMatch(/\|\s*Item 1\s*\|\s*\|\s*Empty value\s*\|/) // Empty cells handled
      expect(result).toMatch(/\|\s*\|\s*123\s*\|\s*Empty name\s*\|/)
      expect(result).not.toContain('<table')
    })

    it('should handle wide tables from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'wide-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Very Wide Table Test')
      // Should have 15 columns
      const headerRow = result.split('\n').find((line) => line.includes('Col1'))
      expect((headerRow.match(/\|/g) || []).length).toBe(16) // 16 pipes for 15 columns
      expect(result).not.toContain('<table')
    })

    it('should handle minimal tables from HTML file', () => {
      const htmlPath = join(process.cwd(), 'test', 'minimal-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const result = turndownService.turndown(html)

      expect(result).toContain('Minimal Valid Table Test')
      expect(result).toMatch(/\|\s*Name\s*\|\s*Age\s*\|/)
      expect(result).toMatch(/\|\s*John\s*\|\s*30\s*\|/)
      expect(result).toMatch(/\|\s*A\s*\|\s*B\s*\|/)
      expect(result).toMatch(/\|\s*1\s*\|\s*2\s*\|/)
      expect(result).not.toContain('<table')
    })
  })

  describe('Performance tests', () => {
    it('should handle large tables efficiently', () => {
      // Test with the original long table
      const htmlPath = join(process.cwd(), 'test', 'long-table.html')
      const html = readFileSync(htmlPath, 'utf8')

      const startTime = Date.now()
      const result = turndownService.turndown(html)
      const duration = Date.now() - startTime

      // Should be much faster than the original >13 seconds
      expect(duration).toBeLessThan(5000) // 5 seconds max

      // Should produce markdown table
      expect(result).toMatch(/\|.*\|/)
      expect(result).toMatch(/\|\s*---/)
      expect(result).not.toContain('<table')
    })

    it('should maintain consistent performance across multiple conversions', () => {
      const html = `
        <table>
          ${Array.from(
            { length: 100 },
            (_, i) => `
            <tr>
              <td>Row ${i + 1} Col 1</td>
              <td>Row ${i + 1} Col 2</td>
              <td>Row ${i + 1} Col 3</td>
            </tr>
          `
          ).join('')}
        </table>
      `

      const times = []
      for (let i = 0; i < 5; i++) {
        const start = Date.now()
        turndownService.turndown(html)
        times.push(Date.now() - start)
      }

      // All conversions should be fast
      times.forEach((time) => {
        expect(time).toBeLessThan(1000) // 1 second max
      })

      // Performance should be consistent (no memory leaks or degradation)
      const avgTime = times.reduce((a, b) => a + b) / times.length
      const maxDeviation = Math.max(...times) - Math.min(...times)
      expect(maxDeviation).toBeLessThan(avgTime * 2) // No more than 2x deviation
    })
  })
})
