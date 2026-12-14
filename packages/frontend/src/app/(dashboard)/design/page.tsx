import { Suspense } from 'react'
import { CardHeader, Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default async function DesignPage() {
  return (
    <>
      <div className='mb-8 flex items-center justify-between'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>Design System</h2>
          <p className='text-muted-foreground'>Shows UI components</p>
        </div>
      </div>

      <Suspense fallback={<>Loading...</>}>
        <Card>
          <CardHeader>
            <h3>Badge</h3>
          </CardHeader>
          <CardContent className={'flex gap-2'}>
            <Badge>Default</Badge>
            <Badge variant='info'>Info</Badge>
            <Badge variant='success'>Success</Badge>
            <Badge variant='warn'>Warn</Badge>
            <Badge variant='danger'>Danger</Badge>
            <Badge variant='primary'>Primary</Badge>
            <Badge variant='secondary'>Secondary</Badge>
            <Badge variant='muted'>Muted</Badge>
            <Badge variant='outline'>Outline</Badge>
          </CardContent>
        </Card>
      </Suspense>
    </>
  )
}
