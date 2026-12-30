import type { ContactPage } from '../api-types'
import { api } from '../api'
import { ChoiceField, TextField } from '../components/Fields'
import { say } from '../components/Messages'
import { Picker } from '../components/Picker'
import { STATUSES, type Status } from '../lib/stages'
import { useOrganizations } from '../queries'
import { FormFrame } from './FormFrame'
import { changedFields, useRecordForm } from './useRecordForm'

export type ContactStart = { organization_id?: number }

export function ContactForm({ record, start: given, onClose }: { record?: ContactPage; start?: ContactStart; onClose: () => void }) {
  const organizations = useOrganizations()
  const start = {
    name: record?.name ?? '',
    organization_id: record?.organization?.id ?? given?.organization_id ?? null,
    job_title: record?.job_title ?? '',
    email: record?.email ?? '',
    phone: record?.phone ?? '',
    status: (record?.status ?? 'lead') as Status,
  }
  const { form, submit, saving, problem, messageFor } = useRecordForm({
    start,
    save: (values, opened) => (record ? api.contacts.edit(record.id, changedFields(opened, values)) : api.contacts.add(values)),
    onSaved: () => {
      say(record ? 'Contact saved' : 'Contact added')
      onClose()
    },
  })
  return (
    <FormFrame what="contact" action={record ? 'Save contact' : 'Add contact'} onSubmit={submit} onCancel={onClose} saving={saving} problem={problem}>
      <TextField label="Name" required error={messageFor('name')} {...form.register('name', { validate: value => !!value.trim() || 'Enter a name.' })} />
      <Picker
        label="Organization"
        none="No organization"
        choices={organizations.data}
        value={form.watch('organization_id')}
        error={messageFor('organization_id')}
        onChange={id => form.setValue('organization_id', id)}
      />
      <TextField label="Job title" error={messageFor('job_title')} {...form.register('job_title')} />
      <TextField label="Email" type="email" placeholder="name@example.com" error={messageFor('email')} {...form.register('email')} />
      <TextField label="Phone" type="tel" error={messageFor('phone')} {...form.register('phone')} />
      <ChoiceField label="Status" choices={STATUSES} error={messageFor('status')} {...form.register('status')} />
    </FormFrame>
  )
}
