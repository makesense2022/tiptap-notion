/*
  A lightweight parser that converts the tailored plain text into a ProseMirror doc JSON
  Features supported:
  - Headings (# .. ######)
  - Bullet/Ordered lists (-, *, 1.)
  - Horizontal rules (---, ***, ___)
  - Code fences ```lang ... ```
  - Paragraphs
  - Tables (GFM pipe tables)
  Inline features:
  - <mark>...</mark> => highlight mark
  - <u>...</u> => underline mark
  - {{color:#RRGGBB|text}} / {{color:rgb(...)|text}} => textStyle with color
  - {{term|术语}} => custom term mark (first occurrence only)
  - **bold** and *italic* (basic)
*/

export type PMNode = {
  type: string
  attrs?: any
  content?: PMNode[]
  text?: string
  marks?: Array<{ type: string; attrs?: any }>
}

export type PMDoc = { type: 'doc'; content: PMNode[] }

const isHexColor = (c: string) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(c.trim())
const isRgbColor = (c: string) => /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(0|0?\.\d+|1))?\s*\)$/.test(c.trim())
const isAllowedColor = (c: string) => isHexColor(c) || isRgbColor(c)

function addMark(nodes: PMNode[], mark: { type: string; attrs?: any }): PMNode[] {
  return nodes.map(n => {
    if (n.type === 'text') {
      const marks = Array.isArray(n.marks) ? [...n.marks, mark] : [mark]
      return { ...n, marks }
    }
    if (Array.isArray(n.content)) {
      return { ...n, content: addMark(n.content, mark) }
    }
    return n
  })
}

function textNode(text: string, marks?: PMNode['marks']): PMNode { return { type: 'text', text, marks } }

function parseInline(text: string, seenTerms: Set<string>): PMNode[] {
  const out: PMNode[] = []
  let s = text

  const idxColor = () => {
    const i1 = s.indexOf('{{color:')
    const i2 = s.indexOf('{color:')
    if (i1 === -1) return i2
    if (i2 === -1) return i1
    return Math.min(i1, i2)
  }
  const idxTerm = () => {
    const i1 = s.indexOf('{{term|')
    const i2 = s.indexOf('{term|')
    if (i1 === -1) return i2
    if (i2 === -1) return i1
    return Math.min(i1, i2)
  }

  const patterns = [
    { key: 'color', idx: idxColor },
    { key: 'term', idx: idxTerm },
    { key: 'mark', idx: () => s.indexOf('<mark>') },
    { key: 'u', idx: () => s.indexOf('<u>') },
    { key: 'icode', idx: () => s.indexOf('`') },
    { key: 'bold', idx: () => s.indexOf('**') },
    { key: 'italic', idx: () => s.indexOf('*') },
  ]

  while (s.length) {
    // find earliest token
    let minIdx = -1
    let which: string | null = null
    for (const p of patterns) {
      const i = p.idx()
      if (i >= 0 && (minIdx === -1 || i < minIdx)) {
        minIdx = i
        which = p.key
      }
    }
    if (minIdx === -1 || which == null) {
      out.push(textNode(s))
      break
    }
    if (minIdx > 0) out.push(textNode(s.slice(0, minIdx)))
    s = s.slice(minIdx)

    if (which === 'color') {
      const m = s.match(/^\{\{color:([^|}]+)\|([^}]+)\}\}/) || s.match(/^\{color:([^|}]+)\|([^}]+)\}/)
      if (m) {
        const color = m[1].trim()
        const inner = m[2]
        const innerNodes = parseInline(inner, seenTerms)
        const nodes = isAllowedColor(color) ? addMark(innerNodes, { type: 'textStyle', attrs: { color } }) : innerNodes
        out.push(...nodes)
        s = s.slice(m[0].length)
        continue
      }
    }
    if (which === 'term') {
      const m = s.match(/^\{\{term\|([^}]+)\}\}/) || s.match(/^\{term\|([^}]+)\}/)
      if (m) {
        const term = m[1]
        const innerNodes = parseInline(term, seenTerms)
        const first = !seenTerms.has(term)
        if (first) {
          seenTerms.add(term)
          out.push(...addMark(innerNodes, { type: 'term' }))
        } else {
          out.push(...innerNodes)
        }
        s = s.slice(m[0].length)
        continue
      }
    }
    if (which === 'mark') {
      const end = s.indexOf('</mark>')
      if (end >= 0) {
        const inner = s.slice('<mark>'.length, end)
        const innerNodes = parseInline(inner, seenTerms)
        out.push(...addMark(innerNodes, { type: 'highlight' }))
        s = s.slice(end + '</mark>'.length)
        continue
      }
    }
    if (which === 'u') {
      const end = s.indexOf('</u>')
      if (end >= 0) {
        const inner = s.slice('<u>'.length, end)
        const innerNodes = parseInline(inner, seenTerms)
        out.push(...addMark(innerNodes, { type: 'underline' }))
        s = s.slice(end + '</u>'.length)
        continue
      }
    }
    if (which === 'bold') {
      const m = s.match(/^\*\*([^*]+)\*\*/)
      if (m) {
        const innerNodes = parseInline(m[1], seenTerms)
        out.push(...addMark(innerNodes, { type: 'bold' }))
        s = s.slice(m[0].length)
        continue
      }
    }
    if (which === 'italic') {
      const m = s.match(/^\*([^*]+)\*/)
      if (m) {
        const innerNodes = parseInline(m[1], seenTerms)
        out.push(...addMark(innerNodes, { type: 'italic' }))
        s = s.slice(m[0].length)
        continue
      }
    }
    if (which === 'icode') {
      // support inline code with 1-3 backticks, e.g. `code` or ``code`` or ```code```
      const m = s.match(/^(`{1,3})([^`]+?)\1/)
      if (m) {
        out.push(textNode(m[2], [{ type: 'code' }]))
        s = s.slice(m[0].length)
        continue
      }
    }
    // fallback: emit literal of the first char and continue
    out.push(textNode(s[0]))
    s = s.slice(1)
  }

  // merge adjacent plain text
  const merged: PMNode[] = []
  for (const n of out) {
    const last = merged[merged.length - 1]
    if (last && last.type === 'text' && (!n.marks && !last.marks)) {
      last.text = (last.text || '') + (n.text || '')
    } else {
      merged.push(n)
    }
  }
  return merged
}

