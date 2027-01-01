export default function taskListItems(turndownService) {
  turndownService.addRule('taskListItems', {
    filter: function (node) {
      if (node.nodeName !== 'INPUT' || node.type !== 'checkbox') return false

      const parent = node.parentNode
      if (parent.nodeName === 'LI') return true

      // Turndown removes comments and leading block whitespace before applying rules.
      return (
        (parent.nodeName === 'P' || parent.nodeName === 'DIV') &&
        parent.parentNode?.nodeName === 'LI' &&
        !parent.previousSibling &&
        !node.previousSibling
      )
    },
    replacement: function (content, node) {
      return (node.checked ? '[x]' : '[ ]') + ' '
    }
  })
}
