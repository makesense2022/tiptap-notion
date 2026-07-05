import type { JSONContent } from '@tiptap/core'

export type BlockType =
  | 'paragraph'
  | 'heading'
  | 'blockquote'
  | 'bulletList'
  | 'orderedList'
  | 'codeBlock'
  | 'horizontalRule'
  | 'image'
  | 'table'
  | 'mathNode'
  | string

export interface Block {
  id: string
  type: BlockType
  content: JSONContent
}

export interface EditorReference {
  id?: string
  title: string
  description?: string
  url?: string
  sourceLabel?: string
}

export interface EditorProps {
  /** Controlled value. If provided, Editor behaves as controlled. */
  value?: Block[]
  /** Uncontrolled initial value. Used only on first mount when `value` is not provided. */
  defaultValue?: Block[]
  /** Change callback. Optional for uncontrolled usage. */
  onChange?: (next: Block[]) => void
  readOnly?: boolean
  className?: string
  /**
   * 当用户点击/选择某个块时触发，提供块的 index、id、DOMRect 以及 Block 本身，便于外层展示 Popover。
   */
  onBlockSelected?: (info: { index: number; id: string; rect: DOMRect; block: Block }) => void
  /**
   * 需要高亮显示的块 ID 列表。对应的块会附加 `highlighted` 类，供样式控制背景色等。
   */
  highlightedIds?: string[]
  /**
   * 可选引用内容列表，会在块列表顶部展示引用提示。
   */
  references?: EditorReference[]
  /**
   * 自定义引用显示标题，默认“引用来源”。
   */
  referencesTitle?: string
}
