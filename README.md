# TipTap Editor

A block-based TipTap editor with Notion-like interactions, drag sorting, slash menu, math rendering, tables, code blocks, and Markdown/ProseMirror conversion helpers.

## Demo

https://tiptap-editor-ochre.vercel.app

## Install

```bash
pnpm add @makesense2022/tiptap-editor
```

## Usage

```tsx
import Editor from '@makesense2022/tiptap-editor';
import '@makesense2022/tiptap-editor/styles.css';

export function App() {
  return <Editor onChange={(blocks) => console.log(blocks)} />;
}
```

## Development

```bash
pnpm install
pnpm dev
pnpm build
```

## License

MIT
