'use client'

import { User, LogOut } from 'lucide-react'
import useSWR from 'swr'
import { apiFetcher } from '@/lib/swr'
import { useRouter } from 'next/navigation'
import type { User as TUser } from '@/types'
import { logout } from '@/app/actions/auth'
import { useActionState, useEffect } from 'react'
import { ApiClientError } from '@/lib/errors'
import { Button } from '@/components/ui/button'

export function Header() {
  const router = useRouter()
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: TUser }, Error>('/api/auth/me', apiFetcher)
  const unauthorized = error instanceof ApiClientError && error.statusCode === 401

  const [state, formAction] = useActionState(logout, undefined)

  useEffect(() => {
    if (!state?.success) {
      return
    }

    mutate(data, { revalidate: false }).then(() => {
      router.replace('/')
      router.refresh()
    })
  }, [state, mutate, router, data])

  useEffect(() => {
    if (unauthorized && !isValidating) {
      router.replace('/login')
    }
  }, [unauthorized, isValidating, router])

  const user = data?.data

  return (
    <header className='flex h-16 items-center justify-between border-b bg-card px-6'>
      <div>
        <h1 className='text-lg font-semibold'>Dashboard</h1>
      </div>
      {error && !unauthorized && (
        <div className='flex items-center gap-2'>
          <p role='status' className='text-sm'>
            Unable to check your session.
          </p>
          <Button type='button' variant='outline' size='sm' disabled={isValidating} onClick={() => void mutate()}>
            {isValidating ? 'Retrying...' : 'Retry'}
          </Button>
        </div>
      )}
      {!unauthorized && !isLoading && user && (
        <div className='flex items-center gap-4'>
          <div className='flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground'>
            <User className='h-5 w-5' />
            <span>{user?.email || 'Admin'}</span>
          </div>
          <form action={formAction}>
            <button
              type='submit'
              className='flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            >
              <LogOut className='h-5 w-5' />
              <span>Logout</span>
            </button>
          </form>
        </div>
      )}
    </header>
  )
}
