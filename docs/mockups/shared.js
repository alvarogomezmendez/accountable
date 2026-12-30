// Made-up data and chart helpers shared by the three mockups, so they differ only in design.
// Every figure on screen is calculated from the deals below, by the rules in docs/spec.md.
const TODAY = '2026-12-17'

const STAGES = [
  { id: 'new', name: 'New', color: '#06D6A0', ink: '#073B4C', tint: '#D5F6EC' },
  { id: 'qualified', name: 'Qualified', color: '#FFC145', ink: '#073B4C', tint: '#FFF0CF' },
  { id: 'proposal', name: 'Proposal', color: '#F78C6B', ink: '#073B4C', tint: '#FDE3DA' },
  { id: 'negotiation', name: 'Negotiation', color: '#118AB2', ink: '#FFFFFF', tint: '#D2E9F1', solid: '#0F7799' },
  { id: 'won', name: 'Won', color: '#073B4C', ink: '#FFFFFF', tint: '#D3DDE1' },
  { id: 'lost', name: 'Lost', color: '#9FB3BB', ink: '#073B4C', tint: '#E3E9EC' },
]
const OPEN = STAGES.slice(0, 4)
// Small white text needs a darker Cerulean behind it to be readable.
const solid = s => s.solid || s.color
const stageOf = id => STAGES.find(s => s.id === id)

