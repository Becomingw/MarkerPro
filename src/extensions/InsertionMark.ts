import { Mark, mergeAttributes } from '@tiptap/core'

export interface InsertionOptions {
  HTMLAttributes: Record<string, any>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    insertion: {
      /**
       * Set an insertion mark
       */
      setInsertion: () => ReturnType
      /**
       * Toggle an insertion mark
       */
      toggleInsertion: () => ReturnType
      /**
       * Unset an insertion mark
       */
      unsetInsertion: () => ReturnType
    }
  }
}

export const InsertionMark = Mark.create<InsertionOptions>({
  name: 'insertion',

  addOptions() {
    return {
      HTMLAttributes: {
        class: 'insertion',
        style: 'color: #43e97b',
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: element => {
          if (typeof element === 'string') return false
          const e = element as HTMLElement
          const colorMatch = e.style.color && (e.style.color === 'rgb(67, 233, 123)' || e.style.color === '#43e97b')
          return colorMatch || e.classList.contains('insertion') ? null : false
        },
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0]
  },

  addCommands() {
    return {
      setInsertion: () => ({ commands }) => {
        return commands.setMark(this.name)
      },
      toggleInsertion: () => ({ commands }) => {
        return commands.toggleMark(this.name)
      },
      unsetInsertion: () => ({ commands }) => {
        return commands.unsetMark(this.name)
      },
    }
  },
})
