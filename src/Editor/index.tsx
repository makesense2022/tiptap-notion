import React, { useCallback, useMemo, useState } from 'react'
import { nanoid } from 'nanoid'
import clsx from 'clsx'
import '../styles.css'
import EditableBlock from './EditableBlock'
export { docToBlocks } from '../utils/docToBlocks'
export { blocksToMarkdown, markdownToBlocks } from '../utils/blocksToPlain'
export { parsePlainToDoc, handleMath } from '../utils/parsePlainToDoc'
export type { Block, BlockType, EditorProps, EditorReference } from './types'
import BlockMenu, { BlockMenuAction } from './BlockMenu'
import type { Block, EditorProps } from './types'

const emptyParagraphJSON = () => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
    },
  ],
})

function createBlock(): Block {
  return {
    id: nanoid(8),
    type: 'paragraph',
    content: emptyParagraphJSON(),
  }
}

const Editor: React.FC<EditorProps> = ({
  value,
  defaultValue,
  onChange,
  readOnly = false,
  className,
  onBlockSelected,
  highlightedIds,
}) => {
  const isControlled = Array.isArray(value)
  const [innerBlocks, setInnerBlocks] = useState<Block[]>(() => {
    if (Array.isArray(defaultValue) && defaultValue.length) return defaultValue
    return [createBlock()]
  })

  const blocks = isControlled ? (value as Block[]) : innerBlocks

  const commit = React.useCallback((next: Block[]) => {
    onChange?.(next)
    if (!isControlled) setInnerBlocks(next)
  }, [onChange, isControlled])

  const [menu, setMenu] = useState<{ visible: boolean; x: number; y: number; target: number | null }>({
    visible: false,
    x: 0,
    y: 0,
    target: null,
  })
  const [dragState, setDragState] = useState<{ from: number | null; over: number | null; dropIndex: number | null }>({ from: null, over: null, dropIndex: null })
  const [focusId, setFocusId] = useState<string | null>(null)

  const updateBlock = useCallback(
    (index: number, next: Block) => {
      const copy = blocks.slice()
      copy[index] = next
      commit(copy)
    },
    [blocks, commit],
  )

  const insertAt = useCallback(
    (index: number) => {
      const copy = blocks.slice()
      copy.splice(index, 0, createBlock())
      commit(copy)
    },
    [blocks, commit],
  )

  const duplicateAt = useCallback(
    (index: number) => {
      const copy = blocks.slice()
      const source = copy[index]
      const dup: Block = { ...source, id: nanoid(8), content: JSON.parse(JSON.stringify(source.content)) }
      copy.splice(index + 1, 0, dup)
      commit(copy)
    },
    [blocks, commit],
  )

  const deleteAt = useCallback(
    (index: number) => {
      const copy = blocks.slice()
      copy.splice(index, 1)
      commit(copy.length ? copy : [createBlock()])
    },
    [blocks, commit],
  )

  const moveBlock = useCallback(
    (from: number, to: number) => {
      if (from === to) return
      const copy = blocks.slice()
      const [moved] = copy.splice(from, 1)
      copy.splice(to, 0, moved)
      commit(copy)
    },
    [blocks, commit],
  )

  const onOpenMenu = useCallback(
    (index: number, e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
      setMenu({ visible: true, x: rect.left, y: rect.bottom + 4, target: index })
    },
    [],
  )

  const onMenuAction = useCallback(
    (action: BlockMenuAction) => {
      if (menu.target == null) return
      const index = menu.target
      setMenu((m) => ({ ...m, visible: false }))
      if (action === 'insertAbove') insertAt(index)
      if (action === 'insertBelow') insertAt(index + 1)
      if (action === 'duplicate') duplicateAt(index)
      if (action === 'delete') deleteAt(index)
    },
    [menu.target, insertAt, duplicateAt, deleteAt],
  )

  const onDragStart = useCallback((index: number, _e?: React.DragEvent<HTMLButtonElement>) => setDragState({ from: index, over: null, dropIndex: null }), [])
  const onDragEnd = useCallback(() => setDragState({ from: null, over: null, dropIndex: null }), [])

  const onDropAt = useCallback(
    (to: number) => {
      if (dragState.from == null) return
      const from = dragState.from
      let target = to
      // dropIndex 语义：以当前列表为基准的插入位置（0..blocks.length）
      // 删除 from 后，若 from < to，需要向前移动一位
      if (from < to) target = to - 1
      moveBlock(from, target)
      setDragState({ from: null, over: null, dropIndex: null })
    },
    [dragState.from, moveBlock],
  )

  const onAddBelow = useCallback((index: number) => insertAt(index + 1), [insertAt])

  const showAddButton = !readOnly

  // 在末尾新增一行并聚焦
  const addAtEnd = useCallback(() => {
    if (readOnly) return
    const newBlock = createBlock()
    const copy = blocks.slice()
    copy.push(newBlock)
    commit(copy)
    setFocusId(newBlock.id)
  }, [blocks, commit, readOnly])

  // 监听来自子编辑器的“在下方插入新块”的请求
  React.useEffect(() => {
    const onInsertBelow = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail || {}
      const idx = typeof detail.index === 'number' ? detail.index : null
      if (idx == null) return
      // 手动创建块以拿到新 id，便于插入后聚焦
      const newBlock = createBlock()
      const copy = blocks.slice()
      copy.splice(idx + 1, 0, newBlock)
      commit(copy)
      // 渲染后为该块开启 autoFocus
      setFocusId(newBlock.id)
    }
    window.addEventListener('tiptap-insert-below', onInsertBelow as EventListener)
    return () => window.removeEventListener('tiptap-insert-below', onInsertBelow as EventListener)
  }, [blocks, commit])

  // 方案B：删除空块（在子编辑器行首 Backspace 且块为空时触发）
  React.useEffect(() => {
    const onDeleteBlock = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail || {}
      const idx = typeof detail.index === 'number' ? detail.index : null
      if (idx == null || idx < 0 || idx >= blocks.length) return
      const copy = blocks.slice()
      // 计算要聚焦的块 id：优先前一个，其次后一个，否则新建一个
      let nextFocusId: string
      if (blocks.length > 1) {
        const prev = copy[idx - 1]
        const next = copy[idx + 1]
        if (prev) nextFocusId = prev.id
        else if (next) nextFocusId = next.id
        else nextFocusId = ''
        copy.splice(idx, 1)
      } else {
        // 删除最后一个块则创建一个新的空块
        const b = createBlock()
        copy.splice(0, 1, b)
        nextFocusId = b.id
      }
      commit(copy)
      if (nextFocusId) setFocusId(nextFocusId)
    }
    window.addEventListener('tiptap-delete-block', onDeleteBlock as EventListener)
    return () => window.removeEventListener('tiptap-delete-block', onDeleteBlock as EventListener)
  }, [blocks, commit])

  // 清除一次性 autoFocus 标记
  React.useEffect(() => {
    if (!focusId) return
    const t = setTimeout(() => setFocusId(null), 200)
    return () => clearTimeout(t)
  }, [focusId])

  return (
    <div className={clsx('editor', { readonly: readOnly }, className)} style={{ border: 'none', borderRadius: 0 }}>
      <div
        className="blocks"
        onDragOver={(e) => {
          // 当鼠标在块列表底部空白区域拖拽时，高亮尾部插入位置
          const target = e.target as HTMLElement
          if (target.closest('.block-wrapper')) return
          e.preventDefault()
          const container = e.currentTarget as HTMLElement
          const wrappers = container.querySelectorAll('.block-wrapper')
          const last = wrappers[wrappers.length - 1] as HTMLElement | undefined
          if (last) {
            const rect = last.getBoundingClientRect()
            if (e.clientY > rect.bottom) {
              setDragState((s) => ({ ...s, over: null, dropIndex: blocks.length }))
            }
          } else {
            // 无任何块时，允许插入到开头
            setDragState((s) => ({ ...s, over: null, dropIndex: 0 }))
          }
        }}
        onDrop={(e) => {
          // 若子元素已经处理过 drop，这里不再重复处理
          if ((e as any).defaultPrevented) return
          e.preventDefault()
          const to = dragState.dropIndex != null ? dragState.dropIndex : blocks.length
          onDropAt(to)
        }}
        onClick={(e) => {
          if (readOnly) return
          const target = e.target as HTMLElement
          // 点击到具体块内部则不处理
          if (target.closest('.block-wrapper')) return
          const container = e.currentTarget as HTMLElement
          const wrappers = container.querySelectorAll('.block-wrapper')
          const last = wrappers[wrappers.length - 1] as HTMLElement | undefined
          if (!last) {
            // 无任何块，直接新增
            addAtEnd()
            return
          }
          const rect = last.getBoundingClientRect()
          // 仅当点击位置在最后一个块的下方空白区域时才新增
          if (e.clientY >= rect.bottom) {
            addAtEnd()
          }
        }}
      >
        {blocks.map((block, idx) => (
          <EditableBlock
            key={block.id}
            block={block}
            index={idx}
            readOnly={readOnly}
            onChangeBlock={updateBlock}
            onOpenMenu={onOpenMenu}
            onDragStart={(_i, e) => {
              onDragStart(idx)
            }}
            onDragEnd={() => onDragEnd()}
            autoFocus={focusId === block.id}
            outerProps={{
              onDragOver: (e) => {
                e.preventDefault()
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                const middle = rect.top + rect.height / 2
                const dropIndex = (e.clientY < middle) ? idx : (idx + 1)
                setDragState((s) => ({ ...s, over: idx, dropIndex }))
              },
              onDragEnter: (e) => {
                e.preventDefault()
                const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                const middle = rect.top + rect.height / 2
                const dropIndex = (e.clientY < middle) ? idx : (idx + 1)
                setDragState((s) => ({ ...s, over: idx, dropIndex }))
              },
              onDrop: (e) => {
                e.preventDefault()
                const to = dragState.dropIndex != null ? dragState.dropIndex : idx
                onDropAt(to)
              },
              onClick: (e) => {
                if (!onBlockSelected) return
                const wrapper = e.currentTarget as HTMLElement
                const blockEl = wrapper.querySelector('.block') as HTMLElement | null
                const rect = (blockEl || wrapper).getBoundingClientRect()
                onBlockSelected({ index: idx, id: block.id, rect, block })
              },
              className: clsx('block-wrapper', {
                'drag-over': dragState.over === idx,
                'drop-top': dragState.dropIndex === idx,
                'drop-bottom': dragState.dropIndex === idx + 1,
                highlighted: !!highlightedIds?.includes(block.id),
              }),
            }}
          />
        ))}
        {/* End-of-list drop indicator */}
        {!readOnly && dragState.dropIndex === blocks.length && (
          <div className="drop-indicator end" />
        )}
        {/* Clickable spacer at end to add a new block (Notion-like) */}
        {!readOnly && (
          <div
            className="end-spacer"
            onClick={() => addAtEnd()}
            style={{ height: 64, cursor: 'text' }}
            aria-label="Add new block at end"
          />
        )}
      </div>

      {!blocks.length && !readOnly && (
        <div className="empty" onClick={() => addAtEnd()} style={{ minHeight: 96, cursor: 'text' }}>
          {/* 空状态下点击容器即可新增，无需按钮 */}
        </div>
      )}

      <BlockMenu
        visible={!readOnly && menu.visible}
        x={menu.x}
        y={menu.y}
        onAction={onMenuAction}
        onClose={() => setMenu((m) => ({ ...m, visible: false }))}
        target={menu.target}
      />
    </div>
  )
}

export default Editor
