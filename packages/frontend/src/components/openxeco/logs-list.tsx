'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { formatDate, formatRelativeDate, cn } from '@/lib/utils'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import useSWR from 'swr'
import { apiFetcher } from '@/lib/swr'
import type { OxeLog } from '@/types'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Table, TableHead, TableHeader, TableBody, TableRow, TableCell } from '@/components/ui/table'
import type { ApiClientError } from '@/lib/errors'
import { OxeReadError } from '@/components/openxeco/read-error'

const oxeLogToBadgeVariant: Record<OxeLog['level'], BadgeProps['variant']> = {
  info: 'info',
  warn: 'warn',
  error: 'danger',
  success: 'success',
}

const LogItem = ({ entry }: { entry: OxeLog }) => {
  const failures =
    entry.operation === 'check-submissions' &&
    entry.details &&
    'failures' in entry.details &&
    Array.isArray(entry.details.failures)
      ? entry.details.failures.filter(
          (failure): failure is { sourceUserId: number; reason: string } =>
            typeof failure === 'object' &&
            failure !== null &&
            typeof failure.sourceUserId === 'number' &&
            typeof failure.reason === 'string',
        )
      : []
  return (
    <TableRow>
      <TableCell className='align-top'>
        <Badge variant={oxeLogToBadgeVariant[entry.level]}>{entry.level}</Badge>
      </TableCell>
      <TableCell className='min-w-56 align-top'>
        {entry.message}
        {failures.length ? (
          <details className='mt-2'>
            <summary className='cursor-pointer'>Submission failures ({failures.length})</summary>
            <ul className='mt-2 space-y-1'>
              {failures.map((failure) => (
                <li key={failure.sourceUserId}>
                  Source user {failure.sourceUserId}: {failure.reason}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </TableCell>
      <TableCell className='whitespace-nowrap align-top text-xs text-muted-foreground'>
        <time dateTime={entry.createdAt} title={formatDate(entry.createdAt, true)}>
          {formatRelativeDate(entry.createdAt)}
        </time>
      </TableCell>
    </TableRow>
  )
}

export const OxeLogsList = ({ className }: React.HTMLAttributes<HTMLDivElement>) => {
  const { data, isLoading, error, isValidating, mutate } = useSWR<{ data: OxeLog[] }, ApiClientError>(
    '/api/openxeco/logs',
    apiFetcher,
  )

  const [logLevel, setLogLevel] = React.useState('all')
  const logs = Array.isArray(data?.data) ? data.data : undefined
  const readError = (
    <OxeReadError
      error={error}
      message={
        logs
          ? 'Unable to update audit logs. Showing previously loaded events.'
          : 'Unable to load audit logs. Please try again.'
      }
      onRetry={() => void mutate()}
      retrying={isValidating}
    />
  )
  if (error && (!logs || error.statusCode === 401 || error.statusCode === 403)) {
    return readError
  }
  if (!logs) {
    return isLoading ? <>Loading audit logs...</> : readError
  }
  const filteredLogs = logs.filter((log) => logLevel === 'all' || log.level === logLevel)

  return (
    <Card className={cn('', className)}>
      <CardHeader>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <div className='space-y-1.5'>
            <CardTitle className='text-lg'>Audit logs</CardTitle>
            <CardDescription>The 10 most recent connection, check and import events.</CardDescription>
          </div>
          <Select value={logLevel} onValueChange={setLogLevel}>
            <SelectTrigger className='w-40' aria-label='Filter audit logs'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>All levels</SelectItem>
              <SelectItem value='success'>Success</SelectItem>
              <SelectItem value='warn'>Warnings</SelectItem>
              <SelectItem value='error'>Errors</SelectItem>
              <SelectItem value='info'>Information</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className={'p-4 flex flex-col gap-2 overflow-y-auto h-full'}>
        {error ? readError : null}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Level</TableHead>
              <TableHead>Activity</TableHead>
              <TableHead>Time</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredLogs.map((value) => (
              <LogItem entry={value} key={`log_${value.id}`} />
            ))}
            {!filteredLogs.length ? (
              <TableRow>
                <TableCell colSpan={3} className='text-muted-foreground'>
                  {logs.length ? 'No events match this filter.' : 'No audit events yet.'}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