function paragraph(content: PMNode[]): PMNode { return { type: 'paragraph', content: content.length ? content : undefined } }

export function parsePlainToDoc(input: string): PMDoc {
  // 输入标准化：将常见的全角符号转换为半角，提升对中文输入法的容错
  // ｛(FF5B) ｝(FF5D) ｜(FF5C) -> {(007B) }(007D) |(007C)
  const normalized = input
    .replace(/\uFF5B/g, '{')
    .replace(/\uFF5D/g, '}')
    .replace(/\uFF5C/g, '|');

  const doc: PMDoc = { type: 'doc', content: [] }
  const seenTerms = new Set<string>()
  const lines = normalized.replace(/\r\n/g, '\n').split('\n')

  let i = 0
  let inCode = false
  let codeLang: string | null = null
  const codeLines: string[] = []

  const flushCode = () => {
    if (!inCode) return
    const text = codeLines.join('\n')
    const lang = codeLang ? (codeLang.toLowerCase() === 'text' ? 'plaintext' : codeLang) : undefined
    doc.content.push({ type: 'codeBlock', attrs: lang ? { language: lang } : undefined, content: text ? [textNode(text)] : undefined })
    codeLines.length = 0
    inCode = false
    codeLang = null
  }

  // 递归解析单个列表项及其嵌套子列表
  // 这个函数从 i 指向的行开始，查找并解析该项的所有嵌套子列表
  const parseListItem = (parentIndent: number): { itemContent: PMNode[], newIndex: number } => {
    const itemContent: PMNode[] = []
    
    // 如果当前行不存在或不是更深的缩进，直接返回
    if (i >= lines.length) {
      return { itemContent: [], newIndex: i }
    }
    
    const firstLine = lines[i].replace(/\t/g, '  ')
    const firstIndent = firstLine.length - firstLine.trimStart().length
    
    // 如果第一行的缩进不大于父级缩进，说明没有嵌套
    if (firstIndent <= parentIndent) {
      return { itemContent: [], newIndex: i }
    }
    
    const firstTrim = firstLine.trim()
    
    // 检查是否是列表（bullet 或 ordered）
    const isBulletList = /^[-*]\s+/.test(firstTrim)
    const isOrderedList = /^\d+[\.)]\s+/.test(firstTrim)
    
    if (!isBulletList && !isOrderedList) {
      // 不是列表，直接返回
      return { itemContent: [], newIndex: i }
    }
    
    // 确定这个嵌套列表的缩进级别
    const listIndent = firstIndent
    const listType = isBulletList ? 'bullet' : 'ordered'
    const nestedItems: PMNode[] = []
    
    // 收集所有相同缩进级别的列表项
    while (i < lines.length) {
      const line = lines[i].replace(/\t/g, '  ')
      const trim = line.trim()
      const lineIndent = line.length - line.trimStart().length
      
      // 空行或缩进小于列表缩进，退出
      if (!trim || lineIndent < listIndent) break
      
      // 缩进等于列表缩进，且是正确类型的列表项
      if (lineIndent === listIndent) {
        const isBullet = /^[-*]\s+/.test(trim)
        const isOrdered = /^\d+[\.)]\s+/.test(trim)
        
        if ((listType === 'bullet' && isBullet) || (listType === 'ordered' && isOrdered)) {
          const m = listType === 'bullet' 
            ? trim.match(/^[-*]\s+(.+)$/) 
            : trim.match(/^\d+[\.)]\s+(.+)$/)
          
          if (m) {
            const content = parseInline(m[1], seenTerms)
            i++ // 移动到下一行
            
            // 递归处理这个列表项的子列表
            const { itemContent: subItems, newIndex } = parseListItem(listIndent)
            i = newIndex
            
            const fullContent = [paragraph(content), ...subItems]
            nestedItems.push({ type: 'listItem', content: fullContent })
          } else {
            i++
          }
        } else {
          // 不是正确类型的列表项，退出
          break
        }
      } else {
        // 缩进大于列表缩进，这些行会被递归调用处理，跳过
        break
      }
    }
    
    // 添加嵌套列表到itemContent
    if (nestedItems.length > 0) {
      itemContent.push({ 
        type: listType === 'bullet' ? 'bulletList' : 'orderedList', 
        content: nestedItems 
      })
    }
    
    return { itemContent, newIndex: i }
  }

  const parseList = (start: number, kind: 'bullet' | 'ordered', baseIndent = 0) => {
    const items: PMNode[] = []
    while (i < lines.length) {
      const raw = lines[i]
      const line = raw.replace(/\t/g, '  ')
      const l = line.trim()
      if (!l) break
      
      // 计算当前行的缩进级别
      const currentIndent = line.length - line.trimStart().length
      
      // 如果缩进小于基准缩进，说明退出了当前列表层级
      if (currentIndent < baseIndent) break
      
      // 如果缩进大于基准缩进，说明是嵌套列表，跳过（由父项处理）
      if (currentIndent > baseIndent) break
      
      const m = kind === 'bullet' ? l.match(/^[-*]\s+(.+)$/) : l.match(/^\d+[\.)]\s+(.+)$/)
      if (!m) break
      
      const content = parseInline(m[1], seenTerms)
      i++
      
      // 递归解析嵌套子列表
      const { itemContent: nestedContent, newIndex } = parseListItem(currentIndent)
      i = newIndex
      
      const fullItemContent = [paragraph(content), ...nestedContent]
      items.push({ type: 'listItem', content: fullItemContent })
    }
    doc.content.push({ type: kind === 'bullet' ? 'bulletList' : 'orderedList', content: items })
  }
  
  // GFM table helpers
  const isTableSep = (s: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(s)
  const splitCells = (row: string) =>
    row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())

  while (i < lines.length) {
    const raw = lines[i]
    const line = raw.replace(/\t/g, '  ')
    const t = line.trim()

    // code fences
    const fence = t.match(/^```\s*([a-zA-Z0-9_-]+)?\s*$/)
    if (fence) {
      if (!inCode) {
        inCode = true
        codeLang = fence[1] || null
      } else {
        flushCode()
      }
      i++
      continue
    }
    if (inCode) {
      codeLines.push(raw)
      i++
      continue
    }

    // hr
    if (/^(---+|\*\*\*+|___+)$/.test(t)) {
      doc.content.push({ type: 'horizontalRule' })
      i++
      continue
    }

    // blockquote: lines starting with >
    if (/^>\s*/.test(t)) {
      const quoteLines: string[] = []
      while (i < lines.length) {
        const quoteLine = lines[i].replace(/\t/g, '  ')
        const trimmed = quoteLine.trim()
        if (!trimmed || !/^>/.test(trimmed)) break
        
        // 处理一行中包含多个 > 的情况（换行符被替换成空格的情况）
        // 如果一行中包含多个 >,需要按 > 分割成多行
        // 例如: "> line1 > line2" 应该分割成 ["line1", "line2"]
        const parts = quoteLine.split(/\s+>/).map((part, idx) => {
          // 第一个部分需要去除开头的 >
          if (idx === 0) {
            const gtIndex = part.indexOf('>')
            return gtIndex >= 0 ? part.substring(gtIndex + 1).trim() : part.trim()
          }
          return part.trim()
        }).filter(part => part.length > 0)
        
        quoteLines.push(...parts)
        i++
      }
      // 递归解析 blockquote 内容
      const quoteText = quoteLines.join('\n')
      const quoteDoc = parsePlainToDoc(quoteText)
      doc.content.push({ type: 'blockquote', content: quoteDoc.content })
      continue
    }

    // heading
    const h = t.match(/^(#{1,6})\s+(.+)$/)
    if (h) {
      const level = Math.min(6, h[1].length)
      const content = parseInline(h[2], seenTerms)
      doc.content.push({ type: 'heading', attrs: { level }, content })
      i++
      continue
    }

    // lists
    if (/^[-*]\s+/.test(t)) {
      parseList(i, 'bullet')
      continue
    }
    if (/^\d+[\.)]\s+/.test(t)) {
      parseList(i, 'ordered')
      continue
    }

    // GFM tables
    if (/\|/.test(t) && i + 1 < lines.length && isTableSep(lines[i + 1].trim())) {
      const header = splitCells(t)
      // skip separator line
      i += 2
      const body: string[][] = []
      while (i < lines.length) {
        const r = lines[i].trim()
        if (!r || !/\|/.test(r)) break
        body.push(splitCells(r))
        i++
      }
      const headerRow: PMNode = {
        type: 'tableRow',
        content: header.map(h => ({ type: 'tableHeader', content: [paragraph(parseInline(h, seenTerms))] })),
      }
      const bodyRows: PMNode[] = body.map(row => ({
        type: 'tableRow',
        content: row.map(cell => ({ type: 'tableCell', content: [paragraph(parseInline(cell, seenTerms))] })),
      }))
      doc.content.push({ type: 'table', content: [headerRow, ...bodyRows] })
      continue
    }

    // blank line => paragraph boundary
    if (t === '') { i++; continue }

    // paragraph (consume consecutive non-empty non-special lines)
    const paras: string[] = [t]
    let j = i + 1
    while (j < lines.length) {
      const tj = lines[j].trim()
      if (!tj) break
      if (/^```/.test(tj) || /^(#{1,6})\s+/.test(tj) || /^[-*]\s+/.test(tj) || /^\d+[\.)]\s+/.test(tj) || /^(---|\*\*\*|___)$/.test(tj)) break
      paras.push(tj)
      j++
    }
    i = j
    const content = parseInline(paras.join(' '), seenTerms)
    doc.content.push(paragraph(content))
  }

  // in case unclosed code
  flushCode()
  return handleMath(doc)
}

