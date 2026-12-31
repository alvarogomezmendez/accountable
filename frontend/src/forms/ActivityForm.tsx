import type { Activity, ActivityEdit } from '../api-types'
import { api } from '../api'
import { Button } from '../components/Button'
import { FIELD, TextField } from '../components/Fields'
import { say } from '../components/Messages'
import { TYPES, type LoggedType } from '../lib/activities'
import { fromTimeField, toTimeField } from '../lib/format'
import { changedFields, useRecordForm } from './useRecordForm'

type Props =
  | { on: { contact_id: number } | { deal_id: number }; record?: undefined; onClose?: undefined }
  | { on?: undefined; record: Activity; onClose: () => void }

/** Logs a note, call or email, or edits one. */
export function ActivityForm({ on, record, onClose }: Props) {
  const blank = () => ({
    type: (record?.type ?? 'note') as LoggedType,
    description: record?.description ?? '',
    occurred_at: toTimeField(record ? new Date(record.occurred_at) : new Date()),
    follow_up_date: record?.follow_up_date ?? '',
  })
  const { form, submit, saving, problem, messageFor, restart } = useRecordForm({
    start: blank(),
    save: (values, opened) => {
      const { occurred_at: time, follow_up_date: date } = values
      if (!record) {
        // Left alone, it happened when it's saved, and not when the page was opened.
        const occurred_at = time === opened.occurred_at ? null : fromTimeField(time)
        return api.addActivity({ ...values, occurred_at, follow_up_date: date || null, ...on })
      }
      const changes: ActivityEdit = changedFields(opened, values)
      if (changes.occurred_at) changes.occurred_at = fromTimeField(time)
      if (changes.follow_up_date !== undefined) changes.follow_up_date = date || null
      return api.editActivity(record.id, changes)
    },
    onSaved: () => {
      say(record ? 'Activity saved' : 'Activity logged')
      if (record) onClose()
      else restart(blank())
    },
  })
  const type = form.watch('type')

  return (
    <form noValidate onSubmit={submit} aria-label={record ? 'Edit activity' : 'Log activity'} className="grid gap-4">
      {problem && (
        <p role="alert" className="rounded-lg bg-raspberry-tint px-4 py-3 font-medium text-raspberry-dark">
          Couldn't save the activity. {problem}
        </p>
      )}
      <fieldset className="flex w-fit rounded-lg bg-page p-1">
        <legend className="sr-only">Type</legend>
        {TYPES.map(({ id, name }) => (
          <label
            key={id}
            className="cursor-pointer rounded-md px-3.5 py-1.5 font-medium text-quiet hover:text-ink has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cerulean"
          >
            <input type="radio" value={id} className="sr-only" {...form.register('type')} />
            {name}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <textarea
          rows={3}
          aria-label="Description"
          aria-invalid={!!messageFor('description')}
          placeholder={
            { note: 'What do you want to remember?', call: 'What did you talk about?', email: 'What was it about?' }[
              type
            ]
          }
          className={`${FIELD} resize-y py-2.5`}
          {...form.register('description', { validate: value => !!value.trim() || 'Enter a description.' })}
        />
        {messageFor('description') && (
          <p className="text-[13px] font-medium text-raspberry-dark">{messageFor('description')}</p>
        )}
      </div>
      <div className="grid grid-cols-2 items-start gap-4">
        <TextField
          label="When"
          type="datetime-local"
          required
          error={messageFor('occurred_at')}
          {...form.register('occurred_at', {
            validate: value => {
              if (!value) return 'Enter a date and time.'
              return (
                new Date(value) <= new Date() ||
                "This can't be in the future. Use a follow-up date for something still to do."
              )
            },
          })}
        />
        <TextField
          label="Follow-up date"
          type="date"
          error={messageFor('follow_up_date')}
          {...form.register('follow_up_date')}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="small" disabled={saving}>
          {record ? 'Save activity' : 'Log activity'}
        </Button>
        {record && (
          <Button kind="soft" size="small" onClick={onClose}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
