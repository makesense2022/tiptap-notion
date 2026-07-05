import { Extension, InputRule, PasteRule } from '@tiptap/core'

const IMG_MD_RE = /!\[([^\]]*)\]\((https?:[^\s)]+)(?:\s+"([^"]*)")?\)$/

const MarkdownImage = Extension.create({
  name: 'markdownImage',

  addInputRules() {
    return [
      new InputRule({
        find: IMG_MD_RE,
        handler: ({ state, range, match }) => {
          const [, alt = '', src = '', title] = match
          if (!src) return
          const { tr, schema } = state
          const image = schema.nodes.image
          if (!image) return
          const node = image.create(title ? { src, alt, title } : { src, alt })
          tr.replaceWith(range.from, range.to, node)
        },
      }),
    ]
  },

  addPasteRules() {
    // Convert any occurrences of Markdown image syntax within pasted text
    const FIND_GLOBAL = /!\[([^\]]*)\]\((https?:[^\s)]+)(?:\s+"([^"]*)")?\)/g
    return [
      new PasteRule({
        find: FIND_GLOBAL,
        handler: ({ state, range, match }) => {
          const [, alt = '', src = '', title] = match
          if (!src) return
          const { tr, schema } = state
          const image = schema.nodes.image
          if (!image) return
          const node = image.create(title ? { src, alt, title } : { src, alt })
          tr.replaceWith(range.from, range.to, node)
        },
      }),
    ]
  },
})

export default MarkdownImage
