import { Command } from 'cmdk'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { Field, FIELD } from './Fields'
import { Icon } from './icons'

type Choice = { id: number; name: string; note?: string | null }

/** Picks one record from a list that can be searched by typing. */
export function Picker({
  label,
  error,
  choices,
  value,
  none,
  onChange,
}: {
  label: string
  error?: string
  /** Undefined while they're loading. */
  choices: Choice[] | undefined
  value: number | null
  /** The choice that leaves the field empty, such as "No organization". */
  none: string
  onChange: (id: number | null) => void
}) {
  const [open, setOpen] = useState(false)
  // In the page only while it's open. cmdk gives it its id.
  const [list, setList] = useState<HTMLDivElement | null>(null)
  const chosen = choices?.find(choice => choice.id === value)
  const pick = (id: number | null) => {
    onChange(id)
    setOpen(false)
  }
  return (
    <Field label={label} error={error}>
      {props => (
        <Popover.Root open={open} onOpenChange={setOpen} modal>
          <Popover.Trigger asChild>
            <button
              type="button"
              role="combobox"
              aria-expanded={open}
              aria-controls={list?.id}
              {...props}
              className={`${FIELD} flex h-[42px] items-center justify-between gap-2 text-left`}
            >
              <span className={`truncate ${chosen ? '' : 'text-quiet'}`}>
                {chosen?.name ?? (value === null ? none : 'Loading')}
              </span>
              <Icon name="down" className="text-quiet" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              sideOffset={6}
              className="z-60 w-(--radix-popover-trigger-width) animate-fade-in rounded-[10px] bg-white p-1.5 shadow-float outline-none"
            >
              <Command
                label={label}
                defaultValue={value === null ? undefined : String(value)}
                filter={(_, search, words) =>
                  words?.some(word => word.toLowerCase().includes(search.trim().toLowerCase())) ? 1 : 0
                }
              >
                <Command.Input
                  placeholder="Search"
                  // The best match is at the top, which may be above what was in view.
                  onValueChange={() => requestAnimationFrame(() => list?.scrollTo({ top: 0 }))}
                  className="h-10 w-full rounded-lg bg-page px-3 outline-none placeholder:text-quiet"
                />
                <Command.List ref={setList} className="mt-1.5 max-h-[264px] overflow-y-auto">
                  <Command.Empty className="px-3 py-5 text-center text-quiet">Nothing matches</Command.Empty>
                  <Command.Item value="none" keywords={[none]} onSelect={() => pick(null)} className={ITEM}>
                    <span className="text-quiet">{none}</span>
                  </Command.Item>
                  {choices?.map(({ id, name, note }) => (
                    <Command.Item
                      key={id}
                      value={String(id)}
                      keywords={[name, note ?? '']}
                      onSelect={() => pick(id)}
                      className={ITEM}
                    >
                      <span className="truncate">{name}</span>
                      {note && <span className="ml-auto max-w-[45%] truncate text-[13px] text-quiet">{note}</span>}
                      {id === value && <Icon name="check" className={note ? '' : 'ml-auto'} />}
                    </Command.Item>
                  ))}
                </Command.List>
              </Command>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  )
}

const ITEM = 'flex min-h-9 cursor-pointer items-center gap-3 rounded-md px-3 py-1.5 data-[selected=true]:bg-page'
