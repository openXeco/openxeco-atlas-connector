'use client'

import React from 'react'

interface MessageProps {
  message?: string
  success: boolean
  durationSec?: number
}

export function Message({ children, message, success, durationSec = 3 }: React.PropsWithChildren<MessageProps>) {
  const [isVisible, setIsVisible] = React.useState(true)

  React.useEffect(() => {
    if (durationSec === 99) {
      return
    }

    const timeout = setTimeout(() => {
      setIsVisible(false)
    }, durationSec * 1000)

    return () => clearTimeout(timeout)
  }, [durationSec])

  if (!isVisible) {
    return undefined
  }

  return (
    <div>
      {success ? (
        <div className='rounded-md bg-green-500/10 py-2 px-4 text-sm text-green-700 flex'>{children || message}</div>
      ) : (
        <div className='rounded-md bg-destructive/10 py-2 px-4 text-sm text-destructive flex'>
          {children || message}
        </div>
      )}
    </div>
  )
}