// name, organization, value, probability, close date, last open stage (lost deals only)
const RAW = {
  new: [
    ['Service blueprint', 'Harbor Street Clinics', 32000, 10, '2027-04-09'],
    ['Brand refresh', 'Copperline Brewing', 24000, 10, '2027-02-26'],
    ['Onboarding redesign', 'Larkfield Dental', 18000, 10, '2027-03-12'],
    ['Sales training', 'Otterburn Motors', 14000, 10, '2027-02-12'],
    ['Leadership workshop', 'Northgate Schools', 9500, 10, null],
    ['Website audit', 'Fenwick Legal', 6000, 10, '2027-01-29'],
  ],
  qualified: [
    ['Reporting build', 'Solway Energy', 58000, 25, '2027-02-19'],
    ['Manager coaching', 'Kestrel Hotels', 16500, 25, '2026-12-11'],
    ['Intranet rollout', 'Tidewater Logistics', 46000, 25, '2027-03-19'],
    ['Customer research', 'Bright Acre Farms', 21000, 25, '2027-02-05'],
    ['Pricing review', 'Copperline Brewing', 19500, 25, '2027-01-15'],
    ['Safety training', 'Granite Peak Builders', 12000, 25, '2027-01-22'],
  ],
  proposal: [
    ['Booking site redesign', 'Kestrel Hotels', 72000, 60, '2027-01-29'],
    ['Operations review', 'Tidewater Logistics', 38000, 50, '2026-12-04'],
    ['Design system', 'Meridian Software', 54000, 50, '2027-02-10'],
    ['Training, year two', 'Northgate Schools', 27000, 50, '2027-01-20'],
    ['Process mapping', 'Solway Energy', 22500, 50, '2027-01-08'],
  ],
  negotiation: [
    ['Patient portal', 'Harbor Street Clinics', 96000, 75, '2026-12-22'],
    ['Support retainer', 'Meridian Software', 36000, 75, '2026-12-14'],
    ['Rebrand and launch', 'Otterburn Motors', 64000, 80, '2027-01-12'],
    ['Site inspection app', 'Granite Peak Builders', 48000, 75, '2027-01-26'],
  ],
  won: [
    ['Warehouse signage', 'Tidewater Logistics', 34000, 100, '2026-12-15'],
    ['Menu and packaging', 'Copperline Brewing', 58000, 100, '2026-12-09'],
    ['Reception training', 'Larkfield Dental', 12500, 100, '2026-12-02'],
    ['Case intake review', 'Fenwick Legal', 29000, 100, '2026-11-24'],
    ['Guest survey', 'Kestrel Hotels', 16000, 100, '2026-11-17'],
    ['Field app pilot', 'Granite Peak Builders', 38500, 100, '2026-11-05'],
    ['Clinic wayfinding', 'Harbor Street Clinics', 63000, 100, '2026-10-21'],
    ['Showroom coaching', 'Otterburn Motors', 19000, 100, '2026-10-08'],
    ['Usability testing', 'Meridian Software', 26000, 100, '2026-09-25'],
    ['Tariff explainer', 'Solway Energy', 47000, 100, '2026-09-16'],
    ['Farm shop audit', 'Bright Acre Farms', 11000, 100, '2026-09-03'],
    ['Term planning days', 'Northgate Schools', 14000, 100, '2026-08-19'],
    ['Driver handbook', 'Tidewater Logistics', 24000, 100, '2026-07-22'],
    ['Product discovery', 'Meridian Software', 41000, 100, '2026-07-07'],
    ['Taproom launch', 'Copperline Brewing', 36000, 100, '2026-06-18'],
    ['Outage updates', 'Solway Energy', 52000, 100, '2026-05-27'],
    ['Front desk course', 'Kestrel Hotels', 18500, 100, '2026-05-12'],
    ['Patient letters', 'Harbor Street Clinics', 28000, 100, '2026-04-23'],
    ['Template library', 'Fenwick Legal', 9000, 100, '2026-04-08'],
    ['Bid support', 'Granite Peak Builders', 44000, 100, '2026-03-19'],
    ['Seasonal brand', 'Bright Acre Farms', 15000, 100, '2026-03-04'],
    ['Teacher coaching', 'Northgate Schools', 22000, 100, '2026-02-17'],
    ['Service audit', 'Otterburn Motors', 31000, 100, '2026-01-28'],
    ['Practice website', 'Larkfield Dental', 12000, 100, '2026-01-14'],
  ],
  lost: [
    ['Fleet dashboard', 'Tidewater Logistics', 67000, 0, '2026-12-08', 'negotiation'],
    ['Loyalty scheme', 'Kestrel Hotels', 33000, 0, '2026-11-12', 'proposal'],
    ['Careers site', 'Solway Energy', 41000, 0, '2026-10-15', 'proposal'],
    ['Client newsletter', 'Fenwick Legal', 8500, 0, '2026-09-09', 'qualified'],
    ['Export branding', 'Copperline Brewing', 29000, 0, '2026-07-30', 'qualified'],
    ['Tender library', 'Granite Peak Builders', 25000, 0, '2026-06-04', 'proposal'],
    ['Exam portal', 'Northgate Schools', 52000, 0, '2026-04-29', 'new'],
    ['Harvest app', 'Bright Acre Farms', 38000, 0, '2026-03-26', 'qualified'],
  ],
}
const DEALS = Object.entries(RAW).flatMap(([stage, rows]) =>
  rows.map(([name, org, value, prob, close, last]) => ({
    name, org, value, prob, close, stage,
    last: last || (stage === 'won' ? 'negotiation' : stage),
    late: OPEN.some(s => s.id === stage) && !!close && close < TODAY,
  })))

// what, who it's with, follow-up date
const FOLLOW_UPS = [
  ['Chase the signed retainer', 'Support retainer', '2026-12-14'],
  ['Send the revised scope', 'Operations review', '2026-12-15'],
  ['Call about coaching dates', 'Manager coaching', '2026-12-16'],
  ['Confirm contract terms', 'Patient portal', '2026-12-17'],
  ['Email two case studies', 'Priya Nair', '2026-12-17'],
  ['Walk through the proposal', 'Booking site redesign', '2026-12-18'],
  ['Ask for a site contact', 'Site inspection app', '2026-12-21'],
  ['Share training outline', 'Marcus Bell', '2027-01-05'],
  ['Check budget sign-off', 'Reporting build', '2027-01-11'],
].map(([text, on, date]) => ({ text, on, date, state: date < TODAY ? 'overdue' : date === TODAY ? 'today' : 'upcoming' }))

