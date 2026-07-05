import Image from '@tiptap/extension-image'
import { mergeAttributes } from '@tiptap/core'

const MIN_DIMENSION = 32
const MAX_IMAGE_WIDTH = 300
const MAX_IMAGE_HEIGHT = 350

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))
const clampWidth = (value: number): number => clamp(value, MIN_DIMENSION, MAX_IMAGE_WIDTH)
const clampHeight = (value: number): number => clamp(value, MIN_DIMENSION, MAX_IMAGE_HEIGHT)

// Image node with drag-to-resize handle and width attribute persistence
const ResizableImage = Image.extend({
  // Keep the same name to preserve existing commands like setImage
  name: 'image',

  addAttributes() {
    const parent: Record<string, any> = (this as any).parent?.() || {}
    return {
      ...parent,
      width: {
        default: null as number | null,
        parseHTML: (element: HTMLElement) => {
          const w = element.getAttribute('data-width') || element.getAttribute('width')
          const n = w ? parseInt(w, 10) : null
          return Number.isFinite(n as any) ? n : null
        },
        renderHTML: (attributes: any) => {
          if (!attributes?.width) return {}
          return { 'data-width': String(attributes.width), width: String(attributes.width) }
        },
      },
      height: {
        default: null as number | null,
        parseHTML: (element: HTMLElement) => {
          const h = element.getAttribute('data-height') || element.getAttribute('height')
          const n = h ? parseInt(h, 10) : null
          return Number.isFinite(n as any) ? n : null
        },
        renderHTML: (attributes: any) => {
          if (!attributes?.height) return {}
          return { 'data-height': String(attributes.height), height: String(attributes.height) }
        },
      },
    }
  },

  renderHTML({ HTMLAttributes }: { HTMLAttributes: Record<string, any> }) {
    // Keep the base schema but ensure max-width and border styling can be applied by CSS
    return ['img', mergeAttributes(HTMLAttributes)]
  },

  addNodeView() {
    return (props: any) => {
      const { node, editor, getPos } = props as any
      // Keep a mutable reference for updates; do not reassign the destructured const
      let viewNode: any = node
      const container = document.createElement('span')
      container.className = 'image-container'
      container.setAttribute('data-type', 'resizableImage')
      container.contentEditable = 'false'
      container.style.maxWidth = `${MAX_IMAGE_WIDTH}px`
      container.style.maxHeight = `${MAX_IMAGE_HEIGHT}px`

      const img = document.createElement('img')
      const { src, alt, title, width, height } = viewNode.attrs as any
      if (src) img.src = src
      if (alt) img.alt = alt
      if (title) img.title = title
      img.style.maxWidth = `${MAX_IMAGE_WIDTH}px`
      img.style.maxHeight = `${MAX_IMAGE_HEIGHT}px`

      const syncSizeFromAttrs = (attrs: Record<string, any>) => {
        const widthAttr = typeof attrs?.width === 'number' && Number.isFinite(attrs.width) && attrs.width > 0
          ? clampWidth(attrs.width)
          : null
        const heightAttr = typeof attrs?.height === 'number' && Number.isFinite(attrs.height) && attrs.height > 0
          ? clampHeight(attrs.height)
          : null

        if (widthAttr) {
          img.width = widthAttr
          img.style.width = `${widthAttr}px`
        } else {
          img.removeAttribute('width')
          img.style.width = ''
        }

        if (heightAttr) {
          img.height = heightAttr
          img.style.height = `${heightAttr}px`
        } else {
          img.removeAttribute('height')
          if (!widthAttr) {
            img.style.height = ''
          }
        }
      }

      syncSizeFromAttrs(viewNode.attrs ?? {})

      const computeSizeFromWidth = (targetWidth: number, ratio: number) => {
        const safeRatio = ratio > 0 ? ratio : 1
        let nextWidth = clampWidth(Math.round(targetWidth))
        let nextHeight = Math.round(nextWidth / safeRatio)

        if (nextHeight > MAX_IMAGE_HEIGHT) {
          nextHeight = MAX_IMAGE_HEIGHT
          nextWidth = clampWidth(Math.round(nextHeight * safeRatio))
        } else if (nextHeight < MIN_DIMENSION) {
          nextHeight = MIN_DIMENSION
          nextWidth = clampWidth(Math.round(nextHeight * safeRatio))
        }

        return {
          width: clampWidth(nextWidth),
          height: clampHeight(nextHeight),
        }
      }

      const computeSizeFromHeight = (targetHeight: number, ratio: number) => {
        const safeRatio = ratio > 0 ? ratio : 1
        let nextHeight = clampHeight(Math.round(targetHeight))
        let nextWidth = Math.round(nextHeight * safeRatio)

        if (nextWidth > MAX_IMAGE_WIDTH) {
          nextWidth = MAX_IMAGE_WIDTH
          nextHeight = clampHeight(Math.round(nextWidth / safeRatio))
        } else if (nextWidth < MIN_DIMENSION) {
          nextWidth = MIN_DIMENSION
          nextHeight = clampHeight(Math.round(nextWidth / safeRatio))
        }

        return {
          width: clampWidth(nextWidth),
          height: clampHeight(nextHeight),
        }
      }

      const handle = document.createElement('span')
      handle.className = 'resize-handle'

      container.appendChild(img)
      container.appendChild(handle)

      let startX = 0
      let startWidth = img.getBoundingClientRect().width
      let startY = 0
      let startHeight = img.getBoundingClientRect().height
      let startRatio = startWidth > 0 && startHeight > 0 ? (startWidth / startHeight) : 1
      let resizeMode: 'east' | 'south' | null = null
      const EDGE_THRESHOLD = 10
      const onPointerDown = (e: PointerEvent, mode: 'east' | 'south' = 'east') => {
        e.preventDefault()
        resizeMode = mode
        startX = e.clientX
        startWidth = img.getBoundingClientRect().width
        startY = e.clientY
        startHeight = img.getBoundingClientRect().height
        startRatio = startWidth > 0 && startHeight > 0 ? (startWidth / startHeight) : 1
        window.addEventListener('pointermove', onPointerMove)
        window.addEventListener('pointerup', onPointerUp)
      }

      const onPointerMove = (e: PointerEvent) => {
        const ratio = startRatio > 0 ? startRatio : 1
        if (resizeMode === 'south') {
          const dy = e.clientY - startY
          const { width: nextW, height: nextH } = computeSizeFromHeight(startHeight + dy, ratio)
          img.style.width = nextW + 'px'
          img.style.height = nextH + 'px'
        } else {
          const dx = e.clientX - startX
          const { width: nextW, height: nextH } = computeSizeFromWidth(startWidth + dx, ratio)
          img.style.width = nextW + 'px'
          img.style.height = nextH + 'px'
        }
      }

      const onPointerUp = (_e: PointerEvent) => {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
        // persist to schema
        const pos = typeof getPos === 'function' ? getPos() : null
        if (typeof pos === 'number') {
          const rect = img.getBoundingClientRect()
          const currentWidth = clampWidth(Math.round(rect.width))
          const { state, dispatch } = editor.view
          const nextAttrs = { ...viewNode.attrs, width: currentWidth, height: null }
          const tr = state.tr.setNodeMarkup(pos, undefined, nextAttrs)
          dispatch(tr)
        }
        // 清除内联高度，交由宽度等比控制
        try { img.style.height = '' } catch {}
        resizeMode = null
      }

      // Hover near border to indicate resizable (right edge) and allow drag to resize
      const isNearRightEdge = (e: PointerEvent) => {
        const rect = img.getBoundingClientRect()
        return Math.abs(e.clientX - rect.right) <= EDGE_THRESHOLD && e.clientY >= rect.top && e.clientY <= rect.bottom
      }
      const isNearBottomEdge = (e: PointerEvent) => {
        const rect = img.getBoundingClientRect()
        return Math.abs(e.clientY - rect.bottom) <= EDGE_THRESHOLD && e.clientX >= rect.left && e.clientX <= rect.right
      }
      const onContainerPointerMove = (e: PointerEvent) => {
        const nearE = isNearRightEdge(e)
        const nearS = isNearBottomEdge(e)
        // cursor hint + subtle visual state via class
        if (nearE && nearS) {
          container.style.cursor = 'nwse-resize'
        } else if (nearE) {
          container.style.cursor = 'ew-resize'
        } else if (nearS) {
          container.style.cursor = 'ns-resize'
        } else {
          container.style.cursor = ''
        }
        if (nearE) container.classList.add('resize-hover-east')
        else container.classList.remove('resize-hover-east')
        if (nearS) container.classList.add('resize-hover-south')
        else container.classList.remove('resize-hover-south')
      }
      const onContainerPointerLeave = () => {
        container.style.cursor = ''
        container.classList.remove('resize-hover-east')
        container.classList.remove('resize-hover-south')
      }
      const onContainerPointerDown = (e: PointerEvent) => {
        const rect = img.getBoundingClientRect()
        const nearE = isNearRightEdge(e)
        const nearS = isNearBottomEdge(e)
        if (!nearE && !nearS) return
        if (nearE && nearS) {
          // 角落：选最近边
          const distE = Math.abs(e.clientX - rect.right)
          const distS = Math.abs(e.clientY - rect.bottom)
          onPointerDown(e, distE <= distS ? 'east' : 'south')
        } else if (nearE) {
          onPointerDown(e, 'east')
        } else if (nearS) {
          onPointerDown(e, 'south')
        }
      }

      handle.addEventListener('pointerdown', (e) => onPointerDown(e, 'east'))
      container.addEventListener('pointermove', onContainerPointerMove)
      container.addEventListener('pointerleave', onContainerPointerLeave)
      container.addEventListener('pointerdown', onContainerPointerDown)

      const render = () => {
        // Sync DOM with attrs if they change externally
        const { src, alt, title, width, height } = viewNode.attrs as any
        if (src && img.src !== src) img.src = src
        if (alt && img.alt !== alt) img.alt = alt
        if (title && img.title !== title) img.title = title
        syncSizeFromAttrs({ width, height })

        const exceedsWidth = typeof width === 'number' && width > MAX_IMAGE_WIDTH
        const exceedsHeight = typeof height === 'number' && height > MAX_IMAGE_HEIGHT
        if ((exceedsWidth || exceedsHeight) && typeof getPos === 'function') {
          const pos = getPos()
          if (typeof pos === 'number') {
            const { state, dispatch } = editor.view
            const nextAttrs = {
              ...viewNode.attrs,
              ...(exceedsWidth ? { width: clampWidth(width) } : {}),
              ...(exceedsHeight ? { height: clampHeight(height) } : {}),
            }
            if (exceedsWidth || exceedsHeight) {
              const tr = state.tr.setNodeMarkup(pos, undefined, nextAttrs)
              dispatch(tr)
            }
          }
        }
      }

      render()

      return {
        dom: container,
        ignoreMutation: () => true,
        update: (updatedNode: any) => {
          if (updatedNode.type.name !== 'image') return false
          viewNode = updatedNode
          render()
          return true
        },
        destroy: () => {
          handle.removeEventListener('pointerdown', onPointerDown)
          container.removeEventListener('pointermove', onContainerPointerMove)
          container.removeEventListener('pointerleave', onContainerPointerLeave)
          container.removeEventListener('pointerdown', onContainerPointerDown)
        },
      }
    }
  },
})

export default ResizableImage
