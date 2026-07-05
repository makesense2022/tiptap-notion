import React, { useMemo, useState } from 'react'
import Editor from './Editor'
import type { Block } from './Editor/types'
import { markdownJsonData } from './data/markdownData'
import { nanoid } from 'nanoid'

function createHeading(text: string, level = 1) {
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level },
        content: [{ type: 'text', text }],
      },
    ],
  }
}

function createParagraph(text: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: text ? [{ type: 'text', text }] : undefined,
      },
    ],
  }
}

function docToBlocks(doc: any): Block[] {
  if (!doc || doc.type !== 'doc' || !Array.isArray(doc.content)) {
    return [
      { id: nanoid(8), type: 'heading', content: createHeading('Notion 风格 Markdown 编辑器', 1) },
      { id: nanoid(8), type: 'paragraph', content: createParagraph('未检测到有效的文档 JSON，以下为占位示例。') },
    ]
  }
  const isEmptyParagraph = (node: any) => {
    if (!node || node.type !== 'paragraph') return false
    const children = Array.isArray(node.content) ? node.content : []
    if (children.length === 0) return true
    return children.every((c: any) => c?.type === 'text' && (!c.text || String(c.text).trim() === ''))
  }

  const nodes = doc.content.filter((node: any) => !isEmptyParagraph(node))

  return nodes.map((node: any) => ({
    id: nanoid(8),
    type: node.type || 'paragraph',
    content: { type: 'doc', content: [node] },
  }))
}

const App: React.FC = () => {
  const initialBlocks = useMemo<Block[]>(() => docToBlocks(markdownJsonData as any), [])

  const [blocks, setBlocks] = useState<Block[]>(initialBlocks)
  const [readOnly, setReadOnly] = useState(false)

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <p className="eyebrow">React package demo</p>
          <h1>Tiptap Editor</h1>
        </div>
        <div className="toolbar">
          <label className="toggle">
            <input type="checkbox" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} />
            <span>只读模式</span>
          </label>
        </div>
      </header>

      <main className="demo-shell">
        <aside className="demo-sidebar" aria-label="Demo details">
          <div>
            <span className="status-dot" />
            <span>Live demo</span>
          </div>
          <dl>
            <div>
              <dt>Blocks</dt>
              <dd>{blocks.length}</dd>
            </div>
            <div>
              <dt>Mode</dt>
              <dd>{readOnly ? 'Read only' : 'Editable'}</dd>
            </div>
            <div>
              <dt>Package</dt>
              <dd>@makesense2022/tiptap-editor</dd>
            </div>
          </dl>
        </aside>

        <section className="editor-surface" aria-label="Tiptap editor demo">
          <Editor value={blocks} onChange={setBlocks} readOnly={readOnly} />
        </section>
      </main>
    </div>
  )
}

export default App
