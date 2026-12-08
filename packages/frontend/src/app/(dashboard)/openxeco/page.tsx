'use client'

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import useSWR from 'swr'
import { apiFetcher } from '@/lib/swr'
import { OxeLoginForm } from '@/components/openxeco/login-form'
import { CardHeader, Card, CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { OxeLogoutButton } from '@/components/openxeco/logout-button'
import { Badge } from '@/components/ui/badge'
import { OxeLogsList } from '@/components/openxeco/logs-list'
import { OxeRefreshSubmissionsButton } from '@/components/openxeco/refresh-submissions-button'
import { Message } from '@/components/ui/message'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { QuestionsList } from '@/components/openxeco/questions-list'
import { OxeSubmissionsList } from '@/components/openxeco/submissions-list'
import { SubmissionSuccessMessage } from '@/components/openxeco/submission-success-message'
import type { OxeConnectionStatusResponse } from '@/types'

export default function OpenXecoPage() {
  return (
    <Suspense fallback={<>Loading openXeco...</>}>
      <OpenXecoWorkspace />
    </Suspense>
  )
}

function OpenXecoWorkspace() {
  const searchParams = useSearchParams()
  const tab = searchParams.get('tab') === 'submissions' ? 'submissions' : 'connection'
  const { data, error, isLoading } = useSWR<OxeConnectionStatusResponse>('/api/openxeco', apiFetcher)
  const isConnected = !error && !!data?.data.connected
  const [message, _setMessage] = React.useState<string>('')
  const [messageSuccess, _setMessageSuccess] = React.useState<boolean>(true)
  const [messageId, _setMessageId] = React.useState(0)

  if (isLoading) {
    return <>Loading opeXeco...</>
  }

  if (error?.statusCode === 503) {
    return (
      <p role='alert' className='text-destructive'>
        {error.message}
      </p>
    )
  }

  return (
    <>
      <div className='mb-8 flex items-center justify-between'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>openXeco</h2>
          <p className='text-muted-foreground'>Import Entities from openXeco V1</p>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(nextTab) => {
          const url = new URL(window.location.href)
          url.searchParams.set('tab', nextTab)
          window.history.pushState(null, '', url)
        }}
        className='space-y-6'
      >
        <TabsList aria-label='openXeco workspace'>
          <TabsTrigger value='connection'>Connection</TabsTrigger>
          <TabsTrigger value='submissions'>Submissions</TabsTrigger>
        </TabsList>
        <TabsContent value='connection' forceMount className='space-y-6 data-[state=inactive]:hidden'>
          <div className={'flex flex-col gap-4'}>
            <div className={'flex gap-2 items-start'}>
              <Card className='w-1/3'>
                <CardHeader>
                  <CardTitle className={'text-lg'}>Connection</CardTitle>
                  <CardDescription>Connect to openXeco with your account.</CardDescription>
                </CardHeader>
                <CardContent className={'flex flex-col gap-4'}>
                  <Badge variant={isConnected ? 'success' : 'warn'}>
                    {error ? 'STATUS UNAVAILABLE' : isConnected ? 'CONNECTED' : 'NOT CONNECTED'}
                  </Badge>
                  {isConnected && data?.data.email ? (
                    <p className='text-sm text-muted-foreground break-all'>Connected as {data.data.email}</p>
                  ) : null}
                  {error ? (
                    <Message
                      message='Unable to load the openXeco connection status. Please try again.'
                      success={false}
                      durationSec={99}
                    />
                  ) : !isConnected ? (
                    <div className={'flex flex-col gap-2'}>
                      <OxeLoginForm />
                    </div>
                  ) : (
                    <div className={'flex flex-col gap-4 h-full'}>
                      <div className={'flex-grow-0 flex-shrink-0'}>
                        {!!message.trim() && (
                          <Message key={messageId} message={message} success={messageSuccess} durationSec={3} />
                        )}
                      </div>

                      <div className={'flex gap-2'}>
                        <OxeRefreshSubmissionsButton />
                        <OxeLogoutButton />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              <QuestionsList isConnected={isConnected} className={'w-2/3'} />
            </div>
            <div className={''}>
              <OxeLogsList className={'w-full overflow-hidden'} />
            </div>
          </div>
        </TabsContent>
        <TabsContent value={'submissions'} className={'space-y-6'}>
          <SubmissionSuccessMessage />
          <OxeSubmissionsList />
        </TabsContent>
      </Tabs>
    </>
  )
}
