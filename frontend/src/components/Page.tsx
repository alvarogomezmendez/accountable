import { useEffect, type ReactNode } from 'react'

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Accountable`
  }, [title])
}

/** A section's page: a large title with its main action at the top right. */
export function Page({
  title,
  beside,
  action,
  children,
}: {
  title: string
  beside?: ReactNode
  action?: ReactNode
  children?: ReactNode
}) {
  useTitle(title)
  return (
    <main className="min-w-0 px-7 pt-[30px] pb-9">
      <header className="mb-[26px] flex min-h-[45px] items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <h1>{title}</h1>
          {beside}
        </div>
        {action}
      </header>
      {children}
    </main>
  )
}
