import { docToBlocks } from './utils/docToBlocks'
import type { Block } from './Editor/types'
const importErrors = {
  tooLarge: '演示页只接受 5 MiB 以内的 JSON',
  invalidNodes: '文档节点无效',
  invalidFormat: '需要 Block 数组、演示导出文件或 ProseMirror doc',
  invalidBlock: '块结构或编号无效',
}

export class DemoDocumentError extends Error {
  constructor(readonly reason: keyof typeof importErrors) {
    super(importErrors[reason])
    this.name = 'DemoDocumentError'
  }
}

export function readDemoDocument(text:string):Block[]{
  const data:unknown=JSON.parse(text)
  if(data && typeof data==='object' && 'type' in data && data.type==='doc' && 'content' in data && Array.isArray(data.content)) {
    if(!data.content.every(node=>node&&typeof node==='object'&&typeof node.type==='string'))throw new DemoDocumentError('invalidNodes')
    return docToBlocks(data)
  }
  const rows=Array.isArray(data)?data:data&&typeof data==='object'&&'blocks' in data?data.blocks:null
  if(!Array.isArray(rows))throw new DemoDocumentError('invalidFormat')
  const ids=new Set<string>()
  for(const row of rows){
    if(!row||typeof row.id!=='string'||!row.id||ids.has(row.id)||typeof row.type!=='string'||!row.content||row.content.type!=='doc'||!Array.isArray(row.content.content))throw new DemoDocumentError('invalidBlock')
    ids.add(row.id)
  }
  return rows.length?structuredClone(rows):docToBlocks({type:'doc',content:[]})
}
