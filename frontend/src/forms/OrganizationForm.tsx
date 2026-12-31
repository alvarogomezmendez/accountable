import type { OrganizationPage } from '../api-types'
import { api } from '../api'
import { LongTextField, TextField } from '../components/Fields'
import { say } from '../components/Messages'
import { FormFrame } from './FormFrame'
import { changedFields, useRecordForm } from './useRecordForm'

export function OrganizationForm({ record, onClose }: { record?: OrganizationPage; onClose: () => void }) {
  const start = {
    name: record?.name ?? '',
    website: record?.website ?? '',
    industry: record?.industry ?? '',
    notes: record?.notes ?? '',
  }
  const { form, submit, saving, problem, messageFor } = useRecordForm({
    start,
    save: (values, opened) =>
      record ? api.organizations.edit(record.id, changedFields(opened, values)) : api.organizations.add(values),
    onSaved: () => {
      say(record ? 'Organization saved' : 'Organization added')
      onClose()
    },
  })
  return (
    <FormFrame
      what="organization"
      action={record ? 'Save organization' : 'Add organization'}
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
        label="Website"
        placeholder="www.example.com"
        error={messageFor('website')}
        {...form.register('website')}
      />
      <TextField label="Industry" error={messageFor('industry')} {...form.register('industry')} />
      <LongTextField label="Notes" rows={6} error={messageFor('notes')} {...form.register('notes')} />
    </FormFrame>
  )
}
