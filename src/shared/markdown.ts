import { marked } from 'marked'

// gfm（表格/删除线等）默认开；breaks 让单换行即换行，贴合在 textarea 里随手写
marked.setOptions({ gfm: true, breaks: true })

/**
 * 备注 markdown → HTML。数据全部本地自录（无外部写入方），
 * innerHTML 注入的自伤风险可接受 —— 见 architecture spec「备注渲染」。
 */
export function renderMarkdown(src: string): string {
  return marked.parse(src, { async: false })
}
