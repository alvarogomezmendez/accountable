import { NavLink, Outlet, ScrollRestoration } from 'react-router'
import { Icon, type IconName } from './icons'

const SECTIONS: { name: string; path: string; icon: IconName }[] = [
  { name: 'Dashboard', path: '/', icon: 'dashboard' },
  { name: 'Organizations', path: '/organizations', icon: 'organizations' },
  { name: 'Contacts', path: '/contacts', icon: 'contacts' },
  { name: 'Deals', path: '/deals', icon: 'deals' },
  { name: 'Pipeline', path: '/pipeline', icon: 'pipeline' },
]

export function Layout() {
  return (
    <div className="grid min-h-screen grid-cols-[196px_minmax(0,1fr)]">
      <aside className="bg-white px-3">
        <div className="sticky top-0 pt-[30px]">
          <div className="px-3 pb-[34px] text-[24px] font-bold tracking-[-.05em]">Accountable</div>
          <nav aria-label="Sections" className="grid gap-1">
            {SECTIONS.map(({ name, path, icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/'}
                className="flex items-center gap-2.5 rounded-lg px-3 py-[11px] font-medium hover:bg-page aria-[current=page]:bg-ink aria-[current=page]:text-white"
              >
                <Icon name={icon} />
                {name}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <Outlet />
      <ScrollRestoration />
    </div>
  )
}
