import { Node, mergeAttributes } from '@tiptap/core'
import katex from 'katex'

export interface MathNodeOptions {
  HTMLAttributes: Record<string, any>
}

// A minimal math node that matches your JSON: { type: 'mathNode', attrs: { latex: string, displayMode: boolean } }
const MathNode = Node.create<MathNodeOptions>({
  name: 'mathNode',

  group: 'block',
  inline: false,
  atom: true,
  selectable: true,
  isolating: true,
  defining: true,

  addOptions() {
    return {
      HTMLAttributes: {},
    }
  },

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: element => element.getAttribute('data-latex') || '',
        renderHTML: attributes => ({ 'data-latex': attributes.latex }),
      },
      displayMode: {
        default: true,
        parseHTML: element => element.getAttribute('data-display') === 'true',
        renderHTML: attributes => ({ 'data-display': String(Boolean(attributes.displayMode)) }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-type="mathNode"]',
      },
      {
        tag: 'span[data-type="mathNode"]', // legacy inline representation
      },
    ]
  },

  renderHTML({ HTMLAttributes, node }) {
    const attrs = mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
      'data-type': 'mathNode',
      class: node.attrs.displayMode ? 'math-node block' : 'math-node inline',
    })
    // Do not render plain LaTeX text to avoid duplication when the NodeView mounts.
    // The NodeView will render KaTeX on the client.
    return ['div', attrs]
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('div')
      dom.className = node.attrs.displayMode ? 'math-node block' : 'math-node inline'
      dom.setAttribute('data-type', 'mathNode')

      const render = () => {
        dom.className = node.attrs.displayMode ? 'math-node block' : 'math-node inline'
        dom.setAttribute('data-latex', node.attrs.latex)
        dom.setAttribute('data-display', String(node.attrs.displayMode))
        dom.textContent = ''
        try {
          katex.render(node.attrs.latex, dom, { displayMode: node.attrs.displayMode, throwOnError: false })
        } catch (e) {
          dom.textContent = node.attrs.latex
        }
      }

      const onDblClick = () => {
        if (!editor.isEditable) return
        const pos = typeof getPos === 'function' ? getPos() : null
        if (typeof pos !== 'number') return
        const evt = new CustomEvent('tiptap-math-open', {
          detail: { editor, pos, attrs: { latex: node.attrs.latex, displayMode: node.attrs.displayMode } },
        })
        window.dispatchEvent(evt)
      }

      dom.addEventListener('dblclick', onDblClick)
      render()

      return {
        dom,
        ignoreMutation: () => true,
        update: (updatedNode) => {
          if (updatedNode.type.name !== 'mathNode') return false
          // re-render when attributes change
          // assign local reference for render closure
          // @ts-ignore
          node = updatedNode
          render()
          return true
        },
        destroy: () => {
          dom.removeEventListener('dblclick', onDblClick)
        },
      }
    }
  },
})

export default MathNode
