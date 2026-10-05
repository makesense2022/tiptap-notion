# 当前入口与消费者验收（2026-10-06）

当前 Vercel 生产发布目标为 https://tiptap-editor-ochre.vercel.app ，已核对其归属项目 `tiptap-editor`（`prj_t1nyBiV2cixk0BEFPPi2fzKcYUEq`）。GitHub 仓库为 [makesense2022/tiptap-notion](https://github.com/makesense2022/tiptap-notion)，生产源码使用 `main`。历史 Netlify 入口为 https://qijian-tiptap.netlify.app 。

`vercel.json` 使用 `pnpm run build:demo` 和 `dist-demo`。每次演示构建生成 `/site-release.json`，包含源码提交 SHA 和公开 HTML/JS/CSS 的 SHA-256，用于比对 GitHub、本地构建和线上资源；CLI 发布时通过 `--build-env SITE_SOURCE_COMMIT=<完整提交 SHA>` 指定提交。构建记录只有在实际部署与线上核验后才构成发布证据。

- 库：`npm run build` 输出 dist；默认 Editor + Block/EditorProps 类型，已有转换 helpers 从根出口导出。必须显式导入 `@makesense2022/tiptap-editor/styles.css`。打包产物检查确认不植入演示统计。
- 演示：`npm run build:demo` 输出 dist-demo；Vercel 和 netlify.toml 都指向该独立构建。SEO 收尾处理扫描该实际输出目录。现有数学/表格/拖拽/slash menu 实现保留。
- 受控用法为 `value={blocks}` + `onChange={setBlocks}`；非受控为 defaultValue。示例在 src/App.tsx，直接消费本库同一公共编辑器入口。
- React peer 18/19，本轮演示实际 React 18.3.1；未做完整 peer 版本矩阵。

```sh
npm run typecheck
npm run build
npm test
npm run build:demo
python3 -m http.server 4405 --bind 127.0.0.1 --directory dist-demo
```

演示支持内存快照、JSON 导出/再导入，导入失败不替换当前内容；导入前文档保存为可恢复快照。刷新会丢失内存，不假称云端或自动持久化。导出是下载发起，是否落盘以浏览器文件为准。5 MiB 是演示输入上限，不限制库 API。当前转换器只支持已有节点子集，不承诺任意外部 schema 无损转换。

本轮浏览器独立合成文档验证：导入 2 块 → 输入 → Enter 新建第 3 块 → 实际下载 JSON（1163 字节） → 快照恢复到 2 块 → 再导入该导出文件恢复 3 块 → 只读无可编辑 DOM。自动测试验证根出口转换、导入结构/重复 ID 拒绝、分发包不含统计。

演示 SDK 保留旧基础协议与 v3 健康探测门控。PostHog 生产采集通过 `SITE_URL` 限定到已核对的生产域名。`material_download` 只表示 JSON 下载意图，不含编辑正文/选区/文件名；采集端回执需要另行验证。演示 PV 不是库采用率。

与 Slate 的边界：保留本库的受控 Block[]、拖拽和 Markdown helpers；Slate 保留其 initialData/onSave、Slate 元素出口及消费者兼容。两库重复的基础编辑能力不再分别扩建；无自动替换、删除旧版本或共享运行时。本轮受限 Projects 搜索未确认包外采用关系，不能推断无人用。


---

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

<!-- website-foundation:start -->
## Google Search Console Setup

The local Analytics + SEO foundation is configured in `site.foundation.json`. See [docs/analytics.md](docs/analytics.md) for events and environment variables, and [docs/seo.md](docs/seo.md) for Google/AI SEO and ownership verification. Configure the production ingestion key/host, SITE_URL and optional GOOGLE_SITE_VERIFICATION in the hosting environment before the next authorized deployment. Existing verification methods remain intact. No deployment or Search Console action is performed by the local upgrade.
<!-- website-foundation:end -->
