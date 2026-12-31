import { parsePlainToDoc } from '../utils/parsePlainToDoc'
import { markdownJsonData } from '../data/markdownData'
import type { Language } from './preference'

export const demoText = {
  zh: {
    demo: 'React 组件演示',
    readOnly: '只读模式',
    save: '保留快照',
    restore: '恢复快照',
    export: '导出 JSON',
    import: '导入 JSON',
    ready: '演示文档仅保存在本页内存；需要长期保留请导出 JSON。',
    saved: '已保留本页快照；刷新会丢失，请导出长期留存。',
    restored: '已恢复本页快照。',
    downloaded: '已发起 JSON 下载；是否落盘请以浏览器为准。',
    imported: '已在本页导入；导入前的文档保留为可恢复快照。文件未上传。',
    tooLarge: '演示页只接受 5 MiB 以内的 JSON',
    badImport: '导入失败，当前文档未改动：',
    unreadable: '无法读取有效的演示 JSON。',
    invalidNodes: '文档节点无效',
    invalidFormat: '需要 Block 数组、演示导出文件或 ProseMirror doc',
    invalidBlock: '块结构或编号无效',
    demoDetails: '演示详情',
    live: '交互演示',
    blocks: '内容块',
    mode: '模式',
    editable: '可编辑',
    package: '组件包',
    editor: 'Tiptap 编辑器演示',
    privacy: '访问统计与关闭选项',
    description: '体验基于 Tiptap 的块编辑器：拖拽排序、斜杠菜单、数学公式、表格，以及演示文档的快照和 JSON 导入导出。',
  },
  en: {
    demo: 'React package demo',
    readOnly: 'Read-only mode',
    save: 'Save snapshot',
    restore: 'Restore snapshot',
    export: 'Export JSON',
    import: 'Import JSON',
    ready: 'This demo keeps your document in memory. Export it as JSON to keep a copy.',
    saved: 'Snapshot saved for this session. Export the document before reloading to keep it.',
    restored: 'Snapshot restored.',
    downloaded: 'JSON download requested. Check your browser to confirm the file was saved.',
    imported: 'Document imported on this page. The previous document is available as a snapshot. Your file stays on this device.',
    tooLarge: 'The demo accepts JSON files up to 5 MiB',
    badImport: 'Your document is unchanged. Import failed: ',
    unreadable: 'The file could not be read as demo JSON.',
    invalidNodes: 'The document contains invalid nodes',
    invalidFormat: 'Expected a block array, a demo export, or a ProseMirror document',
    invalidBlock: 'A block has an invalid structure or ID',
    demoDetails: 'Demo details',
    live: 'Live demo',
    blocks: 'Blocks',
    mode: 'Mode',
    editable: 'Editable',
    package: 'Package',
    editor: 'Tiptap editor demo',
    privacy: 'Analytics and opt-out',
    description: 'Try a Tiptap block editor with drag and drop, slash commands, equations, tables, snapshots, and JSON import and export.',
  },
} satisfies Record<Language, Record<string, string>>

const englishSample = String.raw`# An introduction to quadratic functions

## Learning goals

In 15 minutes you will be able to:

- Recognize a **quadratic function**
- Read a quadratic in **vertex form**
- Identify the key features of its graph

---

## 1. What is a quadratic function?

Imagine throwing a ball. After it leaves your hand, it follows an arc shaped like a parabola. That path is a familiar example of a quadratic relationship.

A **quadratic function** can be written in general form:

\[
y = ax^2 + bx + c
\]

Here **a**, **b**, and **c** are constants, and **a ≠ 0**.

- **x** is the input, or independent variable.
- **y** is the output, or dependent variable.

---

## 2. Vertex form

A quadratic can also be written in a form that makes the vertex easy to find:

\[
y = a(x - h)^2 + k
\]

- **(h, k)** gives the coordinates of the vertex.
- **a** still determines the direction and width of the parabola.

---

## 3. Terms to know

| Term | What it means | An everyday comparison |
| --- | --- | --- |
| Coefficient a | Controls the opening and width of the parabola | Steep or gentle sides of a valley |
| Vertex (h, k) | The highest or lowest point on the graph | The peak of a hill or the bottom of a valley |
| Axis of symmetry | The vertical line through the vertex, x = h | A fold line that matches the two halves |
| Constant c | The value at x = 0, where the graph crosses the y-axis | The height of a ball at the moment it is released |

---

## 4. How to read the graph

- If **a > 0**, the parabola opens upward. If **a < 0**, it opens downward.
- The vertex gives the minimum or maximum value.
- The vertical line through the vertex is the axis of symmetry.

---

## 5. Practice: which way does it open?

1. \(y = 2x^2 + 3x - 1\)
2. \(y = -5x^2 + 4x + 7\)

**Answers:** The first opens upward because a = 2. The second opens downward because a = -5.

---

## 6. A quick checklist

- Check that **a ≠ 0**.
- Use vertex form to find the vertex quickly.
- The axis of symmetry is always \(x = h\) in vertex form.

---

## 7. Think further

- What happens as the absolute value of **a** increases?
- Where else might you see a quadratic relationship?

Next, try finding the vertex and the axis of symmetry of a quadratic on your own.`

export function demoDocument(language: Language) {
  return language === 'en' ? parsePlainToDoc(englishSample) : markdownJsonData
}
