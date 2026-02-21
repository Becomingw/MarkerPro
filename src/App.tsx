import { useState, useCallback, useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Markdown } from 'tiptap-markdown'
import { InsertionMark } from './extensions/InsertionMark'
import { CommentMark } from './extensions/CommentMark'
import { exportReviewMarkdown, importReviewMarkdown } from './criticmark'
import {
  Bold,
  Italic,
  Strikethrough,
  MessageSquarePlus,
  PlusCircle,
  Download,
  Upload,
  MessageCircle,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  X,
  Sun,
  Moon,
} from 'lucide-react'
import './App.css'

interface CommentData {
  id: string
  text: string
  timestamp: Date
}

function App() {
  const [comments, setComments] = useState<CommentData[]>([])
  const [showMarkdown, setShowMarkdown] = useState(false)
  const [markdownOutput, setMarkdownOutput] = useState('')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    return (localStorage.getItem('marker-theme') as 'dark' | 'light') || 'dark'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('marker-theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark')

  // Comment modal state
  const [commentModalOpen, setCommentModalOpen] = useState(false)
  const [commentInput, setCommentInput] = useState('')
  const [pendingCommentId, setPendingCommentId] = useState<string | null>(null)
  const savedSelectionRef = useRef<{ from: number; to: number } | null>(null)
  const commentInputRef = useRef<HTMLTextAreaElement>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        strike: {
          HTMLAttributes: {
            class: 'deletion',
          },
        },
      }),
      Markdown.configure({
        html: true,
        transformPastedText: true,
      }),
      InsertionMark,
      CommentMark,
    ],
    content: `<h1>Markdown Review Prototype</h1>
<p>Welcome to <strong>MarkerPro</strong>, a WYSIWYG Markdown document reviewer.</p>
<h2>How to use</h2>
<ul>
<li>Select text and click the <strong>strikethrough</strong> button to mark it for <s>deletion</s></li>
<li>Select text and click the <strong>plus</strong> button to mark it as an <span class="insertion" style="color: #43e97b">addition</span></li>
<li>Select text and click the <strong>comment</strong> button to annotate it with a <span data-comment-id="example-1" class="comment-mark">comment</span></li>
</ul>
<blockquote><p>Tip: You can import an existing <code>.md</code> file and export the reviewed result.</p></blockquote>`,
  })

  useEffect(() => {
    setComments([
      {
        id: 'example-1',
        text: 'This is an example comment — try adding your own!',
        timestamp: new Date(),
      },
    ])
  }, [])

  const addComment = useCallback(() => {
    if (!editor) return
    const { from, to } = editor.state.selection
    if (from === to) {
      // No selection — do nothing silently
      return
    }
    // Save selection and open the modal
    savedSelectionRef.current = { from, to }
    const commentId = `c-${Date.now().toString(36)}`
    setPendingCommentId(commentId)
    setCommentInput('')
    setCommentModalOpen(true)
    // Focus the textarea after the modal renders
    setTimeout(() => commentInputRef.current?.focus(), 50)
  }, [editor])

  const confirmComment = useCallback(() => {
    if (!editor || !pendingCommentId || !commentInput.trim()) return
    // Restore the saved selection
    if (savedSelectionRef.current) {
      const { from, to } = savedSelectionRef.current
      editor.chain().focus().setTextSelection({ from, to }).setComment(pendingCommentId).run()
    }
    setComments((prev) => [
      ...prev,
      { id: pendingCommentId, text: commentInput.trim(), timestamp: new Date() },
    ])
    setCommentModalOpen(false)
    setPendingCommentId(null)
    setCommentInput('')
    savedSelectionRef.current = null
  }, [editor, pendingCommentId, commentInput])

  const cancelComment = useCallback(() => {
    setCommentModalOpen(false)
    setPendingCommentId(null)
    setCommentInput('')
    savedSelectionRef.current = null
    editor?.commands.focus()
  }, [editor])

  const deleteComment = useCallback(
    (id: string) => {
      setComments((prev) => prev.filter((c) => c.id !== id))
      // Also remove the mark from the editor
      if (!editor) return
      const { doc, tr } = editor.state
      doc.descendants((node, pos) => {
        node.marks.forEach((mark) => {
          if (mark.type.name === 'comment' && mark.attrs.commentId === id) {
            tr.removeMark(pos, pos + node.nodeSize, mark.type)
          }
        })
      })
      editor.view.dispatch(tr)
    },
    [editor]
  )

  const toggleMarkdownView = () => {
    if (!editor) return
    const next = !showMarkdown
    setShowMarkdown(next)
    if (next) {
      setMarkdownOutput(exportReviewMarkdown(editor.state.doc, comments))
    }
  }

  const exportMarkdown = () => {
    if (!editor) return
    const md = exportReviewMarkdown(editor.state.doc, comments)
    const blob = new Blob([md], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'reviewed_document.md'
    a.click()
    URL.revokeObjectURL(url)
  }

  const importMarkdown = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.md,.markdown,.txt'
    input.onchange = (e: Event) => {
      const target = e.target as HTMLInputElement
      const file = target.files?.[0]
      if (file && editor) {
        const reader = new FileReader()
        reader.onload = (re) => {
          const raw = re.target?.result as string
          const { text, comments: parsed } = importReviewMarkdown(raw)
          editor.commands.setContent(text)
          if (parsed.length > 0) {
            setComments(parsed.map(c => ({ ...c, timestamp: new Date() })))
          }
        }
        reader.readAsText(file)
      }
    }
    input.click()
  }

  if (!editor) {
    return (
      <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-display)', fontStyle: 'italic' }}>Loading editor...</p>
      </div>
    )
  }

  return (
    <div className="app-container">
      <header className="app-header">
        <h1 className="app-title">MarkerPro</h1>
        <div className="header-actions">
          <button className="btn-header" onClick={importMarkdown}>
            <Upload size={14} /> 导入
          </button>
          <button className="btn-header" onClick={exportMarkdown}>
            <Download size={14} /> 导出
          </button>
          <button className={`btn-header ${showMarkdown ? 'active' : ''}`} onClick={toggleMarkdownView}>
            {showMarkdown ? '返回编辑' : '查看 Markdown'}
          </button>
          <button className="theme-toggle" onClick={toggleTheme} title={theme === 'dark' ? '切换到日间模式' : '切换到夜间模式'}>
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      <div className="app-main">
        {/* Editor Workspace */}
        <div className="editor-workspace">
          <div className="toolbar">
            {/* Formatting group */}
            <button
              onClick={() => editor.chain().focus().toggleBold().run()}
              className={`toolbar-btn ${editor.isActive('bold') ? 'active' : ''}`}
              title="加粗"
            >
              <Bold size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleItalic().run()}
              className={`toolbar-btn ${editor.isActive('italic') ? 'active' : ''}`}
              title="斜体"
            >
              <Italic size={16} />
            </button>

            <div className="toolbar-divider" />

            {/* Headings */}
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              className={`toolbar-btn ${editor.isActive('heading', { level: 1 }) ? 'active' : ''}`}
              title="一级标题"
            >
              <Heading1 size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              className={`toolbar-btn ${editor.isActive('heading', { level: 2 }) ? 'active' : ''}`}
              title="二级标题"
            >
              <Heading2 size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              className={`toolbar-btn ${editor.isActive('heading', { level: 3 }) ? 'active' : ''}`}
              title="三级标题"
            >
              <Heading3 size={16} />
            </button>

            <div className="toolbar-divider" />

            {/* Lists & blocks */}
            <button
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              className={`toolbar-btn ${editor.isActive('bulletList') ? 'active' : ''}`}
              title="无序列表"
            >
              <List size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              className={`toolbar-btn ${editor.isActive('orderedList') ? 'active' : ''}`}
              title="有序列表"
            >
              <ListOrdered size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              className={`toolbar-btn ${editor.isActive('blockquote') ? 'active' : ''}`}
              title="引用"
            >
              <Quote size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleCode().run()}
              className={`toolbar-btn ${editor.isActive('code') ? 'active' : ''}`}
              title="行内代码"
            >
              <Code size={16} />
            </button>

            <div className="toolbar-divider" />

            {/* --- Review Tools --- */}
            <span className="toolbar-label">审阅:</span>
            <button
              onClick={() => editor.chain().focus().toggleStrike().run()}
              className={`toolbar-btn review-btn deletion-btn ${editor.isActive('strike') ? 'active' : ''}`}
              title="标记删除 (删除线)"
            >
              <Strikethrough size={16} />
            </button>
            <button
              onClick={() => editor.chain().focus().toggleInsertion().run()}
              className={`toolbar-btn review-btn insertion-btn ${editor.isActive('insertion') ? 'active' : ''}`}
              title="标记新增"
            >
              <PlusCircle size={16} />
            </button>
            <button
              onClick={addComment}
              className="toolbar-btn review-btn comment-btn"
              title="添加批注"
            >
              <MessageSquarePlus size={16} />
            </button>
          </div>

          <div className="editor-container">
            {showMarkdown ? (
              <pre className="markdown-preview">
                {markdownOutput}
              </pre>
            ) : (
              <EditorContent editor={editor} />
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="sidebar">
          <div className="sidebar-header">
            <MessageCircle size={15} /> 批注列表
          </div>
          <div className="sidebar-content">
            {comments.length === 0 ? (
              <div className="empty-state">
                <MessageSquarePlus size={28} opacity={0.3} />
                <p>暂无批注。选择文字后点击批注图标添加。</p>
              </div>
            ) : (
              <div className="comment-list">
                {comments.map((c) => (
                  <div key={c.id} className="comment-card">
                    <div className="comment-card-header">
                      <span className="comment-card-id">#{c.id.slice(-4)}</span>
                      <button
                        className="comment-delete-btn"
                        onClick={() => deleteComment(c.id)}
                        title="删除批注"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="comment-card-text">{c.text}</div>
                    <div className="comment-card-time">
                      {c.timestamp.toLocaleDateString()} {c.timestamp.toLocaleTimeString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comment Input Modal */}
      {commentModalOpen && (
        <div className="modal-overlay" onClick={cancelComment}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">添加批注</div>
            <textarea
              ref={commentInputRef}
              className="modal-textarea"
              placeholder="请输入批注内容..."
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  confirmComment()
                }
                if (e.key === 'Escape') {
                  cancelComment()
                }
              }}
              rows={3}
            />
            <div className="modal-actions">
              <button className="modal-btn modal-btn-cancel" onClick={cancelComment}>取消</button>
              <button className="modal-btn modal-btn-confirm" onClick={confirmComment} disabled={!commentInput.trim()}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
