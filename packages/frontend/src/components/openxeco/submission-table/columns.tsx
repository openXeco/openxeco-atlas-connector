'use client'

import type { ColumnDef } from '@tanstack/react-table'
import { Link } from '@/components/ui/link'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import type { OxeSubmission } from '@/types'

const submissionDateColumn: ColumnDef<OxeSubmission> = {
  accessorKey: 'submissionDate',
  header: 'Submitted',
  cell: ({ row }) => (
    <time dateTime={row.original.submissionDate} title={formatDate(row.original.submissionDate, true)}>
      {formatDate(row.original.submissionDate)}
    </time>
  ),
}

const validationColumn: ColumnDef<OxeSubmission> = {
  accessorKey: 'validationStatus',
  header: 'Validation Status',
  cell: ({ row }) => {
    if (row.original.importStatus !== 'pending') {
      return row.getValue('validationStatus')
    }

    const ready = row.original.validationStatus === 'valid'
    return (
      <Badge variant={ready ? 'success' : 'warn'} className='whitespace-nowrap'>
        {ready ? 'Ready' : 'Needs review'}
      </Badge>
    )
  },
}

const processingColumns = (dateLabel: string, userLabel: string): ColumnDef<OxeSubmission>[] => [
  {
    accessorKey: 'processedAt',
    header: dateLabel,
    cell: ({ row }) => {
      const { processedAt } = row.original
      if (!processedAt) {
        return <span className='text-muted-foreground'>Date unavailable</span>
      }
      return (
        <time dateTime={processedAt} title={formatDate(processedAt, true)}>
          {formatDate(processedAt, true)}
        </time>
      )
    },
  },
  {
    accessorKey: 'processedByEmail',
    header: userLabel,
    cell: ({ row }) => {
      const { processedBy, processedByEmail } = row.original
      return processedByEmail?.trim() || (processedBy ? `User ID: ${processedBy}` : 'User unavailable')
    },
  },
]

const importedColumns: ColumnDef<OxeSubmission>[] = [
  ...processingColumns('Imported', 'Imported by'),
  {
    accessorKey: 'entityId',
    header: 'Local entity',
    cell: ({ row }) => {
      const { entityId } = row.original
      if (!entityId) {
        return <span className='text-muted-foreground'>Entity unavailable</span>
      }
      return (
        <Link href={`/entities/${entityId}`} variant='link'>
          View entity
        </Link>
      )
    },
  },
]

const rejectedColumns: ColumnDef<OxeSubmission>[] = [
  ...processingColumns('Rejected', 'Rejected by'),
  {
    accessorKey: 'rejectionReason',
    header: 'Reason',
    cell: ({ row }) => (
      <span className='block max-w-sm whitespace-pre-wrap break-words'>
        {row.original.rejectionReason?.trim() || 'No reason provided'}
      </span>
    ),
  },
]

const viewColumns: Record<OxeSubmission['importStatus'], ColumnDef<OxeSubmission>[]> = {
  pending: [validationColumn],
  imported: importedColumns,
  rejected: rejectedColumns,
}

export const columns = (status: OxeSubmission['importStatus']): ColumnDef<OxeSubmission>[] => [
  {
    accessorKey: 'companyName',
    header: 'Company name',
    cell: ({ row }) => {
      return row.getValue('companyName')
    },
  },
  ...(status === 'pending' ? [submissionDateColumn] : []),
  {
    accessorKey: 'userEmail',
    header: 'User email',
    cell: ({ row }) => {
      return row.original.userEmail?.trim() || `User ID: ${row.original.sourceUserId}`
    },
  },
  ...viewColumns[status],
  {
    accessorKey: 'actions',
    cell: ({ row }) => {
      const submission = row.original

      return (
        <Link href={`/openxeco/submissions/${submission.id}`} variant={'outline'}>
          {submission.importStatus === 'pending'
            ? `Review${submission.validationStatus === 'valid' ? '' : ' & correct'}`
            : 'View submission'}
        </Link>
      )
    },
  },
]
