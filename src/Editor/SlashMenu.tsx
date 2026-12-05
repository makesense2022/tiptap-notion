import { useEditorText } from './locale'
import React, { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react'
import type { Editor } from '@tiptap/core'

export interface SlashItem {
  id: string
  title: string
  keywords?: string[]
  hint?: string
  run: (editor: Editor) => void
}

const defaultItems: SlashItem[] = [
  { id: 'paragraph', title: '文本（段落）', keywords: ['wenben', 'wb', 'text', 'p'], run: (e) => (e as any).chain().focus().setParagraph().run() },
  { id: 'h1', title: '标题1', keywords: ['biaoti', 'bt', 'h1', 'title'], run: (e) => (e as any).chain().focus().setHeading({ level: 1 }).run() },
  { id: 'h2', title: '标题2', keywords: ['biaoti2', 'bt2', 'h2'], run: (e) => (e as any).chain().focus().setHeading({ level: 2 }).run() },
  { id: 'h3', title: '标题3', keywords: ['biaoti3', 'bt3', 'h3'], run: (e) => (e as any).chain().focus().setHeading({ level: 3 }).run() },
  { id: 'bullet', title: '无序列表', keywords: ['wuxu', 'wxlb', 'ul'], run: (e) => (e as any).chain().focus().toggleBulletList().run() },
  { id: 'ordered', title: '有序列表', keywords: ['youxu', 'yxlb', 'ol'], run: (e) => (e as any).chain().focus().toggleOrderedList().run() },
  { id: 'quote', title: '引用', keywords: ['yinyong', 'yy', 'blockquote'], run: (e) => (e as any).chain().focus().toggleBlockquote().run() },
  { id: 'code', title: '代码块', keywords: ['daima', 'dmk', 'code', '```'], run: (e) => (e as any).chain().focus().toggleCodeBlock().run() },
  { id: 'hr', title: '分割线', keywords: ['fengexian', 'fgx', 'hr', '---', 'divider'], run: (e) => (e as any).chain().focus().setHorizontalRule().run() },
]

interface SlashMenuProps {
  editor: Editor | null
  visible: boolean
  x: number
  y: number
  onClose: () => void
}

const SlashMenu: React.FC<SlashMenuProps> = ({ editor, visible, x, y, onClose }) => {
  const t = useEditorText()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x, top: y })
  const [baseHeight, setBaseHeight] = useState<number | null>(null)

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return defaultItems
    return defaultItems.filter(it => {
      const inTitle = [it.title, t(it.title)].some((label) => label.toLowerCase().includes(q))
      const inKeywords = (it.keywords || []).some(k => k.toLowerCase().startsWith(q))
      return inTitle || inKeywords
    })
  }, [query, t])

  useEffect(() => {
    if (!visible) return
    setQuery('')
    setActive(0)
    setBaseHeight(null)
  }, [visible])

  // 确保菜单出现后立刻聚焦输入框（同步于布局阶段，避免首键丢失输入法合成）
  useLayoutEffect(() => {
    if (!visible) return
    inputRef.current?.focus()
  }, [visible])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!visible) return
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return onClose() }
      if (e.key === 'ArrowDown') {
        e.preventDefault(); e.stopPropagation()
        setActive((i) => Math.min(i + 1, Math.max(0, items.length - 1)))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault(); e.stopPropagation()
        setActive((i) => Math.max(i - 1, 0))
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault(); e.stopPropagation()
        const it = items[active]
        if (it) onPick(it)
      }
    }
    const onDown = (e: MouseEvent) => {
      if (!visible) return
      const t = e.target as Node
      if (menuRef.current && !menuRef.current.contains(t)) onClose()
    }
    // capture 阶段拦截，避免 Enter 同时被编辑器处理造成换行
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('mousedown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('mousedown', onDown)
    }
  }, [visible, onClose, items, active, query])

  // 保持在可见时输入框有焦点（有助于中文输入法合成）
  useEffect(() => {
    if (!visible) return
    if (inputRef.current && document.activeElement !== inputRef.current) {
      inputRef.current.focus()
    }
  }, [visible, query])

  // 计算/校正菜单位置，避免超出屏幕
  useEffect(() => {
    if (!visible) return
    const margin = 8
    const viewportW = window.innerWidth || document.documentElement.clientWidth
    const viewportH = window.innerHeight || document.documentElement.clientHeight

    // 先放到期望位置再测量
    setPos((prev) => (prev.left === x && prev.top === y ? prev : { left: x, top: y }))
    const rAF = requestAnimationFrame(() => {
      const el = menuRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (baseHeight == null && rect.height > 0) {
        // 仅在首次打开时锁定菜单高度，避免过滤时高度抖动
        setBaseHeight(rect.height)
      }
      let left = x
      let top = y
      // 水平防溢出
      if (left + rect.width > viewportW - margin) {
        left = Math.max(margin, viewportW - rect.width - margin)
      }
      if (left < margin) left = margin
      // 垂直方向：优先放在 y（光标下方），如果溢出底部则翻转到上方
      if (top + rect.height > viewportH - margin) {
        top = Math.max(margin, y - rect.height)
      }
      if (top < margin) top = margin
      setPos((prev) => (prev.left === left && prev.top === top ? prev : { left, top }))
    })
    return () => cancelAnimationFrame(rAF)
  }, [visible, x, y, baseHeight])

  const onPick = (it: SlashItem) => {
    if (!editor) return
    it.run(editor)
    onClose()
  }

  // 选中项变化时，自动滚动到可见区域
  useEffect(() => {
    if (!visible) return
    const el = itemRefs.current[active]
    if (el) {
      try { el.scrollIntoView({ block: 'nearest' }) } catch {}
    }
  }, [active, visible])

  if (!visible) return null

  return (
    <div
      ref={menuRef}
      className="block-menu"
      style={{ left: pos.left, top: pos.top, zIndex: 9999, height: baseHeight ?? undefined, display: 'flex', flexDirection: 'column' }}
      role="listbox"
      aria-label="Slash Menu"
      onMouseDownCapture={(e) => { e.stopPropagation(); }}
      onMouseUpCapture={(e) => { e.stopPropagation(); }}
      onMouseMove={(e) => { e.stopPropagation(); }}
      onWheel={(e) => { e.stopPropagation(); }}
      onMouseEnter={() => { /* keep open; do not set state to avoid reflow */ }}
      onMouseLeave={() => { /* keep open until explicit outside click or Escape */ }}
    >
      <div
        className="block-menu-group"
        role="group"
        aria-label="Insert Content"
        style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        // 可按需在全局样式里添加 .block-menu-group::-webkit-scrollbar { display: none; }
      >
        {items.map((it, i) => (
          <button
            key={it.id}
            ref={(el) => {
              itemRefs.current[i] = el
            }}
            className={`block-menu-item${i === active ? ' active' : ''}`}
            onMouseEnter={() => { if (i !== active) setActive(i) }}
            onClick={() => onPick(it)}
            role="menuitem"
            aria-selected={i === active}
            data-active={i === active ? 'true' : 'false'}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              padding: '8px 12px',
              borderRadius: 6,
              background: i === active ? '#eef2ff' : undefined,
              color: i === active ? '#1f2937' : undefined,
            }}
          >
            {t(it.title)}
          </button>
        ))}
        {!items.length && <div className="block-menu-item disabled">{t('无匹配项')}</div>}
      </div>
      <hr className="block-menu-divider" />
      <div className="px-2 py-1">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('筛选...')}
          className="w-full px-2 py-1 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  )
}

export default SlashMenu
