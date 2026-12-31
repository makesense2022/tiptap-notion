import { useEditorText } from './locale'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { Block } from './types'
import DragHandle from './DragHandle'
import Link from '@tiptap/extension-link'
import ResizableImage from './extensions/ResizableImage'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableHeader } from '@tiptap/extension-table-header'
import { TableCell } from '@tiptap/extension-table-cell'
import MathNode from './extensions/MathNode'
import MarkdownImage from './extensions/MarkdownImage'
import MathEditorModal from './MathEditorModal'
import SlashMenu from './SlashMenu'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import { TextStyle } from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Term from './extensions/Term'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { createLowlight } from 'lowlight'
// Register a sensible set of languages for highlighting
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import python from 'highlight.js/lib/languages/python'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import markdown from 'highlight.js/lib/languages/markdown'
import plaintext from 'highlight.js/lib/languages/plaintext'

const lowlight = createLowlight()
let lowlightRegistered = false
function ensureLowlight() {
  if (lowlightRegistered) return
  try {
    lowlight.register('javascript', javascript)
    lowlight.register('js', javascript)
    lowlight.register('typescript', typescript)
    lowlight.register('ts', typescript)
    lowlight.register('python', python)
    lowlight.register('py', python)
    lowlight.register('json', json)
    lowlight.register('bash', bash)
    lowlight.register('sh', bash)
    lowlight.register('shell', bash)
    lowlight.register('markdown', markdown)
    lowlight.register('md', markdown)
    lowlight.register('plaintext', plaintext)
    lowlight.register('text', plaintext)
  } catch {}
  lowlightRegistered = true
}

// 将外部可能出现的 Markdown 风格 mark 名转换回 TipTap schema 使用的 mark 名
// strong -> bold, em -> italic，其它保持不变；纯函数不修改入参
function sanitizeMarksForTipTap(node: any): any {
  if (!node || typeof node !== 'object') return node
  const nextMarks = Array.isArray(node.marks)
    ? node.marks.map((m: any) => {
        let t = m?.type
        if (t === 'strong') t = 'bold'
        if (t === 'em') t = 'italic'
        return { ...m, type: t }
      })
    : undefined
  const nextContent = Array.isArray(node.content)
    ? node.content.map(sanitizeMarksForTipTap)
    : undefined
  return {
    ...node,
    ...(nextMarks ? { marks: nextMarks } : {}),
    ...(nextContent ? { content: nextContent } : {}),
  }
}

// 将 Doc JSON 中“仅包含一条 Markdown 图片行的段落”规范化为 image 节点（用于程序写入/回显场景）
function normalizeMarkdownImagesInDoc(doc: any): any {
  if (!doc || typeof doc !== 'object') return doc
  if (doc.type !== 'doc' || !Array.isArray(doc.content)) return doc

  const IMG_MD_RE = /^!\[([^\]]*)\]\((https?:[^\s)]+)(?:\s+"([^"]*)")?\)$/

  const mapTopLevel = (node: any): any => {
    if (!node || typeof node !== 'object') return node
    // 仅处理“整段就是一条图片 Markdown 文本”的段落
    if (node.type === 'paragraph' && Array.isArray(node.content) && node.content.length === 1) {
      const only = node.content[0]
      if (only && only.type === 'text' && typeof only.text === 'string') {
        const raw = String(only.text).trim()
        const m = raw.match(IMG_MD_RE)
        if (m && m[0] === raw) {
          const alt = m[1] || ''
          const src = m[2]
          const title = m[3]
          return {
            type: 'image',
            attrs: title ? { src, alt, title } : { src, alt },
          }
        }
      }
    }
    // 默认返回原节点
    return node
  }

  const next = {
    ...doc,
    content: doc.content.map(mapTopLevel),
  }

  return next
}

function normalizeMathBlocksInDoc(doc: any): any {
  if (!doc || typeof doc !== 'object') return doc
  if (doc.type !== 'doc' || !Array.isArray(doc.content)) return doc

  const convertParagraph = (node: any): any => {
    if (!node || typeof node !== 'object') return node
    if (node.type === 'paragraph' && Array.isArray(node.content) && node.content.length === 1) {
      const only = node.content[0]
      if (only && only.type === 'mathNode') {
        return {
          type: 'mathNode',
          attrs: {
            ...(only.attrs || {}),
            displayMode: true,
          },
        }
      }
    }
    return node
  }

  return {
    ...doc,
    content: doc.content.map(convertParagraph),
  }
}

