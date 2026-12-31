import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { SidePanel } from '../components/SidePanel'
import { Loaded } from '../components/States'
import { useContact, useDeal, useOrganization } from '../queries'
import { ContactForm, type ContactStart } from './ContactForm'
import { DealForm, type DealStart } from './DealForm'
import { OrganizationForm } from './OrganizationForm'

// The form for each kind of record, in its panel. With an id it edits that record, and without one it adds a new one.

type Props = { id?: number; onClose: () => void }

export function OrganizationPanel({ id, onClose }: Props) {
  return (
    <SidePanel title={id ? 'Edit organization' : 'Add organization'} onClose={onClose}>
      {id ? <EditOrganization id={id} onClose={onClose} /> : <OrganizationForm onClose={onClose} />}
    </SidePanel>
  )
}

export function ContactPanel({ id, start, onClose }: Props & { start?: ContactStart }) {
  return (
    <SidePanel title={id ? 'Edit contact' : 'Add contact'} onClose={onClose}>
      {id ? <EditContact id={id} onClose={onClose} /> : <ContactForm start={start} onClose={onClose} />}
    </SidePanel>
  )
}

export function DealPanel({ id, start, onClose }: Props & { start?: DealStart }) {
  return (
    <SidePanel title={id ? 'Edit deal' : 'Add deal'} onClose={onClose}>
      {id ? <EditDeal id={id} onClose={onClose} /> : <DealForm start={start} onClose={onClose} />}
    </SidePanel>
  )
}

type EditProps = { id: number; onClose: () => void }

function EditOrganization({ id, onClose }: EditProps) {
  return (
    <Record query={useOrganization(id)} what="the organization">
      {record => <OrganizationForm record={record} onClose={onClose} />}
    </Record>
  )
}

function EditContact({ id, onClose }: EditProps) {
  return (
    <Record query={useContact(id)} what="the contact">
      {record => <ContactForm record={record} onClose={onClose} />}
    </Record>
  )
}

function EditDeal({ id, onClose }: EditProps) {
  return (
    <Record query={useDeal(id)} what="the deal">
      {record => <DealForm record={record} onClose={onClose} />}
    </Record>
  )
}

function Record<Data>({
  query,
  what,
  children,
}: {
  query: UseQueryResult<Data>
  what: string
  children: (data: Data) => ReactNode
}) {
  // Waits for the latest, so the form never opens on what the record used to say.
  if (query.data !== undefined && query.isFetchedAfterMount) return children(query.data)
  return (
    <div className="px-7">
      <Loaded query={{ ...query, data: undefined } as UseQueryResult<Data>} what={what}>
        {() => null}
      </Loaded>
    </div>
  )
}
