import type { DealEdit, DealNew, DealPage } from '../api-types'
import { api } from '../api'
import { ChoiceField, TextField } from '../components/Fields'
import { say } from '../components/Messages'
import { Picker } from '../components/Picker'
import { isoDate } from '../lib/format'
import { stageOf, STAGES, type Stage } from '../lib/stages'
import { useContacts, useOrganizations } from '../queries'
import { FormFrame } from './FormFrame'
import { changedFields, useRecordForm } from './useRecordForm'

export type DealStart = { stage?: Stage; organization_id?: number; contact_id?: number }

type Values = {
  name: string
  value: string
  stage: Stage
  contact_id: number | null
  organization_id: number | null
  probability: string
  close_date: string
}

/** Dollars as people type them, such as $12,500. Undefined when it isn't a whole number. */
export function readDollars(text: string) {
  const digits = text.replace(/[$,\s]/g, '')
  return /^\d{1,13}$/.test(digits) ? Number(digits) : undefined
}

export function readProbability(text: string) {
  const digits = text.replace(/[%\s]/g, '')
  return /^\d{1,3}$/.test(digits) && Number(digits) <= 100 ? Number(digits) : undefined
}

const forBackend = (values: Values): DealNew => ({
  ...values,
  value: readDollars(values.value)!,
  // Won and Lost have their own, and an empty one means the usual.
  probability: stageOf(values.stage).open ? (readProbability(values.probability) ?? null) : null,
  close_date: values.close_date || null,
})

/** What to send for an edit: only the fields that changed. */
export function dealChanges(before: Values, after: Values): DealEdit {
  const all = forBackend(after)
  const changes = Object.fromEntries(
    Object.keys(changedFields(before, after)).map(field => [field, all[field as keyof DealNew]]),
  ) as DealEdit
  // A new stage would replace these, so send what the form shows.
  if (changes.stage) Object.assign(changes, { probability: all.probability, close_date: all.close_date })
  if (!stageOf(after.stage).open) delete changes.probability
  return changes
}

function blankDeal(given: DealStart = {}): Values {
  const stage = given.stage ?? 'new'
  const { open, probability } = stageOf(stage)
  return {
    name: '',
    value: '',
    stage,
    contact_id: given.contact_id ?? null,
    organization_id: given.organization_id ?? null,
    probability: String(probability),
    close_date: open ? '' : isoDate(),
  }
}

const valuesOf = (record: DealPage): Values => ({
  name: record.name,
  value: record.value.toLocaleString('en-US'),
  stage: record.stage,
  contact_id: record.contact?.id ?? null,
  organization_id: record.organization?.id ?? null,
  probability: String(record.probability),
  close_date: record.close_date ?? '',
})

/** What moving to a stage changes. The backend applies the same rules, so the form shows what will be saved. */
function movedTo(stage: Stage, current: Values, saved?: Values): Pick<Values, 'probability' | 'close_date'> {
  if (stage === saved?.stage) return { probability: saved.probability, close_date: saved.close_date }
  const { open, probability } = stageOf(stage)
  let { close_date } = current
  if (!open) close_date = isoDate()
  else if (!stageOf(current.stage).open) close_date = saved && stageOf(saved.stage).open ? saved.close_date : ''
  return { probability: String(probability), close_date }
}

export function DealForm({
  record,
  start: given,
  onClose,
}: {
  record?: DealPage
  start?: DealStart
  onClose: () => void
}) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  const { form, submit, saving, problem, messageFor, opened } = useRecordForm({
    start: record ? valuesOf(record) : blankDeal(given),
    save: (values, opened) =>
      record ? api.deals.edit(record.id, dealChanges(opened, values)) : api.deals.add(forBackend(values)),
    onSaved: () => {
      say(record ? 'Deal saved' : 'Deal added')
      onClose()
    },
  })
  const stage = form.watch('stage')
  const { open } = stageOf(stage)

  const changeStage = (next: Stage) => {
    const { probability, close_date } = movedTo(next, form.getValues(), record && opened)
    form.setValue('stage', next)
    form.setValue('probability', probability)
    // Setting the same date again would wipe one that's half typed.
    if (close_date !== form.getValues('close_date')) form.setValue('close_date', close_date)
    form.clearErrors(['probability', 'close_date'])
  }

  const changeContact = (id: number | null) => {
    form.setValue('contact_id', id)
    const organization = contacts.data?.find(contact => contact.id === id)?.organization
    if (organization && form.getValues('organization_id') === null) form.setValue('organization_id', organization.id)
  }

  return (
    <FormFrame
      what="deal"
      action={record ? 'Save deal' : 'Add deal'}
      onSubmit={submit}
      onCancel={onClose}
      saving={saving}
      problem={problem}
    >
      <TextField
        label="Name"
        required
        error={messageFor('name')}
        {...form.register('name', { validate: value => !!value.trim() || 'Enter a name.' })}
      />
      <TextField
        label="Value"
        required
        before="$"
        inputMode="numeric"
        error={messageFor('value')}
        {...form.register('value', {
          validate: value => readDollars(value) !== undefined || 'Enter a value in whole dollars, zero or more.',
        })}
      />
      <Picker
        label="Main contact"
        none="No main contact"
        choices={contacts.data?.map(({ id, name, organization }) => ({ id, name, note: organization?.name }))}
        value={form.watch('contact_id')}
        error={messageFor('contact_id')}
        onChange={changeContact}
      />
      <Picker
        label="Organization"
        none="No organization"
        choices={organizations.data}
        value={form.watch('organization_id')}
        error={messageFor('organization_id')}
        onChange={id => form.setValue('organization_id', id)}
      />
      <ChoiceField
        label="Stage"
        choices={STAGES}
        error={messageFor('stage')}
        hint={stage === 'won' ? 'The main contact becomes a customer.' : undefined}
        {...form.register('stage')}
        onChange={event => changeStage(event.target.value as Stage)}
      />
      <div className="grid grid-cols-[1fr_1.4fr] items-start gap-4">
        <TextField
          label="Probability %"
          required
          inputMode="numeric"
          disabled={!open}
          error={messageFor('probability')}
          {...form.register('probability', {
            validate: value =>
              !value.trim() || readProbability(value) !== undefined || 'Enter a whole number from 0 to 100.',
          })}
        />
        <TextField
          label={open ? 'Expected close date' : 'Close date'}
          type="date"
          required={!open}
          max={open ? undefined : isoDate()}
          error={messageFor('close_date')}
          {...form.register('close_date', {
            validate: value => {
              if (open) return true
              if (!value) return 'A won or lost deal needs a close date.'
              return value <= isoDate() || "A won or lost deal can't have a close date in the future."
            },
          })}
        />
      </div>
    </FormFrame>
  )
}
