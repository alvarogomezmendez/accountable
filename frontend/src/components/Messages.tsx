import { Toast } from 'radix-ui'
import { useSyncExternalStore } from 'react'
import { Icon } from './icons'

type Message = { id: number; text: string; problem: boolean }

let messages: Message[] = []
let lastId = 0
const listeners = new Set<() => void>()

function change(next: Message[]) {
  messages = next
  listeners.forEach(listener => listener())
}

// A new message takes the last one's place, but problems stay until they're closed or time out.
const show = (text: string, problem: boolean) =>
  change([...messages.filter(message => message.problem).slice(-2), { id: ++lastId, text, problem }])

/** Says a change was saved. Only call this once it has been. */
export const say = (text: string) => show(text, false)

/** Says what went wrong, such as "Couldn't move the deal." and why. */
export const sayProblem = (what: string, error: unknown) =>
  show(`${what} ${error instanceof Error ? error.message : 'Try again.'}`, true)

export const clearMessages = () => change([])

export function Messages() {
  const shown = useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => messages,
  )
  return (
    <Toast.Provider label="Message" swipeDirection="down">
      {shown.map(({ id, text, problem }) => (
        <Toast.Root
          key={id}
          duration={problem ? 10_000 : 4000}
          onOpenChange={open => !open && change(messages.filter(message => message.id !== id))}
          className={`flex animate-fade-in items-center gap-3 rounded-[10px] py-2.5 pr-2.5 pl-4 font-medium text-white shadow-float ${problem ? 'bg-raspberry-dark' : 'bg-ink'}`}
        >
          {!problem && <Icon name="check" />}
          <Toast.Description className="max-w-[60ch]">{text}</Toast.Description>
          <Toast.Close
            aria-label="Close message"
            className="ml-auto grid size-7 shrink-0 place-items-center rounded-md hover:bg-white/15"
          >
            <Icon name="close" size={16} />
          </Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport
        label="Messages"
        className="fixed bottom-6 left-1/2 z-60 grid -translate-x-1/2 gap-2 outline-none"
      />
    </Toast.Provider>
  )
}