// 统一入口：先清洗 mark 名，再把 Markdown 图片段落转为 image 节点
function normalizeDocForTipTap(input: any): any {
  const sanitized = sanitizeMarksForTipTap(input)
  const withImages = normalizeMarkdownImagesInDoc(sanitized)
  return normalizeMathBlocksInDoc(withImages)
}

interface EditableBlockProps {
  block: Block
  index: number
  readOnly?: boolean
  onChangeBlock: (index: number, next: Block) => void
  onOpenMenu: (index: number, e: React.MouseEvent<HTMLButtonElement>) => void
  onDragStart: (index: number, e: React.DragEvent<HTMLButtonElement>) => void
  onDragEnd: (e: React.DragEvent<HTMLButtonElement>) => void
  outerProps?: React.HTMLAttributes<HTMLDivElement>
  autoFocus?: boolean
}

const EditableBlock: React.FC<EditableBlockProps> = ({
  block,
  index,
  readOnly,
  onChangeBlock,
  onOpenMenu,
  onDragStart,
  onDragEnd,
  outerProps,
  autoFocus,
}) => {
  const [slash, setSlash] = useState<{ visible: boolean; x: number; y: number }>({ visible: false, x: 0, y: 0 })
  const editorText = useEditorText()
  const placeholder = editorText('输入/唤起菜单')
  const placeholderRef = useRef(placeholder)
  placeholderRef.current = placeholder
  const extensions = useMemo(() => {
    ensureLowlight()
    return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      // 禁用尾随空段落，避免每个块末尾自动插入一个空段落
      trailingNode: false as any,
      codeBlock: false, // use CodeBlockLowlight instead
    }),
    CodeBlockLowlight.configure({
      lowlight,
      defaultLanguage: 'plaintext',
    }),
    Link.configure({
      autolink: true,
      openOnClick: true,
      protocols: ['http', 'https', 'mailto'],
      linkOnPaste: true,
    }),
    // inline marks
    Underline,
    Highlight,
    TextStyle,
    Color,
    Term,
    ResizableImage.configure({ inline: false, allowBase64: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    MathNode,
    MarkdownImage,
    Placeholder.configure({
      placeholder: ({ node }: any) => (
        node?.type?.name === 'paragraph' || node?.type?.name === 'heading'
      ) ? placeholderRef.current : '',
      showOnlyWhenEditable: true,
      includeChildren: true,
    }),
  ]}, [])

  const composingRef = useRef(false)

  const editor = useEditor({
    extensions: extensions as any,
    content: normalizeDocForTipTap(block.content),
    editable: !readOnly,
    editorProps: {
      attributes: { class: 'tiptap-content' },
      handleKeyDown: (_view: any, event: any) => {
        const ke = event as KeyboardEvent
        // IME 输入法合成阶段不拦截，避免回车确认时被误判
        // e.g. 中文拼音输入，按 Enter 确认候选不应触发我们自定义逻辑
        // 参考: https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/isComposing
        if (composingRef.current || (ke as any).isComposing || ke.key === 'Process') return false

        // Open math editor for selected math node via Cmd/Ctrl+Shift+M
        const isMod = ke.metaKey || ke.ctrlKey
        // Ctrl/Cmd + A -> 仅全选当前块内容（避免全页全选）
        if (isMod && !(event as KeyboardEvent).shiftKey && (event as KeyboardEvent).key.toLowerCase() === 'a') {
          try {
            ;(editor as any).chain().focus().selectAll().run()
            event.preventDefault()
            return true
          } catch {}
        }
        if (isMod && (event as KeyboardEvent).shiftKey && (event as KeyboardEvent).key.toLowerCase() === 'm') {
          const sel: any = (editor as any)?.state?.selection
          if (sel && sel.node && sel.node.type && sel.node.type.name === 'mathNode') {
            const ce = new CustomEvent('tiptap-math-open', { detail: { editor, pos: sel.from, attrs: sel.node.attrs } })
            window.dispatchEvent(ce)
            event.preventDefault()
            return true
          }
        }
        // Slash menu trigger: '/', '、', '／' (全角)
        const key = ke.key
        // 仅在选择为折叠（插入点）且不处于 IME 合成时触发
        if ((key === '/' || key === '、' || key === '／')) {
          try {
            const ed: any = editor
            const view = ed?.view
            const state = ed?.state
            const sel = state?.selection
            if (!sel || !sel.empty) return false
            // 不在代码环境内触发斜杠菜单
            if (ed?.isActive?.('codeBlock') || ed?.isActive?.('code')) return false
            // 仅在段落/标题内触发（可按需放开列表等）
            if (!(ed?.isActive?.('paragraph') || ed?.isActive?.('heading'))) return false
          } catch {}
          try {
            const view = (editor as any)?.view
            const from = (editor as any)?.state?.selection?.from
            if (view && typeof from === 'number') {
              const rect = view.coordsAtPos(from)
              setSlash({ visible: true, x: rect.left, y: rect.bottom + 6 })
              ;(event as KeyboardEvent).preventDefault()
              return true
            }
          } catch {}
        }
        // 在行首按 Backspace（方案B）：仅当“当前块为空”时删除该块；否则交给 TipTap 原生行为
        const isSimpleDeleteKey =
          (ke.key === 'Backspace' || ke.key === 'Delete') &&
          !ke.shiftKey &&
          !ke.altKey &&
          !ke.metaKey &&
          !ke.ctrlKey

        if (isSimpleDeleteKey) {
          try {
            const ed: any = editor
            const state = ed?.state
            const sel = state?.selection
            if (sel && sel.node && sel.node.type && sel.node.type.name === 'mathNode') {
              const ev = new CustomEvent('tiptap-delete-block', { detail: { index } })
              window.dispatchEvent(ev)
              event.preventDefault()
              return true
            }
          } catch {}
        }

        if (ke.key === 'Backspace' && !ke.shiftKey && !ke.altKey && !ke.metaKey && !ke.ctrlKey) {
          try {
            const ed: any = editor
            const state = ed?.state
            const sel = state?.selection
            const atStart = !!ed?.view?.endOfTextblock?.('backward')
            if (sel && sel.empty && atStart) {
              const empty = !((ed?.getText?.() || '').trim())
              if (empty) {
                const ev = new CustomEvent('tiptap-delete-block', { detail: { index } })
                window.dispatchEvent(ev)
                event.preventDefault()
                return true
              }
              return false
            }
          } catch {}
        }
        // 在“标题尾部”或“普通段落尾部（且不在列表/代码块/表格内）”按 Enter：插入一个新的块
        // Shift+Enter 仍为软换行；列表/代码块/表格保留原生行为。
        if (ke.key === 'Enter' && !ke.shiftKey && !ke.altKey && !ke.metaKey && !ke.ctrlKey) {
          try {
            const ed: any = editor
            const state = ed?.state
            const sel = state?.selection
            const inHeading = ed?.isActive?.('heading')
            const inParagraph = ed?.isActive?.('paragraph')
            const inList = ed?.isActive?.('listItem') || ed?.isActive?.('bulletList') || ed?.isActive?.('orderedList')
            const inCode = ed?.isActive?.('codeBlock')
            const inTable = ed?.isActive?.('table')
            const atEnd = !!ed?.view?.endOfTextblock?.('forward')
            const isEmptyPara = inParagraph && ((ed?.getText?.() || '').trim().length === 0)
            if (sel && sel.empty && (atEnd || isEmptyPara) && (inHeading || (inParagraph && !inList && !inCode && !inTable))) {
              // 先 blur 当前块，避免焦点留在旧块
              try { ed.commands.blur?.() } catch {}
              try { ed.view?.dom?.blur?.() } catch {}
              // 请求父级在当前块下方插入新块
              const ev = new CustomEvent('tiptap-insert-below', { detail: { index } })
              window.dispatchEvent(ev)
              event.preventDefault()
              return true
            }
          } catch {}
        }
        return false
      },
      handleDOMEvents: {
        compositionstart: () => {
          composingRef.current = true
          return false
        },
        compositionend: () => {
          composingRef.current = false
          return false
        },
      },
      handlePaste: (_view: any, event: any) => {
        const items: DataTransferItemList | undefined = event.clipboardData?.items
        if (!items) return false
        for (const item of Array.from(items)) {
          if (item.type && item.type.startsWith('image/')) {
            const file: File | null = item.getAsFile()
            if (file) {
              event.preventDefault()
              const reader = new FileReader()
              reader.onload = () => {
                editor?.commands.setImage({ src: String(reader.result) })
              }
              reader.readAsDataURL(file)
              return true
            }
          }
        }
        const plain = event.clipboardData?.getData('text/plain') || ''
        const md = plain.trim()
        const re = /!\[([^\]]*)\]\((https?:[^\s)]+)(?:\s+"([^"]*)")?\)/
        const m = md.match(re)
        if (m && m[0] === md) {
          event.preventDefault()
          const alt = m[1] || ''
          const src = m[2]
          const title = m[3]
          editor?.commands.setImage(title ? { src, alt, title } : { src, alt })
          return true
        }
        return false
      },
      handleDrop: (_view: any, event: any) => {
        // Intercept internal block drag drops to prevent inserting the index as text
        try {
          const types: string[] = Array.from(event?.dataTransfer?.types || [])
          if (types.includes('application/x-tiptap-block')) {
            event.preventDefault()
            return true
          }
        } catch {}
        const list: FileList | undefined = event?.dataTransfer?.files
        if (!list || list.length === 0) return false
        const files: File[] = Array.from(list)
        const image: File | undefined = files.find((f: File) => f.type?.startsWith('image/'))
        if (!image) return false
        event.preventDefault()
        const reader = new FileReader()
        reader.onload = () => {
          editor?.commands.setImage({ src: String(reader.result) })
        }
        reader.readAsDataURL(image as Blob)
        return true
      },
    },
    onUpdate: ({ editor }: any) => {
      const json = editor.getJSON()
      // infer top node type for block.type
      const first = (json.content && json.content[0]) || { type: 'paragraph' }
      const next: Block = {
        ...block,
        type: first.type || 'paragraph',
        content: json,
      }
      onChangeBlock(index, next)
    },
  } as any, [readOnly])

  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.view.updateState(editor.state)
  }, [editor, placeholder])

  // 自动聚焦到该块（用于标题回车后聚焦到新增块）
  useEffect(() => {
    if (!autoFocus || !editor) return
    let tries = 0
    const focusLater = () => {
      tries++
      try {
        ;(editor as any).chain().focus('end').run()
      } catch {
        (editor as any)?.commands?.focus?.()
      }
      if (tries < 3) requestAnimationFrame(focusLater)
    }
    requestAnimationFrame(focusLater)
  }, [autoFocus, editor])

  // Listen to block transform commands emitted from BlockMenu (via window event)
  useEffect(() => {
    const onTransform = (e: Event) => {
      const { index: target, kind, level } = (e as CustomEvent<any>).detail || {}
      if (target !== index || !editor) return
      const chain: any = (editor as any).chain().focus()
      switch (kind) {
        case 'paragraph':
          chain.setParagraph().run(); break
        case 'heading':
          chain.setHeading({ level: level || 1 }).run(); break
        case 'bulletList':
          chain.toggleBulletList().run(); break
        case 'orderedList':
          chain.toggleOrderedList().run(); break
        case 'blockquote':
          chain.toggleBlockquote().run(); break
        case 'codeBlock':
          chain.toggleCodeBlock().run(); break
        default:
          break
      }
    }
    window.addEventListener('tiptap-block-transform', onTransform as EventListener)
    return () => window.removeEventListener('tiptap-block-transform', onTransform as EventListener)
  }, [editor, index])

  // If external content changes (e.g. reorder, duplicate), ensure editor reflects
  useEffect(() => {
    if (!editor) return
    const current = editor.getJSON()
    // naive structural check: if JSON string differs, update content
    const a = JSON.stringify(current)
    const sanitized = normalizeDocForTipTap(block.content)
    const b = JSON.stringify(sanitized)
    if (a !== b) {
      editor.commands.setContent(sanitized, { emitUpdate: false })
    }
  }, [block.content, editor])

  return (
    <div {...outerProps}>
      <div className="block">
        {!readOnly && (
          <DragHandle
            onClick={(e) => {
              try { (editor as any).chain().focus().selectAll().run() } catch {}
              onOpenMenu(index, e)
            }}
            onDragStart={(e) => {
              // Avoid inserting numeric payload into the editor when dropped.
              // Put index into a custom MIME type instead, and leave text/plain empty.
              e.dataTransfer?.setData('text/plain', '')
              try { e.dataTransfer?.setData('application/x-tiptap-block', String(index)) } catch {}
              e.dataTransfer!.effectAllowed = 'move'
              onDragStart(index, e)
            }}
            onDragEnd={onDragEnd}
          />
        )}
        <div className="block-editor">
          {editor && !readOnly && (editor as any).isActive?.('codeBlock') && (
            <div className="code-toolbar">
              <select
                className="code-lang-select"
                value={String(((editor as any).getAttributes?.('codeBlock')?.language) || 'plaintext')}
                onChange={(e) => {
                  const lang = e.target.value || 'plaintext'
                  ;(editor as any).chain().focus().updateAttributes('codeBlock', { language: lang }).run()
                }}
              >
                {['plaintext','javascript','typescript','python','json','bash','markdown'].map(l => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          )}
          <EditorContent editor={editor} />
          {/* Math editor modal listens to double-click events and opens when this editor dispatches */}
          <MathEditorModal editor={editor as any} />
          <SlashMenu
            editor={editor as any}
            visible={slash.visible}
            x={slash.x}
            y={slash.y}
            onClose={() => setSlash((s) => ({ ...s, visible: false }))}
          />
        </div>
      </div>
    </div>
  )
}

export default EditableBlock