export function handleMath(doc:PMDoc): PMDoc{
  // Recursively traverse nodes and split text nodes that contain LaTeX math
  // delimited by \( ... \) for inline and \[ ... \] for display mode.
  // Preserve existing marks on the source text node for both resulting text and math nodes.
  const splitTextByMath = (text: string, marks: PMNode['marks']): PMNode[] => {
    // Regex matches either \( ... \) or \[ ... \] with non-greedy content
    const re = /\\\((.+?)\\\)|\\\[(.+?)\\\]/g
    const out: PMNode[] = []
    let lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = re.exec(text)) !== null) {
      const matchStart = m.index
      const matchEnd = re.lastIndex
      // prepend preceding plain text
      if (matchStart > lastIndex) {
        const plain = text.slice(lastIndex, matchStart)
        if (plain) out.push(textNode(plain, marks))
      }
      // group 1 => \( ... \) inline; group 2 => \[ ... \] display
      const latex = m[1] != null ? m[1] : m[2] != null ? m[2] : ''
      const displayMode = m[2] != null
      out.push({ type: 'mathNode', attrs: { latex, displayMode }, marks })
      lastIndex = matchEnd
    }
    // trailing text
    if (lastIndex < text.length) {
      const tail = text.slice(lastIndex)
      if (tail) out.push(textNode(tail, marks))
    }
    // If nothing was split, return original single text node to avoid churn
    if (out.length === 0) return [textNode(text, marks)]
    return out
  }

  const transform = (node: PMNode): PMNode | PMNode[] => {
    if (!node) return node as any
    if (node.type === 'text') {
      const t = node.text || ''
      return splitTextByMath(t, node.marks)
    }
    if (Array.isArray(node.content)) {
      const newChildren: PMNode[] = []
      for (const child of node.content) {
        const r = transform(child)
        if (Array.isArray(r)) newChildren.push(...r)
        else if (r) newChildren.push(r)
      }
      return { ...node, content: newChildren }
    }
    return node
  }

  const newDocContent: PMNode[] = []
  for (const n of doc.content || []) {
    const r = transform(n)
    if (Array.isArray(r)) newDocContent.push(...r)
    else if (r) newDocContent.push(r)
  }
  return { type: 'doc', content: newDocContent }
}