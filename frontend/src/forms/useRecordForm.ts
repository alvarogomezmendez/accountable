import { useState } from 'react'
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form'
import { ApiError } from '../api'
import { useSave } from '../queries'

/** The fields whose value differs from what the form opened with. */
export function changedFields<Values extends FieldValues>(before: Values, after: Values): Partial<Values> {
  return Object.fromEntries(
    Object.entries(after).filter(([field, value]) => value !== before[field]),
  ) as Partial<Values>
}

/**
 * A form that saves one record. If saving fails it stays open with everything that was typed,
 * and shows the backend's message beside each field, or above the form if it's about something else.
 */
export function useRecordForm<Values extends FieldValues>({
  start,
  save,
  onSaved,
}: {
  start: Values
  /** `opened` is what the form opened with, which stays the same if the record loads again meanwhile. */
  save: (values: Values, opened: Values) => Promise<unknown>
  onSaved: () => void
}) {
  const [problem, setProblem] = useState<string>()
  const [opened, setOpened] = useState(start)
  const form = useForm<Values>({ defaultValues: opened as DefaultValues<Values> })
  const { mutateAsync, isPending } = useSave((values: Values) => save(values, opened))

  /** Clears the form, to be used again. */
  const restart = (values: Values) => {
    setOpened(values)
    form.reset(values)
  }

  const submit = form.handleSubmit(async values => {
    setProblem(undefined)
    try {
      await mutateAsync(values as unknown as Values)
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields).filter(([field]) => field in opened) : []
      for (const [field, message] of fields) form.setError(field as Path<Values>, { message }, { shouldFocus: true })
      if (fields.length === 0) setProblem(error instanceof Error ? error.message : 'Try again.')
      return
    }
    onSaved()
  })

  const messageFor = (field: Path<Values>) => form.getFieldState(field, form.formState).error?.message

  return { form, submit, saving: isPending, problem, messageFor, opened, restart }
}
