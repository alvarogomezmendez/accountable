import { Dialog } from 'radix-ui'
import { type ReactNode } from 'react'
import { IconButton } from './Button'

/** A panel that slides in from the right, for adding and editing. */
export function SidePanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          // A click beside the panel would lose what's been typed.
          onInteractOutside={event => event.preventDefault()}
          onOpenAutoFocus={event => {
            // The first field, and not the Close button.
            const field = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('input, select, textarea')
            if (!field) return
            event.preventDefault()
            field.focus()
          }}
          className="fixed inset-y-0 right-0 z-50 flex w-[460px] animate-slide-in flex-col bg-white shadow-float outline-none"
        >
          <div className="flex items-center justify-between px-7 pt-6 pb-4">
            <Dialog.Title className="text-[24px]">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <IconButton icon="close" label="Close" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
