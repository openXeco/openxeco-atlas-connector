'use client'

import React from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import useSWR from 'swr'
import { apiFetcher, swrDefaultOptions } from '@/lib/swr'
import { CardHeader, CardTitle, CardDescription, CardContent, Card } from '@/components/ui/card'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { DataTable } from '@/components/ui/data-table'
import { columns } from '@/components/openxeco/submission-table/columns'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import type { OxeSubmission } from '@/types'
import { formatDate } from '@/lib/utils'
import type { ApiClientError } from '@/lib/errors'
import { OxeReadError } from '@/components/openxeco/read-error'
import { Button } from '@/components/ui/button'
import { BulkImportDialog } from '@/components/openxeco/bulk-import-dialog'

const views = [
  { status: 'pending', label: 'Import queue' },
  { status: 'imported', label: 'Imported' },
  { status: 'rejected', label: 'Rejected' },
] as const

const canSelect = (submission: OxeSubmission) =>
  submission.importStatus === 'pending' && submission.validationStatus === 'valid'

export const OxeSubmissionsList = () => {
  const [searchQuery, setSearchQuery] = React.useState('')
  const [validationFilter, setValidationFilter] = React.useState('all')
  const [selectedIds, setSelectedIds] = React.useState(() => new Set<string>())

  const { data, error, isLoading, isValidating, mutate } = useSWR<
    { data: OxeSubmission[]; meta?: { lastSyncedAt: string | null } },
    ApiClientError
  >('/api/openxeco/submissions', apiFetcher, swrDefaultOptions)

  const loadedSubmissions = data?.data
  React.useEffect(() => {
    if (!Array.isArray(loadedSubmissions)) {
      return
    }

    const eligibleIds = new Set(loadedSubmissions.filter(canSelect).map(({ id }) => id))
    setSelectedIds((current) => {
      const remaining = new Set([...current].filter((id) => eligibleIds.has(id)))
      return remaining.size === current.size ? current : remaining
    })
  }, [loadedSubmissions])

  const hasData = Array.isArray(data?.data)
  const submissions = hasData ? data.data : []
  const readError = (
    <OxeReadError
      error={error}
      message={
        hasData
          ? 'Unable to update submissions. Showing previously loaded data.'
          : 'Unable to load submissions. Please try again.'
      }
      onRetry={() => void mutate()}
      retrying={isValidating}
    />
  )

  const submissionViews = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const submissions = Array.isArray(loadedSubmissions) ? loadedSubmissions : []
    return views.map((view) => {
      const rows = submissions.filter((submission) => submission.importStatus === view.status)
      return {
        ...view,
        count: rows.length,
        rows: rows.filter((submission) => {
          const matchesValidation =
            view.status !== 'pending' ||
            validationFilter === 'all' ||
            (validationFilter === 'valid'
              ? submission.validationStatus === 'valid'
              : submission.validationStatus !== 'valid')
          return submission.companyName.toLowerCase().includes(query) && matchesValidation
        }),
      }
    })
  }, [loadedSubmissions, searchQuery, validationFilter])

  if (error && (!hasData || error.statusCode === 401 || error.statusCode === 403)) {
    return readError
  }
  if (!hasData) {
    return isLoading ? <>Loading submissions...</> : readError
  }

  const lastSyncedAt = data?.meta?.lastSyncedAt
  const pendingSubmissions = submissions.filter((submission) => submission.importStatus === 'pending')
  const readySubmissions = pendingSubmissions.filter(canSelect)
  const readyCount = readySubmissions.length
  const selectedSubmissions = readySubmissions.filter(({ id }) => selectedIds.has(id))
  const selectedCount = selectedSubmissions.length
  const selectionColumn: ColumnDef<OxeSubmission> = {
    id: 'selection',
    header: () => <span className='sr-only'>Select</span>,
    cell: ({ row: { original: submission } }) => (
      <span
        className='inline-flex align-middle'
        title={canSelect(submission) ? undefined : 'Correct this submission before selecting it for bulk import.'}
      >
        <input
          type='checkbox'
          aria-label={`Select ${submission.companyName || `submission ${submission.id}`}`}
          className='size-4 accent-primary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50'
          disabled={!canSelect(submission)}
          checked={canSelect(submission) && selectedIds.has(submission.id)}
          onChange={(event) => {
            const { checked } = event.currentTarget
            setSelectedIds((current) => {
              const next = new Set(current)
              if (checked) {
                next.add(submission.id)
              } else {
                next.delete(submission.id)
              }
              return next
            })
          }}
        />
      </span>
    ),
  }
  const validationFilters = [
    { value: 'all', label: 'All pending', count: pendingSubmissions.length },
    { value: 'valid', label: 'Ready', count: readyCount },
    { value: 'invalid', label: 'Needs review', count: pendingSubmissions.length - readyCount },
  ]

  return (
    <>
      {error ? readError : null}
      <Card>
        <CardHeader>
          <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
            <div>
              <CardTitle>Submissions</CardTitle>
              <CardDescription>{submissions.length} submissions in total</CardDescription>
              <p className='mt-1 text-sm text-muted-foreground'>
                {lastSyncedAt ? (
                  <>
                    Last refresh: <time dateTime={lastSyncedAt}>{formatDate(lastSyncedAt, true)}</time>
                  </>
                ) : (
                  'No refresh time available'
                )}
              </p>
            </div>
            <div className='flex items-center gap-2'>
              <div className='relative w-full sm:w-64'>
                <Search className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  placeholder='Search companies...'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className='pl-9'
                  aria-label='Search companies'
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue='pending' className='space-y-4'>
            <TabsList aria-label='Submission views' className='h-auto w-full flex-wrap justify-start sm:w-auto'>
              {submissionViews.map((view) => (
                <TabsTrigger key={view.status} value={view.status}>
                  {view.label}
                  <span className='ml-1 tabular-nums'>({view.count})</span>
                </TabsTrigger>
              ))}
            </TabsList>
            {submissionViews.map((view) => (
              <TabsContent key={view.status} value={view.status} className='space-y-4'>
                <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                  <p className='text-sm text-muted-foreground' aria-live='polite'>
                    {view.rows.length} submissions found
                  </p>
                  {view.status === 'pending' ? (
                    <Select value={validationFilter} onValueChange={setValidationFilter}>
                      <SelectTrigger className='w-full sm:w-56' aria-label='Filter import queue by validation'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {validationFilters.map((filter) => (
                          <SelectItem key={filter.value} value={filter.value}>
                            {filter.label} ({filter.count})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}
                </div>
                {view.status === 'pending' ? (
                  <div className='flex flex-wrap items-center gap-3'>
                    <p role='status' className='text-sm text-muted-foreground'>
                      {selectedCount} selected
                    </p>
                    <BulkImportDialog
                      submissions={selectedSubmissions}
                      onImported={(ids) => {
                        const imported = new Set(ids)
                        setSelectedIds((current) => new Set([...current].filter((id) => !imported.has(id))))
                      }}
                    />
                    {selectedCount > 0 ? (
                      <Button type='button' variant='outline' size='sm' onClick={() => setSelectedIds(new Set())}>
                        Clear selection
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <DataTable
                  key={view.status === 'pending' ? validationFilter : view.status}
                  columns={
                    view.status === 'pending' ? [selectionColumn, ...columns(view.status)] : columns(view.status)
                  }
                  data={view.rows}
                />
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </>
  )
}
