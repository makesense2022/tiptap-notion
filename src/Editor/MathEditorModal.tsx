import { useEditorText } from './locale'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import katex from 'katex'
import type { Editor } from '@tiptap/core'

interface Props {
  editor: Editor | null
}

const symbols: Array<{ label: string; insert: string; cursorOffset?: number }> = [
  { label: 'α', insert: '\\alpha' },
  { label: 'β', insert: '\\beta' },
  { label: 'γ', insert: '\\gamma' },
  { label: '×', insert: '\\times' },
  { label: '÷', insert: '\\div' },
  { label: '±', insert: '\\pm' },
  { label: '√', insert: '\\sqrt{}', cursorOffset: 6 },
  { label: '分数', insert: '\\frac{}{}', cursorOffset: 6 },
  { label: '上标', insert: '^{ }', cursorOffset: 2 },
  { label: '下标', insert: '_{ }', cursorOffset: 2 },
  { label: '积分', insert: '\\int' },
  { label: '求和', insert: '\\sum' },
  { label: '极限', insert: '\\lim' },
]

const MathEditorModal: React.FC<Props> = ({ editor }) => {
  const t = useEditorText()
  const [open, setOpen] = useState(false)
  const [latex, setLatex] = useState('')
  const [displayMode, setDisplayMode] = useState(true)
  const [pos, setPos] = useState<number | null>(null)
  const [sourceEditor, setSourceEditor] = useState<Editor | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ editor: Editor; pos: number; attrs: { latex: string; displayMode: boolean } }>
      const detail = ce.detail
      if (!detail) return
      if (!editor || detail.editor !== editor) return
      setSourceEditor(detail.editor)
      setPos(detail.pos)
      setLatex(detail.attrs.latex || '')
      setDisplayMode(!!detail.attrs.displayMode)
      setOpen(true)
      setTimeout(() => textareaRef.current?.focus(), 0)
    }
    window.addEventListener('tiptap-math-open', handler as EventListener)
    return () => window.removeEventListener('tiptap-math-open', handler as EventListener)
  }, [editor])

  useEffect(() => {
    if (!open || !previewRef.current) return
    try {
      katex.render(latex, previewRef.current, { displayMode, throwOnError: false })
    } catch {
      previewRef.current.textContent = latex
    }
  }, [open, latex, displayMode])

  // Lock background scroll and close on ESC while modal is open
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onEsc)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onEsc)
    }
  }, [open])

  const insert = (snippet: string, cursorOffset?: number) => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart ?? latex.length
    const end = el.selectionEnd ?? start
    const next = latex.slice(0, start) + snippet + latex.slice(end)
    setLatex(next)
    const caret = start + (cursorOffset ?? snippet.length)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(caret, caret)
    })
  }

  const onConfirm = () => {
    if (sourceEditor && typeof pos === 'number') {
      const { state, dispatch } = sourceEditor.view
      const tr = state.tr.setNodeMarkup(pos, undefined, { latex, displayMode })
      dispatch(tr)
    }
    setOpen(false)
  }

  const onCancel = () => setOpen(false)

  if (!open) return null

  return (
    <div className="modal-backdrop">
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div>{t('公式编辑器')}</div>
          <button className="modal-close" onClick={onCancel}>×</button>
        </div>
        <div className="modal-toolbar">
          {symbols.map((s, i) => (
            <button key={i} className="symbol-btn" onClick={() => insert(s.insert, s.cursorOffset)}>{t(s.label)}</button>
          ))}
          <label className="display-toggle">
            <input type="checkbox" checked={displayMode} onChange={(e) => setDisplayMode(e.target.checked)} /> {t('块级显示')}
          </label>
        </div>
        <div className="modal-content">
          <textarea
            ref={textareaRef}
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
            placeholder={t('输入 TeX 公式')}
          />
          <div className="modal-preview">
            <div ref={previewRef} />
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={onCancel}>{t('取消')}</button>
          <button className="btn primary" onClick={onConfirm}>{t('确认')}</button>
        </div>
      </div>
    </div>
  )
}

export default MathEditorModal
