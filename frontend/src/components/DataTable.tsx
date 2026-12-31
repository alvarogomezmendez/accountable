import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  metaHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type Row,
  type SortingState,
} from '@tanstack/react-table'
import { memo, useState, type ReactNode } from 'react'
import { plural } from '../lib/format'
import { IconButton } from './Button'
import { Icon } from './icons'
import { Empty } from './States'

/** Whether search covers a column, whether it lines up on the right, and how wide it is. */
type Meta = { search?: boolean; right?: boolean; width?: string }

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  columnMeta: metaHelper<Meta>(),
})

type Features = typeof features
export type Record = { id: number; name: string }
export type Columns<Data extends Record> = ColumnDef<Features, Data, unknown>[]

export const columnsFor = <Data extends Record>() => createColumnHelper<Features, Data>()

const words = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

/** Text in alphabetical order, ignoring case. */
export const byText = <Data extends Record>(a: Row<Features, Data>, b: Row<Features, Data>, column: string) =>
  words.compare(a.getValue<string>(column), b.getValue<string>(column))

export const byNumber = <Data extends Record>(a: Row<Features, Data>, b: Row<Features, Data>, column: string) =>
  a.getValue<number>(column) - b.getValue<number>(column)

type Actions<Data> = { onEdit: (record: Data) => void; onDelete: (record: Data) => void }

type Props<Data extends Record> = Actions<Data> & {
  label: string
  data: Data[]
  columns: Columns<Data>
  sortedBy: string
  searchHint: string
  /** Goes beside the search box, such as a filter. */
  beside?: ReactNode
  /** Shown instead of the table when there are no records at all. */
  empty: ReactNode
}

export function DataTable<Data extends Record>({
  label,
  data,
  columns,
  sortedBy,
  searchHint,
  beside,
  empty,
  onEdit,
  onDelete,
}: Props<Data>) {
  const [search, setSearch] = useState('')
  const [sorting, setSorting] = useState<SortingState>([{ id: sortedBy, desc: false }])
  const table = useTable({
    features,
    data,
    columns,
    state: { globalFilter: search.trim(), sorting },
    onSortingChange: setSorting,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: column => (column.columnDef.meta as Meta | undefined)?.search === true,
    getRowId: record => String(record.id),
    enableSortingRemoval: false,
    enableMultiSort: false,
    sortDescFirst: false,
    defaultColumn: { sortUndefined: 'last' },
  })
  const { rows } = table.getRowModel()
  // Rows that don't match stay in the page but hidden, so clearing a search doesn't have to build them again.
  const matching = new Set(rows.map(row => row.id))
  const others = table.getCoreRowModel().rows.filter(row => !matching.has(row.id))

  return (
    <section aria-label={label} className="rounded-panel bg-white p-[22px] shadow-panel">
      <div className="mb-3 flex items-center gap-4">
        <label className="flex h-10 w-[380px] items-center gap-2 rounded-lg bg-page px-3 focus-within:outline-3 focus-within:outline-cerulean">
          <Icon name="search" className="text-quiet" />
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder={searchHint}
            className="w-full bg-transparent outline-none placeholder:text-quiet"
          />
        </label>
        {beside}
        <p role="status" className="ml-auto text-quiet">
          {rows.length === data.length
            ? plural(data.length, label.toLowerCase().replace(/s$/, ''))
            : `${rows.length} of ${data.length}`}
        </p>
      </div>
      {data.length === 0 ? (
        empty
      ) : (
        <>
          {rows.length === 0 && (
            <Empty small title="Nothing matches">
              Try fewer letters, or check the spelling.
            </Empty>
          )}
          <table hidden={rows.length === 0} className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              {table.getHeaderGroups().map(group => (
                <tr key={group.id}>
                  {group.headers.map(header => {
                    const { column } = header
                    const direction = column.getIsSorted()
                    const { right, width } = column.columnDef.meta ?? {}
                    return (
                      <th
                        key={header.id}
                        style={{ width }}
                        aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                        className={`sticky top-0 z-10 bg-white py-2 font-medium text-quiet ${right ? 'text-right' : 'text-left'}`}
                      >
                        <button
                          type="button"
                          onClick={column.getToggleSortingHandler()}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] whitespace-nowrap hover:text-ink ${right ? 'flex-row-reverse' : ''} ${direction ? 'font-semibold text-ink' : ''}`}
                        >
                          <table.FlexRender header={header} />
                          <Icon
                            name={direction === 'desc' ? 'down' : 'up'}
                            size={15}
                            className={direction ? '' : 'invisible'}
                          />
                        </button>
                      </th>
                    )
                  })}
                  <th className="sticky top-0 z-10 w-[76px] bg-white">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {[...rows, ...others].map(row => (
                <tr key={row.id} hidden={!matching.has(row.id)} className="group">
                  <Cells row={row} record={row.original} columns={columns} onEdit={onEdit} onDelete={onDelete} />
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  )
}

type RowProps<Data extends Record> = Actions<Data> & { row: Row<Features, Data>; record: Data; columns: Columns<Data> }

// Drawn again only when its own record changes, which keeps search and sorting quick with 500 rows.
const Cells = memo(
  function Cells<Data extends Record>({ row, record, onEdit, onDelete }: RowProps<Data>) {
    return (
      <>
        {row.getAllCells().map(cell => {
          const { cell: draw, meta } = cell.column.columnDef
          const value = cell.getValue()
          return (
            // The whole text shows on hover, in case it's cut off.
            <td
              key={cell.id}
              title={typeof value === 'string' ? value : undefined}
              className={`h-12 truncate border-t border-line px-2 group-hover:bg-page ${meta?.right ? 'text-right' : ''}`}
            >
              {typeof draw === 'function' ? draw(cell.getContext()) : cell.getValue<ReactNode>()}
            </td>
          )
        })}
        <td className="border-t border-line pr-1 group-hover:bg-page">
          <div className="flex justify-end">
            <IconButton icon="edit" label={`Edit ${record.name}`} onClick={() => onEdit(record)} />
            <IconButton icon="delete" label={`Delete ${record.name}`} onClick={() => onDelete(record)} />
          </div>
        </td>
      </>
    )
  },
  (before, after) => before.record === after.record && before.columns === after.columns,
) as <Data extends Record>(props: RowProps<Data>) => ReactNode
