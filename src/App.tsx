import React, { useEffect, useMemo, useRef, useState } from 'react'
import Editor, { docToBlocks } from './Editor'
import { EditorLocale } from './Editor/locale'
import type { Block } from './Editor/types'
import { DemoDocumentError, readDemoDocument } from './demo-document'
import { demoDocument, demoText } from './locales/demo'
import { normalizeLanguage, readLanguagePreference, rememberLanguage, resolveLanguage } from './locales/preference'
import type { Language } from './locales/preference'

type DocumentState = { kind: 'sample' } | { kind: 'user'; blocks: Block[] }
type Notice = 'ready' | 'saved' | 'restored' | 'downloaded' | 'imported'
type ImportIssue = 'tooLarge' | 'invalidNodes' | 'invalidFormat' | 'invalidBlock' | 'unreadable'

const sample: DocumentState = { kind: 'sample' }

function languageFromPage(): Language {
  const params = new URLSearchParams(location.search)
  return resolveLanguage({
    explicit: params.get('lang') || params.get('locale'),
    remembered: readLanguagePreference(),
    browser: navigator.languages.length ? navigator.languages : navigator.language,
  })
}

function copyDocument(document: DocumentState): DocumentState {
  return document.kind === 'sample' ? sample : structuredClone(document)
}

const App: React.FC = () => {
  const [language, setLanguage] = useState(languageFromPage)
  const samples = useMemo(() => ({
    zh: docToBlocks(demoDocument('zh')),
    en: docToBlocks(demoDocument('en')),
  }), [])
  const [documentState, setDocumentState] = useState<DocumentState>(sample)
  const [snapshot, setSnapshot] = useState<DocumentState>(sample)
  const [readOnly, setReadOnly] = useState(false)
  const [notice, setNotice] = useState<Notice>('ready')
  const [issue, setIssue] = useState<ImportIssue | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const blocks = documentState.kind === 'sample' ? samples[language] : documentState.blocks
  const copy = demoText[language]

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN'
    document.querySelectorAll('meta[name="description"],meta[name="twitter:description"],meta[property="og:description"]')
      .forEach((meta) => meta.setAttribute('content', copy.description))
    const privacy = document.querySelector('footer a[href="/portfolio-privacy.html"]')
    if (privacy) privacy.textContent = copy.privacy
  }, [language, copy])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const selected = normalizeLanguage(params.get('lang') || params.get('locale'))
    if (selected) rememberLanguage(selected)
    const sync = () => setLanguage(languageFromPage())
    addEventListener('popstate', sync)
    return () => removeEventListener('popstate', sync)
  }, [])

  function selectLanguage(next: Language) {
    setLanguage(next)
    const url = new URL(location.href)
    url.searchParams.set('lang', next)
    url.searchParams.delete('locale')
    history.replaceState(history.state, '', url)
    rememberLanguage(next)
  }

  function notify(next: Notice) {
    setIssue(null)
    setNotice(next)
  }

  function exportJson() {
    const url = URL.createObjectURL(new Blob([
      JSON.stringify({ schema: 'tiptap-demo-blocks-v1', blocks }, null, 2),
    ], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'tiptap-demo-document.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    notify('downloaded')
  }

  async function importJson(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 5 * 1024 * 1024) throw new DemoDocumentError('tooLarge')
      const next = readDemoDocument(await file.text())
      setSnapshot(copyDocument(documentState))
      setDocumentState({ kind: 'user', blocks: next })
      notify('imported')
    } catch (error) {
      setIssue(error instanceof DemoDocumentError ? error.reason : 'unreadable')
    } finally {
      event.target.value = ''
    }
  }

  return <div className="app">
    <header className="app-header" style={{ flexWrap: 'wrap', gap: 12 }}>
      <div><p className="eyebrow">{copy.demo}</p><h1>Tiptap Editor</h1></div>
      <div className="toolbar" style={{ flexWrap: 'wrap' }}>
        <div className="demo-language" role="group" aria-label={language === 'en' ? 'Website language' : '网站语言'}>
          <button type="button" lang="zh-CN" aria-pressed={language === 'zh'} onClick={() => selectLanguage('zh')}>中文</button>
          <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => selectLanguage('en')}>English</button>
        </div>
        <label className="toggle"><input type="checkbox" checked={readOnly} onChange={(event) => setReadOnly(event.target.checked)} /><span>{copy.readOnly}</span></label>
        <button className="btn" onClick={() => { setSnapshot(copyDocument(documentState)); notify('saved') }}>{copy.save}</button>
        <button className="btn" onClick={() => { setDocumentState(copyDocument(snapshot)); notify('restored') }}>{copy.restore}</button>
        <button className="btn" onClick={exportJson} data-analytics-action="material_download" data-analytics-content="export">{copy.export}</button>
        <button className="btn" onClick={() => input.current?.click()}>{copy.import}</button>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={importJson} />
      </div>
    </header>
    <p role="status">{issue ? copy.badImport + copy[issue] : copy[notice]}</p>
    <main className="demo-shell">
      <aside className="demo-sidebar" aria-label={copy.demoDetails}>
        <div><span className="status-dot" /><span>{copy.live}</span></div>
        <dl>
          <div><dt>{copy.blocks}</dt><dd>{blocks.length}</dd></div>
          <div><dt>{copy.mode}</dt><dd>{readOnly ? copy.readOnly : copy.editable}</dd></div>
          <div><dt>{copy.package}</dt><dd>@makesense2022/tiptap-editor</dd></div>
        </dl>
      </aside>
      <section className="editor-surface" aria-label={copy.editor} data-user-content>
        <EditorLocale.Provider value={language}>
          <Editor value={blocks} onChange={(next) => setDocumentState({ kind: 'user', blocks: next })} readOnly={readOnly} />
        </EditorLocale.Provider>
      </section>
    </main>
  </div>
}

export default App
