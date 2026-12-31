import domino from '@mixmark-io/domino'
import { micromark } from 'micromark'
import { gfm, gfmHtml } from 'micromark-extension-gfm'

export function renderMarkdown(markdown) {
  const html = micromark(markdown, {
    extensions: [gfm()],
    htmlExtensions: [gfmHtml()],
    // Only render trusted test inputs. Table cells use inline HTML for <br>.
    allowDangerousHtml: true
  })

  return domino.createDocument(html).body
}
