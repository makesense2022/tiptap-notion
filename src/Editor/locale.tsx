import { createContext, useContext } from 'react'
import type { Language } from '../locales/preference'

export const EditorLocale = createContext<Language>('zh')

const english: Record<string, string> = {
  '分数': 'Fraction', '上标': 'Superscript', '下标': 'Subscript',
  '积分': 'Integral', '求和': 'Sum', '极限': 'Limit',
  '公式编辑器': 'Equation editor', '块级显示': 'Display on a separate line',
  '输入 TeX 公式': 'Enter a TeX equation', '取消': 'Cancel', '确认': 'Confirm',
  '文本（段落）': 'Paragraph', '标题1': 'Heading 1', '标题2': 'Heading 2',
  '标题3': 'Heading 3', '无序列表': 'Bulleted list', '有序列表': 'Numbered list',
  '引用': 'Quote', '代码块': 'Code block', '分割线': 'Divider',
  '无匹配项': 'No matching blocks', '筛选...': 'Filter blocks…',
  '拖拽或点击打开菜单': 'Drag or click to open the menu',
  '转为 文本': 'Turn into paragraph', '转为 标题1': 'Turn into heading 1',
  '转为 标题2': 'Turn into heading 2', '转为 标题3': 'Turn into heading 3',
  '转为 无序列表': 'Turn into bulleted list', '转为 有序列表': 'Turn into numbered list',
  '转为 引用': 'Turn into quote', '转为 代码块': 'Turn into code block',
  '在上方插入一行': 'Insert a block above', '在下方插入一行': 'Insert a block below',
  '复制此行': 'Duplicate block', '删除此行': 'Delete block',
  '输入/唤起菜单': 'Type / to open the menu',
}

const translateEnglish = (text: string) => english[text] ?? text
const preserveText = (text: string) => text

export function useEditorText() {
  return useContext(EditorLocale) === 'en' ? translateEnglish : preserveText
}
