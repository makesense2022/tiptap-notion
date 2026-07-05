import { nanoid } from 'nanoid'
import type { Block } from '../Editor/types'

function createEmptyBlock(): Block {
  return {
    id: nanoid(8),
    type: 'paragraph',
    content: { type: 'doc', content: [{ type: 'paragraph' }] },
  }
}

/**
 * Convert a TipTap/ProseMirror doc JSON to the Block[] format used by our Editor.
 * - Filters out empty paragraphs
 * - Falls back to a single empty block when invalid/empty
 */
export function docToBlocks(doc: any): Block[] {
  try {
    if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content)) {
      return [createEmptyBlock()]
    }
    const isEmptyParagraph = (node: any) => {
      if (!node || node.type !== 'paragraph') return false
      const children = Array.isArray(node.content) ? node.content : []
      if (children.length === 0) return true
      return children.every((c: any) => c?.type === 'text' && (!c.text || String(c.text).trim() === ''))
    }
    const nodes = doc.content.filter((node: any) => !isEmptyParagraph(node))
    if (!nodes.length) return [createEmptyBlock()]
    return nodes.map((node: any) => ({
      id: nanoid(8),
      type: node.type || 'paragraph',
      content: { type: 'doc', content: [node] },
    }))
  } catch {
    return [createEmptyBlock()]
  }
}