// type, what, who it's with, when
const RECENT = [
  ['move', 'Moved from Proposal to Negotiation', 'Site inspection app', 'Today, 9:42 AM'],
  ['call', 'Agreed the budget range', 'Rebrand and launch', 'Today, 9:10 AM'],
  ['email', 'Sent the first draft contract', 'Patient portal', 'Yesterday, 4:25 PM'],
  ['move', 'Moved from Negotiation to Won', 'Warehouse signage', 'Dec 15, 2:05 PM'],
  ['note', 'Wants to start after the holidays', 'Priya Nair', 'Dec 15, 11:30 AM'],
  ['call', 'Talked through the open questions', 'Design system', 'Dec 14, 3:15 PM'],
  ['move', 'Moved from New to Qualified', 'Customer research', 'Dec 14, 10:20 AM'],
  ['email', 'Shared prices for two options', 'Pricing review', 'Dec 11, 1:45 PM'],
  ['move', 'Moved from Negotiation to Won', 'Menu and packaging', 'Dec 9, 5:00 PM'],
  ['note', 'New operations lead joins in January', 'Marcus Bell', 'Dec 9, 9:35 AM'],
].map(([type, text, on, when]) => ({ type, text, on, when }))

const sum = (list, f) => list.reduce((t, x) => t + f(x), 0)
const dealsIn = id => DEALS.filter(d => d.stage === id)
const totals = list => ({ count: list.length, value: sum(list, d => d.value), expected: Math.round(sum(list, d => d.value * d.prob) / 100) })
const openTotals = totals(DEALS.filter(d => OPEN.some(s => s.id === d.stage)))

const MONTHS = Array.from({ length: 12 }, (_, m) => {
  const key = `2026-${String(m + 1).padStart(2, '0')}`
  const won = dealsIn('won').filter(d => d.close.startsWith(key))
  return { label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m], revenue: sum(won, d => d.value), count: won.length }
})
const THIS_MONTH = MONTHS[11], LAST_MONTH = MONTHS[10]

const FUNNEL = STAGES.slice(0, 5).map((s, i) => {
  const reached = d => d.stage === 'won' ? 4 : OPEN.findIndex(o => o.id === d.last)
  return { ...s, value: sum(DEALS.filter(d => reached(d) >= i), d => d.value) }
})

const money = n => '$' + n.toLocaleString('en-US')
const short = n => n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${+(n / 1e3).toFixed(1)}K`
const day = iso => iso ? new Date(iso + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date'
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const stateLabel = f => f.state === 'overdue' ? 'Overdue' : f.state === 'today' ? 'Due today' : 'Upcoming'

const PATHS = {
  dashboard: '<path d="M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z"/>',
  organizations: '<path d="M4 17V4h7v13M11 8h5v9M2.5 17h15M6.5 7.5h2M6.5 10.5h2M6.5 13.5h2"/>',
  contacts: '<circle cx="10" cy="7" r="3.2"/><path d="M3.8 17c.6-3.4 3-5 6.2-5s5.600 1.600 6.200 5"/>',
  deals: '<path d="M3 3.500h6.500l7.500 7.500-6 6-8-7.500z"/><circle cx="6.700" cy="7" r=".8"/>',
  pipeline: '<path d="M3 3.500h3.600v13H3zM8.200 3.500h3.600v8.500H8.200zM13.400 3.500H17v5.500h-3.600z"/>',
  note: '<path d="M4 3h12v9l-5 5H4zM11 17v-5h5"/>',
  call: '<path d="M4 3.500h3l1.500 4-2 1.500a10 10 0 0 0 4.500 4.500l1.500-2 4 1.500v3c-7 1-13.500-5.500-12.500-12.500z"/>',
  email: '<path d="M2.500 5h15v10.500h-15zM3 5.500l7 5.500 7-5.500"/>',
  move: '<path d="M3 10h13M11.500 5.500 16 10l-4.500 4.500"/>',
  check: '<path d="m4 10.500 4 4 8-9"/>',
  plus: '<path d="M10 4v12M4 10h12"/>',
}
const icon = (name, size = 18) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${PATHS[name]}</svg>`

const stageName = s => s.id === 'won' ? `${s.name} ${icon('check', 15).replace('class="icon"', 'class="icon" style="vertical-align:-2px"')}` : s.name

