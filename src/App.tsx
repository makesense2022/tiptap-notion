import React, { useMemo, useRef, useState } from 'react'
import Editor, { docToBlocks } from './Editor'
import type { Block } from './Editor/types'
import { markdownJsonData } from './data/markdownData'
import { readDemoDocument } from './demo-document'

const App: React.FC = () => {
  const initialBlocks = useMemo<Block[]>(() => docToBlocks(markdownJsonData), [])
  const [blocks, setBlocks] = useState<Block[]>(initialBlocks)
  const [snapshot, setSnapshot] = useState<Block[]>(() => structuredClone(initialBlocks))
  const [readOnly, setReadOnly] = useState(false)
  const [notice, setNotice] = useState('演示文档仅保存在本页内存；需要长期保留请导出 JSON。')
  const input = useRef<HTMLInputElement>(null)
  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({schema:'tiptap-demo-blocks-v1',blocks},null,2)],{type:'application/json'}))
    const link=document.createElement('a');link.href=url;link.download='tiptap-demo-document.json';link.click()
    window.setTimeout(()=>URL.revokeObjectURL(url),1000)
    setNotice('已发起 JSON 下载；是否落盘请以浏览器为准。')
  }
  async function importJson(event:React.ChangeEvent<HTMLInputElement>) {
    const file=event.target.files?.[0]; if(!file)return
    try {
      if(file.size>5*1024*1024)throw Error('演示页只接受 5 MiB 以内的 JSON')
      const next=readDemoDocument(await file.text());setSnapshot(structuredClone(blocks));setBlocks(next)
      setNotice('已在本页导入；导入前的文档保留为可恢复快照。文件未上传。')
    } catch(error) {setNotice(`导入失败，当前文档未改动：${error instanceof Error?error.message:'无法读取文件'}`)}
    finally {event.target.value=''}
  }
  return <div className="app">
    <header className="app-header" style={{flexWrap:'wrap',gap:12}}><div><p className="eyebrow">React package demo</p><h1>Tiptap Editor</h1></div>
      <div className="toolbar" style={{flexWrap:'wrap'}}>
        <label className="toggle"><input type="checkbox" checked={readOnly} onChange={event=>setReadOnly(event.target.checked)}/><span>只读模式</span></label>
        <button className="btn" onClick={()=>{setSnapshot(structuredClone(blocks));setNotice('已保留本页快照；刷新会丢失，请导出长期留存。')}}>保留快照</button>
        <button className="btn" onClick={()=>{setBlocks(structuredClone(snapshot));setNotice('已恢复本页快照。')}}>恢复快照</button>
        <button className="btn" onClick={exportJson} data-analytics-action="material_download" data-analytics-content="export">导出 JSON</button>
        <button className="btn" onClick={()=>input.current?.click()}>导入 JSON</button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={importJson}/>
      </div>
    </header>
    <p role="status">{notice}</p>
    <main className="demo-shell"><aside className="demo-sidebar" aria-label="Demo details"><div><span className="status-dot"/><span>Live demo</span></div><dl><div><dt>Blocks</dt><dd>{blocks.length}</dd></div><div><dt>Mode</dt><dd>{readOnly?'Read only':'Editable'}</dd></div><div><dt>Package</dt><dd>@makesense2022/tiptap-editor</dd></div></dl></aside>
      <section className="editor-surface" aria-label="Tiptap editor demo"><Editor value={blocks} onChange={setBlocks} readOnly={readOnly}/></section>
    </main>
  </div>
}
export default App
