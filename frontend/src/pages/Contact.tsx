import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { DeleteDialog } from '../components/DeleteDialog'
import { StatusLabel } from '../components/Labels'
import { LinkedDeals } from '../components/Linked'
import { Details, Panel, RecordPage, TextLink } from '../components/RecordPage'
import { Empty } from '../components/States'
import { Timeline } from '../components/Timeline'
import { ContactPanel, DealPanel } from '../forms/RecordPanel'
import { useContact } from '../queries'

const LINK = 'font-semibold text-cerulean-dark hover:underline'

export function Contact({ id }: { id: number }) {
  const query = useContact(id)
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete' | 'deal'>()
  const close = () => setOpen(undefined)
  return (
    <>
      <RecordPage
        section="contacts"
        query={query}
        labels={({ status }) => <StatusLabel status={status} />}
        onEdit={() => setOpen('edit')}
        onDelete={() => setOpen('delete')}
      >
        {({ organization, job_title, email, phone, deals }) => (
          <div className="grid grid-cols-2 items-start gap-3.5">
            <div className="grid gap-3.5">
              <Panel title="Details">
                <Details
                  items={[
                    [
                      'Organization',
                      organization && <TextLink to={`/organizations/${organization.id}`}>{organization.name}</TextLink>,
                    ],
                    ['Job title', job_title],
                    [
                      'Email',
                      email && (
                        <a href={`mailto:${email}`} className={LINK}>
                          {email}
                        </a>
                      ),
                    ],
                    [
                      'Phone',
                      phone && (
                        <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={LINK}>
                          {phone}
                        </a>
                      ),
                    ],
                  ]}
                />
              </Panel>
              <Panel
                title="Deals"
                action={
                  <Button kind="soft" size="small" icon="plus" onClick={() => setOpen('deal')}>
                    Add deal
                  </Button>
                }
              >
                {deals.length ? (
                  <LinkedDeals deals={deals} />
                ) : (
                  <Empty small title="No deals yet">
                    Deals they're the main contact for will show here.
                  </Empty>
                )}
              </Panel>
            </div>
            <Timeline section="contacts" id={id} />
          </div>
        )}
      </RecordPage>
      {open === 'edit' && <ContactPanel id={id} onClose={close} />}
      {open === 'deal' && (
        <DealPanel start={{ contact_id: id, organization_id: query.data?.organization?.id }} onClose={close} />
      )}
      {open === 'delete' && query.data && (
        <DeleteDialog section="contacts" record={query.data} onClose={close} onDeleted={() => navigate('/contacts')} />
      )}
    </>
  )
}
