import type { Node as PmNode } from '@tiptap/pm/model'

interface CommentInfo { id: string; text: string }

// ====== EXPORT: ProseMirror Doc → CriticMarkup Markdown ======

export function exportReviewMarkdown(
  doc: PmNode,
  comments: CommentInfo[]
): string {
  const commentMap = new Map(comments.map(c => [c.id, c.text]))
  const blocks: string[] = []
  doc.forEach(child => {
    blocks.push(serializeBlock(child, commentMap, ''))
  })
  return blocks.join('\n\n').trim() + '\n'
}

function serializeBlock(
  node: PmNode,
  cm: Map<string, string>,
  prefix: string
): string {
  switch (node.type.name) {
    case 'heading':
      return prefix + '#'.repeat(node.attrs.level) + ' ' + serializeInline(node, cm)
    case 'paragraph':
      return prefix + serializeInline(node, cm)
    case 'bulletList':
      return serializeList(node, cm, prefix, false)
    case 'orderedList':
      return serializeList(node, cm, prefix, true)
    case 'blockquote':
      return serializeBlockquote(node, cm, prefix)
    case 'codeBlock':
      return prefix + '```\n' + node.textContent + '\n```'
    case 'horizontalRule':
      return prefix + '---'
    default:
      return prefix + serializeInline(node, cm)
  }
}

function serializeList(
  node: PmNode,
  cm: Map<string, string>,
  prefix: string,
  ordered: boolean
): string {
  const items: string[] = []
  let idx = 1
  node.forEach(li => {
    const bullet = ordered ? `${idx++}. ` : '- '
    const parts: string[] = []
    li.forEach(child => {
      parts.push(serializeBlock(child, cm, ''))
    })
    const text = parts.join('\n' + prefix + '  ')
    items.push(prefix + bullet + text)
  })
  return items.join('\n')
}

function serializeBlockquote(
  node: PmNode,
  cm: Map<string, string>,
  prefix: string
): string {
  const lines: string[] = []
  node.forEach(child => {
    lines.push(serializeBlock(child, cm, ''))
  })
  return lines.map(l => prefix + '> ' + l).join('\n')
}

function serializeInline(node: PmNode, cm: Map<string, string>): string {
  let result = ''
  node.forEach(child => {
    if (child.isText) {
      result += applyMarks(child.text || '', child.marks, cm)
    } else if (child.type.name === 'hardBreak') {
      result += '\n'
    }
  })
  return result
}

function applyMarks(
  text: string,
  marks: readonly any[],
  cm: Map<string, string>
): string {
  let out = text
  let hasDeletion = false
  let hasInsertion = false
  let commentId: string | null = null

  for (const mark of marks) {
    switch (mark.type.name) {
      case 'bold': out = `**${out}**`; break
      case 'italic': out = `*${out}*`; break
      case 'code': out = `\`${out}\``; break
      case 'link': out = `[${out}](${mark.attrs.href})`; break
      case 'strike': hasDeletion = true; break
      case 'insertion': hasInsertion = true; break
      case 'comment': commentId = mark.attrs.commentId; break
    }
  }

  if (hasDeletion) out = `{--${out}--}`
  if (hasInsertion) out = `{++${out}++}`
  if (commentId) {
    const cText = cm.get(commentId) || ''
    out = `{==${out}==}{>>${cText}<<}`
  }

  return out
}

// ====== IMPORT: CriticMarkup Markdown → HTML + Comments ======

export function importReviewMarkdown(
  md: string
): { text: string; comments: CommentInfo[] } {
  const comments: CommentInfo[] = []

  // 1. Comments: {==text==}{>>comment<<}
  let result = md.replace(
    /\{==([\s\S]*?)==\}\{>>([\s\S]*?)<<\}/g,
    (_, text, comment) => {
      const id = `c-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
      comments.push({ id, text: comment })
      return `<span data-comment-id="${id}" class="comment-mark">${text}</span>`
    }
  )

  // 2. Deletions: {--text--}
  result = result.replace(
    /\{--([\s\S]*?)--\}/g,
    (_, text) => `<s class="deletion">${text}</s>`
  )

  // 3. Insertions: {++text++}
  result = result.replace(
    /\{\+\+([\s\S]*?)\+\+\}/g,
    (_, text) => `<span class="insertion" style="color: #43e97b">${text}</span>`
  )

  return { text: result, comments }
}
