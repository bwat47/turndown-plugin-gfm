import { readFileSync } from 'node:fs'
import TurndownService from 'turndown'
import { describe, expect, it } from 'vitest'
import { gfm, tables } from '../src/index.js'
import { renderMarkdown } from './helpers/render-markdown.js'

function renderTable(html, plugin = tables) {
  const markdown = new TurndownService().use(plugin).turndown(html)
  // A raw HTML table would bypass GFM table parsing.
  expect(markdown).not.toMatch(/<table\b/i)
  const rendered = renderMarkdown(markdown).querySelectorAll('table')
  expect(rendered, `Expected one rendered GFM table:\n${markdown}`).toHaveLength(1)
  return rendered[0]
}

function renderFixture(name) {
  return renderTable(readFileSync(new URL(name, import.meta.url), 'utf8'))
}

function cellTexts(row) {
  return Array.from(row.cells, (cell) => cell.textContent.trim())
}

describe('Tables rendered as GFM', () => {
  it('renders the formatted caption as a paragraph before the table', () => {
    const markdown = new TurndownService().use(gfm).turndown(`
      <table>
        <caption><strong>Revenue</strong> (<a href="report.pdf">source</a>)</caption>
        <tr><th>Quarter</th><th>Revenue</th></tr>
        <tr><td>Q1</td><td>$10,000</td></tr>
      </table>
    `)
    const body = renderMarkdown(markdown)
    const caption = body.querySelector('p')

    expect(body.children).toHaveLength(2)
    expect(caption.querySelector('strong').textContent).toBe('Revenue')
    expect(caption.querySelector('a').getAttribute('href')).toBe('report.pdf')
    const table = body.querySelector('p + table')
    expect(table.rows).toHaveLength(2)
    expect(cellTexts(table.rows[0])).toEqual(['Quarter', 'Revenue'])
    expect(cellTexts(table.rows[1])).toEqual(['Q1', '$10,000'])
  })

  it('unwraps a layout table into formatted paragraphs', () => {
    const markdown = new TurndownService().use(gfm).turndown(`
      <table><tr><td>
        <p><a href="report.pdf">Report</a><br><strong>Summary</strong></p>
        <p><img src="chart.png" alt="Revenue"></p>
      </td></tr></table>
    `)
    const body = renderMarkdown(markdown)

    expect(body.querySelectorAll('table')).toHaveLength(0)
    expect(body.querySelectorAll('p')).toHaveLength(2)
    expect(body.querySelector('a').getAttribute('href')).toBe('report.pdf')
    expect(body.querySelector('br + strong').textContent).toBe('Summary')
    expect(body.querySelector('img').getAttribute('src')).toBe('chart.png')
  })

  it.each([
    ['without a caption', ''],
    ['with a caption', '<caption>Results</caption>']
  ])('unwraps a layout table around a data table %s', (_, caption) => {
    const markdown = new TurndownService().use(gfm).turndown(`
      <table><tr><td>
        <table>
          ${caption}
          <tr><th>H1</th><th>H2</th></tr>
          <tr><td>a</td><td>b</td></tr>
        </table>
      </td></tr></table>
    `)
    const body = renderMarkdown(markdown)
    const tables = body.querySelectorAll('table')

    expect(tables).toHaveLength(1)
    expect(tables[0].rows).toHaveLength(2)
    expect(cellTexts(tables[0].rows[0])).toEqual(['H1', 'H2'])
    expect(cellTexts(tables[0].rows[1])).toEqual(['a', 'b'])
    expect(Array.from(body.querySelectorAll('p'), (p) => p.textContent)).toEqual(
      caption ? ['Results'] : []
    )
  })

  it('renders the header and all body rows in order', () => {
    const table = renderTable(`
      <table>
        <tr><th>Name</th><th>Age</th></tr>
        <tr><td>Alice</td><td>30</td></tr>
        <tr><td>Bob</td><td>25</td></tr>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name', 'Age'])
    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([
      ['Alice', '30'],
      ['Bob', '25']
    ])
  })

  it('uses only the first row of a multi-row thead as the GFM header', () => {
    const table = renderTable(`
      <table>
        <thead>
          <tr><th>Revenue</th></tr>
          <tr><th>Quarterly</th></tr>
        </thead>
        <tbody><tr><td>$100</td></tr></tbody>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Revenue'])
    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([
      ['Quarterly'],
      ['$100']
    ])
  })

  it('preserves a second row that looks like a GFM separator', () => {
    const table = renderTable(`
      <table>
        <tr><td>Pattern</td></tr>
        <tr><td>:---:</td></tr>
        <tr><td>Other</td></tr>
      </table>
    `)

    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([
      [':---:'],
      ['Other']
    ])
  })

  it('ignores styles and scripts before the header', () => {
    const table = renderTable(`
      <table>
        <style>td { color: red }</style>
        <thead>
          <script type="application/json">{}</script>
          <tr><th>Name</th></tr>
        </thead>
        <tbody><tr><td>A</td></tr></tbody>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name'])
    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([['A']])
  })

  // The HTML parser leaves such a form as an empty element at the start of the row.
  it('ignores forms opened directly inside header and body rows', () => {
    const table = renderTable(`
      <table>
        <tr><form><th>Name</th><th>Value</th></form></tr>
        <tr><form><td>A</td><td>1</td></form></tr>
        <tr><form><td>B</td><td>2</td></form></tr>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name', 'Value'])
    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([
      ['A', '1'],
      ['B', '2']
    ])
  })

  it.each([
    ['without a thead', '', '<tr><td>Name</td></tr>'],
    ['with a thead', '<thead><tr><th>Name</th></tr></thead>', '']
  ])('skips empty rows in a table %s', (_, thead, firstRow) => {
    const table = renderTable(`
      <table>
        ${thead}
        <tbody>
          ${firstRow}
          <tr><td>A</td></tr>
          <tr></tr>
          <tr><td>B</td></tr>
        </tbody>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name'])
    expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([['A'], ['B']])
  })

  it.each([
    ['**Value**', 'Value'],
    ['**Value** | ', 'Value'],
    ['Value\\|', 'Value|']
  ])(
    'sizes the separator when a custom rule renders the last header as %s',
    (markdown, expected) => {
      const table = renderTable(
        `
      <table>
        <thead><tr><th>Name</th><th class="custom">Value</th></tr></thead>
        <tbody><tr><td>A</td><td>1</td></tr></tbody>
      </table>
    `,
        (service) => {
          service.use(tables).addRule('customHeader', {
            filter: (node) => node.nodeName === 'TH' && node.className === 'custom',
            replacement: () => ' ' + markdown
          })
        }
      )

      expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name', expected])
      expect(cellTexts(table.querySelector('tbody tr'))).toEqual(['A', '1'])
    }
  )

  it.each(['th', 'td'])(
    'counts empty first-row cells when a custom %s rule omits padding',
    (tag) => {
      const table = renderTable(
        `
      <table>
        <tr><${tag}>Name</${tag}><${tag}></${tag}></tr>
        <tr><td>A</td><td>1</td></tr>
      </table>
    `,
        (service) => {
          service.use(tables).addRule('compactCells', {
            filter: tag,
            replacement: (content) => content + '|'
          })
        }
      )

      expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name', ''])
      expect(cellTexts(table.querySelector('tbody tr'))).toEqual(['A', '1'])
    }
  )

  describe('with a custom rule that removes hidden elements', () => {
    function tablesWithoutHidden(turndownService) {
      turndownService.use(tables)
      turndownService.addRule('hidden', {
        filter: (node) => node.hasAttribute('hidden'),
        replacement: () => ''
      })
    }

    it.each(['td', 'th'])('sizes the separator without hidden %s cells in the first row', (tag) => {
      const table = renderTable(
        `
        <table>
          <tr><${tag}>Name</${tag}><${tag} hidden>ID</${tag}></tr>
          <tr><td>A</td><td hidden>1</td></tr>
        </table>
      `,
        tablesWithoutHidden
      )

      expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name'])
      expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([['A']])
    })

    it('preserves an empty leading cell after removing a hidden column', () => {
      const table = renderTable(
        `
        <table>
          <tr><th hidden>ID</th><th></th><th>Amount</th></tr>
          <tr><td hidden>1</td><td>Joe</td><td>100</td></tr>
          <tr><td hidden>2</td><td></td><td>200</td></tr>
        </table>
      `,
        tablesWithoutHidden
      )

      expect(cellTexts(table.querySelector('thead tr'))).toEqual(['', 'Amount'])
      expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([
        ['Joe', '100'],
        ['', '200']
      ])
    })

    it('skips a hidden thead', () => {
      const table = renderTable(
        `
        <table>
          <thead hidden><tr><th>X</th><th>Y</th></tr></thead>
          <tbody>
            <tr><td>Name</td><td>Value</td></tr>
            <tr><td>A</td><td>1</td></tr>
          </tbody>
        </table>
      `,
        tablesWithoutHidden
      )

      expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Name', 'Value'])
      expect(Array.from(table.querySelectorAll('tbody tr'), cellTexts)).toEqual([['A', '1']])
    })
  })

  it('keeps a literal pipe in the first row of a headerless table', () => {
    const table = renderTable(`
      <table>
        <tr><td>A|B</td><td>C</td></tr>
        <tr><td>D</td><td>E</td></tr>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['A|B', 'C'])
    expect(cellTexts(table.querySelector('tbody tr'))).toEqual(['D', 'E'])
  })

  it('preserves consecutive pipes and the following cell', () => {
    const table = renderTable(`
      <table>
        <tr><th>Expression</th><th>Result</th></tr>
        <tr><td>A || B</td><td>True</td></tr>
      </table>
    `)

    expect(cellTexts(table.querySelector('tbody tr'))).toEqual(['A || B', 'True'])
  })

  it('keeps pipes inside inline code', () => {
    const table = renderTable(`
      <table>
        <tr><th>Command</th><th>Description</th></tr>
        <tr><td><code>ls | sort</code></td><td>Sorted files</td></tr>
      </table>
    `)

    const row = table.querySelector('tbody tr')
    expect(row.cells[0].querySelector('code').textContent).toBe('ls | sort')
    expect(cellTexts(row)).toEqual(['ls | sort', 'Sorted files'])
  })

  it('preserves links, images and inline formatting in the same cell', () => {
    const table = renderTable(`
      <table>
        <tr><th>Type</th><th>Content</th></tr>
        <tr><td>Example</td><td>
          <strong>Bold</strong> <em>Italic</em>
          <a href="https://example.com">Link</a>
          <img src="image.png" alt="Example">
        </td></tr>
      </table>
    `)

    const cell = table.querySelector('tbody tr').cells[1]
    expect(cell.querySelector('strong').textContent).toBe('Bold')
    expect(cell.querySelector('em').textContent).toBe('Italic')
    const link = cell.querySelector('a')
    expect(link.textContent).toBe('Link')
    expect(link.getAttribute('href')).toBe('https://example.com')
    const image = cell.querySelector('img')
    expect(image.getAttribute('src')).toBe('image.png')
    expect(image.getAttribute('alt')).toBe('Example')
  })

  it('keeps later cells aligned after a colspan', () => {
    const table = renderTable(`
      <table>
        <tr><th colspan="2">Contact</th><th>Status</th></tr>
        <tr><td colspan="2">Alice</td><td>Active</td></tr>
      </table>
    `)

    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Contact', '', 'Status'])
    expect(cellTexts(table.querySelector('tbody tr'))).toEqual(['Alice', '', 'Active'])
  })

  it('preserves empty cells without shifting neighboring values', () => {
    const table = renderFixture('empty-cells-table.html')
    const rows = table.querySelectorAll('tbody tr')

    expect(cellTexts(rows[0])).toEqual(['Item 1', '', 'Empty value'])
    expect(cellTexts(rows[1])).toEqual(['Item 2', '', 'Whitespace only'])
    expect(cellTexts(rows[2])).toEqual(['', '123', 'Empty name'])
    expect(cellTexts(rows[3])).toEqual(['Item 3', '456', ''])
  })

  it('preserves multiline addresses and consecutive line breaks within cells', () => {
    const table = renderFixture('line-breaks-table.html')
    const rows = table.querySelectorAll('tbody tr')

    expect(rows).toHaveLength(2)
    expect(rows[0].cells[1].innerHTML).toBe('123 Main St<br>Apt 4B<br>New York, NY<br>10001')
    expect(rows[1].cells[2].innerHTML).toBe('Short desc<br><br>With empty line')
  })

  it('keeps both list items in the learning outcomes cell', () => {
    const table = renderFixture('list-in-cell-table.html')
    const rows = table.querySelectorAll('tbody tr')

    expect(rows).toHaveLength(1)
    expect(rows[0].cells[0].textContent).toBe('Learning outcomes:')
    expect(rows[0].cells[1].textContent).toMatch(/Item one.*Item two/)
    expect(rows[0].cells[1].querySelectorAll('br')).toHaveLength(1)
  })

  it('preserves the final column before and after an oversized spacer row', () => {
    const table = renderFixture('wide-body-colspan-table.html')
    expect(cellTexts(table.querySelector('thead tr'))).toEqual(['Gear', 'Type', 'Effect'])

    const rows = Array.from(table.querySelectorAll('tbody tr'), cellTexts)
    const gear = rows.filter((row) => row[0].includes('Grandmaster'))
    expect(gear.map((row) => row[1])).toEqual(['Armor', 'Armor', 'Steel Sword'])
    for (const row of gear) {
      expect(row[2]).toContain('Three pieces:')
      expect(row[2]).toContain('Six pieces:')
    }
    expect(gear[2][0]).toContain('Grandmaster Ursine Steel Sword')
  })

  it('keeps paragraphs before and after the table separate from it', () => {
    const table = renderTable(`
      <p>Before</p>
      <table>
        <tr><th>Name</th><th>Age</th></tr>
        <tr><td>Alice</td><td>30</td></tr>
      </table>
      <p>After</p>
    `)

    expect(Array.from(table.parentNode.children, (node) => node.nodeName)).toEqual([
      'P',
      'TABLE',
      'P'
    ])
    expect(table.previousElementSibling.textContent).toBe('Before')
    expect(table.nextElementSibling.textContent).toBe('After')
    expect(Array.from(table.rows, cellTexts)).toEqual([
      ['Name', 'Age'],
      ['Alice', '30']
    ])
  })

  it('renders strikethrough inside a cell with the full GFM plugin', () => {
    const table = renderTable(
      `
      <table>
        <tr><th>Item</th><th>Price</th></tr>
        <tr><td>Book</td><td><del>$20</del> $15</td></tr>
      </table>
    `,
      gfm
    )

    const row = table.querySelector('tbody tr')
    expect(cellTexts(row)).toEqual(['Book', '$20 $15'])
    expect(row.cells[1].querySelector('del').textContent).toBe('$20')
  })
})