const nav = view => ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'].map(name => {
  const id = name.toLowerCase(), body = `${icon(id)}<span>${name}</span>`
  return id === 'dashboard' || id === 'pipeline'
    ? `<a class="nav" href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${body}</a>`
    : `<span class="nav" title="Not part of this mockup">${body}</span>`
}).join('')

// Charts are drawn at the size of their container.
const AXIS = 'font-family="JetBrains Mono" font-size="11" fill="#4A6B78"'

function lineChart(node, { height = 240, stroke = '#037C5D', fill = '#D5F6EC', width = 2.5, labels = true } = {}) {
  const w = node.clientWidth, l = 46, r = 26, t = 30, b = 26, max = 120000
  const x = i => l + i * (w - l - r) / 11, y = v => t + (1 - v / max) * (height - t - b)
  const pts = MONTHS.map((m, i) => `${x(i).toFixed(1)},${y(m.revenue).toFixed(1)}`).join(' L')
  const grid = [0, 40000, 80000, 120000].map(v => `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="#E3E9EC"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end" ${AXIS}>${v ? short(v) : '$0'}</text>`).join('')
  const months = MONTHS.map((m, i) => `<text x="${x(i)}" y="${height - 6}" text-anchor="middle" ${AXIS}>${m.label}</text>`).join('')
  const hits = MONTHS.map((m, i) => `<g><circle cx="${x(i)}" cy="${y(m.revenue)}" r="${i === 11 ? 5.5 : 3.5}" fill="${stroke}" stroke="#fff" stroke-width="2"/><rect x="${x(i) - 16}" y="${t}" width="32" height="${height - t - b}" fill="transparent"><title>${m.label} 2026: ${money(m.revenue)}</title></rect></g>`).join('')
  const last = labels ? `<text x="${x(11) + 8}" y="${y(THIS_MONTH.revenue) - 13}" text-anchor="end" font-family="JetBrains Mono" font-size="13" font-weight="600" fill="#073B4C" stroke="#fff" stroke-width="5" paint-order="stroke">${money(THIS_MONTH.revenue)}</text>` : ''
  node.innerHTML = `<svg width="${w}" height="${height}" role="img" aria-label="Revenue won in each of the last 12 months">${grid}<path d="M${pts} L${x(11)},${y(0)} L${x(0)},${y(0)}Z" fill="${fill}"/><path d="M${pts}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>${hits}${last}${months}</svg>`
}

function barChart(node, { height = 240, color = '#073B4C', thickness = 18, initials = false } = {}) {
  const w = node.clientWidth, t = 24, b = 26, step = w / 12, bar = Math.min(thickness, step - 6), max = 3
  node.innerHTML = `<svg width="${w}" height="${height}" role="img" aria-label="Deals won in each of the last 12 months">` + MONTHS.map((m, i) => {
    const h = m.count / max * (height - t - b), x = i * step + (step - bar) / 2, y = height - b - h
    return `<g><title>${m.label} 2026: ${plural(m.count, 'deal')} won</title><path d="M${x},${height - b}V${y + 4}q0,-4 4,-4h${bar - 8}q4,0 4,4V${height - b}z" fill="${color}"/><text x="${x + bar / 2}" y="${y - 7}" text-anchor="middle" font-family="JetBrains Mono" font-size="12" font-weight="600" fill="#073B4C">${m.count}</text><text x="${x + bar / 2}" y="${height - 6}" text-anchor="middle" ${AXIS}>${initials ? m.label[0] : m.label}</text></g>`
  }).join('') + '</svg>'
}

// Shows the dashboard or the pipeline, from the address: mockup.html#pipeline
function start(render) {
  const show = () => {
    const view = location.hash === '#pipeline' ? 'pipeline' : 'dashboard'
    document.title = `${view === 'pipeline' ? 'Pipeline' : 'Dashboard'} | Accountable mockup`
    render(view)
  }
  addEventListener('hashchange', () => { show(); scrollTo(0, 0) })
  addEventListener('resize', show)
  document.fonts.ready.then(show)
  show()
}
