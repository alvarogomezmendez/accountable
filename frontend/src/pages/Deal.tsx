import { useState } from 'react'
import { useNavigate } from 'react-router'
import { DeleteDialog } from '../components/DeleteDialog'
import { LateLabel, StageLabel } from '../components/Labels'
import { Details, Figure, Panel, RecordPage, TextLink } from '../components/RecordPage'
import { Timeline } from '../components/Timeline'
import { DealPanel } from '../forms/RecordPanel'
import { fullDate, money, shortDate } from '../lib/format'
import { stageOf } from '../lib/stages'
import { totals } from '../lib/totals'
import { useDeal } from '../queries'

export function Deal({ id }: { id: number }) {
  const query = useDeal(id)
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)
  return (
    <>
      <RecordPage
        section="deals"
        query={query}
        labels={({ stage, late }) => (
          <span className="flex items-center gap-2">
            <StageLabel stage={stage} />
            {late && <LateLabel />}
          </span>
        )}
        onEdit={() => setOpen('edit')}
        onDelete={() => setOpen('delete')}
      >
        {deal => {
          const { name, open } = stageOf(deal.stage)
          return (
            <>
              <section aria-label="Figures" className="mb-[26px] grid grid-cols-4 gap-6">
                <Figure label="Value">{money(deal.value)}</Figure>
                <Figure label="Probability">{deal.probability}%</Figure>
                <Figure label="Expected revenue">{money(totals([deal]).expected)}</Figure>
                <Figure label={open ? 'Expected close' : `${name} on`}>
                  {deal.close_date ? shortDate(deal.close_date) : 'No date'}
                </Figure>
              </section>
              <div className="grid grid-cols-2 items-start gap-3.5">
                <Panel title="Details">
                  <Details
                    items={[
                      [
                        'Organization',
                        deal.organization && (
                          <TextLink to={`/organizations/${deal.organization.id}`}>{deal.organization.name}</TextLink>
                        ),
                      ],
                      [
                        'Main contact',
                        deal.contact && <TextLink to={`/contacts/${deal.contact.id}`}>{deal.contact.name}</TextLink>,
                      ],
                      ['Stage', name],
                      ['Close date', deal.close_date && <span className="num">{fullDate(deal.close_date)}</span>],
                    ]}
                  />
                </Panel>
                <Timeline section="deals" id={id} />
              </div>
            </>
          )
        }}
      </RecordPage>
      {open === 'edit' && <DealPanel id={id} onClose={close} />}
      {open === 'delete' && query.data && (
        <DeleteDialog section="deals" record={query.data} onClose={close} onDeleted={() => navigate('/deals')} />
      )}
    </>
  )
}
