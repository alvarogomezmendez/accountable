import type { FormEventHandler, ReactNode } from 'react'
import { Button } from '../components/Button'

/** A form's fields, with its buttons always in view below them. */
export function FormFrame({
  what,
  action,
  onSubmit,
  onCancel,
  saving,
  problem,
  children,
}: {
  what: string
  action: string
  onSubmit: FormEventHandler
  onCancel: () => void
  saving: boolean
  problem?: string
  children: ReactNode
}) {
  return (
    <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="grid flex-1 content-start gap-5 overflow-y-auto px-7 py-2">
        {problem && (
          <p role="alert" className="rounded-lg bg-raspberry-tint px-4 py-3 font-medium text-raspberry-dark">
            Couldn't save the {what}. {problem}
          </p>
        )}
        {children}
      </div>
      <div className="flex gap-2 px-7 py-5">
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving' : action}
        </Button>
        <Button kind="soft" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
