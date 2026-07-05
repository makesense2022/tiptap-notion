import { Mark, mergeAttributes } from '@tiptap/core'

export interface TermOptions {
  HTMLAttributes: Record<string, any>
}

const Term = Mark.create<TermOptions>({
  name: 'term',

  addOptions() {
    return {
      HTMLAttributes: { class: 'term' },
    }
  },

  parseHTML() {
    return [
      { tag: 'span[data-term="true"]' },
      { tag: 'span.term' },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ 'data-term': 'true' }, this.options.HTMLAttributes, HTMLAttributes), 0]
  },
})

export default Term
