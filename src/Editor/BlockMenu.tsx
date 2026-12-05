import { useEditorText } from './locale'
import React, { useEffect, useRef, useLayoutEffect, useState } from 'react'

export type BlockMenuAction = 'delete' | 'duplicate' | 'insertAbove' | 'insertBelow'

interface BlockMenuProps {
  visible: boolean
  x: number
  y: number
  onAction: (action: BlockMenuAction) => void
  onClose: () => void
  target?: number | null
}

const BlockMenu: React.FC<BlockMenuProps> = ({ visible, x, y, onAction, onClose, target }) => {
  const t = useEditorText()
  const ref = useRef<HTMLDivElement | null>(null)
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: x, top: y })

  useEffect(() => {
    if (!visible) return

    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose()
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }

    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [visible, onClose])

  // Measure and adjust position to keep menu within viewport
  useLayoutEffect(() => {
    if (!visible) return
    setPos({ left: x, top: y })
    // Next frame after element is laid out
    const id = requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight
      const margin = 8

      let nextLeft = x
      let nextTop = y

      // Horizontal clamp
      if (rect.right > vw - margin) {
        nextLeft = Math.max(margin, vw - rect.width - margin)
      }
      if (rect.left < margin) {
        nextLeft = margin
      }

      // Vertical flip/clamp: if bottom overflow, try placing above the trigger point
      if (rect.bottom > vh - margin) {
        nextTop = Math.max(margin, y - rect.height - 12)
      }
      if (rect.top < margin) {
        nextTop = margin
      }

      setPos({ left: nextLeft, top: nextTop })
    })
    return () => cancelAnimationFrame(id)
  }, [visible, x, y])

  if (!visible) return null

  const emitTransform = (kind: string, level?: number) => {
    const evt = new CustomEvent('tiptap-block-transform', { detail: { index: target, kind, level } })
    window.dispatchEvent(evt)
    onClose()
  }

  return (
    <div
      ref={ref}
      className="block-menu"
      style={{ left: pos.left, top: pos.top }}
      role="menu"
    >
      <div className="block-menu-group" role="group" aria-label="Transform">
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('paragraph')}>{t('转为 文本')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('heading', 1)}>{t('转为 标题1')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('heading', 2)}>{t('转为 标题2')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('heading', 3)}>{t('转为 标题3')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('bulletList')}>{t('转为 无序列表')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('orderedList')}>{t('转为 有序列表')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('blockquote')}>{t('转为 引用')}</button>
        <button className="block-menu-item" role="menuitem" onClick={() => emitTransform('codeBlock')}>{t('转为 代码块')}</button>
      </div>
      <hr className="block-menu-divider" />
      <button className="block-menu-item" role="menuitem" onClick={() => onAction('insertAbove')}>{t('在上方插入一行')}</button>
      <button className="block-menu-item" role="menuitem" onClick={() => onAction('insertBelow')}>{t('在下方插入一行')}</button>
      <hr className="block-menu-divider" />
      <button className="block-menu-item" role="menuitem" onClick={() => onAction('duplicate')}>{t('复制此行')}</button>
      <button className="block-menu-item danger" role="menuitem" onClick={() => onAction('delete')}>{t('删除此行')}</button>
    </div>
  )
}

export default BlockMenu
