import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { DeleteDialog } from '../components/DeleteDialog'
import { LinkedContacts, LinkedDeals } from '../components/Linked'
import { Details, Figure, Panel, RecordPage } from '../components/RecordPage'
import { Empty } from '../components/States'
import { ContactPanel, DealPanel, OrganizationPanel } from '../forms/RecordPanel'
import { money, shortAddress } from '../lib/format'
import { useOrganization } from '../queries'

export function Organization({ id }: { id: number }) {
  const query = useOrganization(id)
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete' | 'contact' | 'deal'>()
  const close = () => setOpen(undefined)
  const add = (what: 'contact' | 'deal') => (
    <Button kind="soft" size="small" icon="plus" onClick={() => setOpen(what)}>
      Add {what}
    </Button>
  )
  return (
    <>
      <RecordPage
        section="organizations"
        query={query}
        onEdit={() => setOpen('edit')}
        onDelete={() => setOpen('delete')}
      >
        {({ website, industry, notes, contacts, deals, open_value, open_deal_count }) => (
          <>
            <section aria-label="Figures" className="mb-[26px] grid grid-cols-3 gap-6">
              <Figure label="Open value">{money(open_value)}</Figure>
              <Figure label="Open deals">{open_deal_count}</Figure>
              <Figure label="Contacts">{contacts.length}</Figure>
            </section>
            <div className="grid grid-cols-2 items-start gap-3.5">
              <div className="grid gap-3.5">
                <Panel title="Details">
                  <Details
                    items={[
                      [
                        'Website',
                        website && (
                          <a
                            href={website}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-cerulean-dark hover:underline"
                          >
                            {shortAddress(website)}
                          </a>
                        ),
                      ],
                      ['Industry', industry],
                      ['Notes', notes],
                    ]}
                  />
                </Panel>
                <Panel title="Contacts" action={add('contact')}>
                  {contacts.length ? (
                    <LinkedContacts contacts={contacts} />
                  ) : (
                    <Empty small title="No contacts yet">
                      Add the people you deal with here.
                    </Empty>
                  )}
                </Panel>
              </div>
              <Panel title="Deals" action={add('deal')}>
                {deals.length ? (
                  <LinkedDeals deals={deals} />
                ) : (
                  <Empty small title="No deals yet">
                    Add the first sale you're working on with them.
                  </Empty>
                )}
              </Panel>
            </div>
          </>
        )}
      </RecordPage>
      {open === 'edit' && <OrganizationPanel id={id} onClose={close} />}
      {open === 'contact' && <ContactPanel start={{ organization_id: id }} onClose={close} />}
      {open === 'deal' && <DealPanel start={{ organization_id: id }} onClose={close} />}
      {open === 'delete' && query.data && (
        <DeleteDialog
          section="organizations"
          record={query.data}
          onClose={close}
          onDeleted={() => navigate('/organizations')}
        />
      )}
    </>
  )
}
