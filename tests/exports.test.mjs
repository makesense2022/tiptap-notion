import test from 'node:test';import assert from 'node:assert/strict';
import { docToBlocks, parsePlainToDoc, blocksToMarkdown } from '../dist/tiptap-editor.js';
test('published entry exposes existing converters and keeps basic content across conversion',()=>{
 const doc=parsePlainToDoc('# 本地验收\n\n一段 **加粗** 文本。');
 const blocks=docToBlocks(doc);assert.ok(blocks.length>=2);
 const markdown=blocksToMarkdown(blocks);assert.match(markdown,/本地验收/);assert.match(markdown,/加粗/);
 assert.ok(docToBlocks({type:'doc',content:[]}).length===1);
});
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
test('demo import validates before replacement and preserves exported block IDs/content',()=>{
 const code=ts.transpileModule(fs.readFileSync('src/demo-document.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};vm.runInNewContext(code,{exports,require:()=>({docToBlocks}),structuredClone});
 const parse=exports.readDemoDocument;
 const rows=docToBlocks({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'独立测试'}]}]});
 assert.equal(JSON.stringify(parse(JSON.stringify({schema:'tiptap-demo-blocks-v1',blocks:rows}))),JSON.stringify(rows));
 assert.throws(()=>parse(JSON.stringify([rows[0],rows[0]])),/编号/);
 assert.throws(()=>parse('{broken'));
 assert.throws(()=>parse('{"not":"document"}'),/需要/);
});
test('library distribution does not inject demo analytics',()=>{
 const js=fs.readFileSync('dist/tiptap-editor.js','utf8');
 assert.equal(js.includes('portfolio-analytics'),false);assert.equal(js.includes('portfolioAnalytics'),false);
 assert.ok(fs.existsSync('dist/style.css'));
});
