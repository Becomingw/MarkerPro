import { Mark, mergeAttributes } from '@tiptap/core'

export interface CommentOptions {
    HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        comment: {
            /**
             * Set a comment mark
             */
            setComment: (commentId: string) => ReturnType
            /**
             * Toggle a comment mark
             */
            toggleComment: (commentId: string) => ReturnType
            /**
             * Unset a comment mark
             */
            unsetComment: (commentId: string) => ReturnType
        }
    }
}

export const CommentMark = Mark.create<CommentOptions>({
    name: 'comment',

    addOptions() {
        return {
            HTMLAttributes: {},
        }
    },

    addAttributes() {
        return {
            commentId: {
                default: null,
                parseHTML: element => element.getAttribute('data-comment-id'),
                renderHTML: attributes => {
                    if (!attributes.commentId) {
                        return {}
                    }
                    return {
                        'data-comment-id': attributes.commentId,
                        class: 'comment-mark',
                    }
                },
            },
        }
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-comment-id]',
            },
        ]
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
    },

    addCommands() {
        return {
            setComment: (commentId: string) => ({ commands }: any) => {
                return commands.setMark(this.name, { commentId })
            },
            toggleComment: (commentId: string) => ({ commands }: any) => {
                return commands.toggleMark(this.name, { commentId })
            },
            unsetComment: (_commentId: string) => ({ commands }: any) => {
                return commands.unsetMark(this.name)
            },
        }
    },
})
