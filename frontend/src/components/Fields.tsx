import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Icon } from './icons'

export const FIELD =
  'w-full rounded-lg bg-page px-3 outline-offset-0 placeholder:text-quiet disabled:text-quiet aria-invalid:bg-raspberry-tint'

type Shared = { label: string; error?: string; hint?: string }

/** A label, a field, and the message about it. */
export function Field({
  label,
  error,
  hint,
  required,
  children,
}: Shared & {
  required?: boolean
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-medium">
        {label}
        {!required && <span className="font-normal text-quiet"> (optional)</span>}
      </label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={`text-[13px] ${error ? 'font-medium text-raspberry-dark' : 'text-quiet'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

export function TextField({
  label,
  error,
  hint,
  before,
  ...rest
}: Shared & { before?: string; ref?: Ref<HTMLInputElement> } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} error={error} hint={hint} required={rest.required}>
      {props => (
        <div className="relative">
          {before && <span className="num absolute inset-y-0 left-3 grid place-items-center text-quiet">{before}</span>}
          <input
            autoComplete="off"
            {...rest}
            {...props}
            required={undefined}
            aria-required={rest.required}
            className={`${FIELD} h-[42px] ${before ? 'num pl-7' : ''}`}
          />
        </div>
      )}
    </Field>
  )
}

export function LongTextField({
  label,
  error,
  hint,
  ...rest
}: Shared & { ref?: Ref<HTMLTextAreaElement> } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} error={error} hint={hint} required={rest.required}>
      {props => (
        <textarea
          rows={4}
          {...rest}
          {...props}
          required={undefined}
          aria-required={rest.required}
          className={`${FIELD} resize-y py-2.5`}
        />
      )}
    </Field>
  )
}

export function ChoiceField({
  label,
  error,
  hint,
  choices,
  ...rest
}: Shared & {
  choices: readonly { id: string; name: string }[]
  ref?: Ref<HTMLSelectElement>
} & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} error={error} hint={hint} required>
      {props => (
        <div className="relative">
          <select {...rest} {...props} className={`${FIELD} h-[42px] cursor-pointer appearance-none pr-9`}>
            {choices.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <Icon name="down" className="pointer-events-none absolute top-3 right-3 text-quiet" />
        </div>
      )}
    </Field>
  )
}
