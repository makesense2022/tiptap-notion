import { useEditorText } from './locale'
import React from 'react'
import clsx from 'clsx'

interface DragHandleProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void
  onDragStart: (e: React.DragEvent<HTMLButtonElement>) => void
  onDragEnd: (e: React.DragEvent<HTMLButtonElement>) => void
  className?: string
  disabled?: boolean
}

const DragHandle: React.FC<DragHandleProps> = ({ onClick, onDragStart, onDragEnd, className, disabled }) => {
  const t = useEditorText()
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onClick(e);
  };
  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onDragStart(e);
  };
  const handleDragEnd = (e: React.DragEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onDragEnd(e);
  };
  return (
    <button
      type="button"
      className={clsx('drag-handle', className)}
      aria-label="Drag"
      title={t('拖拽或点击打开菜单')}
      draggable={!disabled}
      onClick={handleClick}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      disabled={disabled}
    >
      {/* Six dots icon (Notion-like 2 columns x 3 rows) */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="9" cy="6" r="1.6" />
        <circle cx="15" cy="6" r="1.6" />
        <circle cx="9" cy="12" r="1.6" />
        <circle cx="15" cy="12" r="1.6" />
        <circle cx="9" cy="18" r="1.6" />
        <circle cx="15" cy="18" r="1.6" />
      </svg>
    </button>
  )
}

export default DragHandle
