import type { ReactNode } from 'react'
import { navigate } from '../navigation.ts'

type PageLinkProps = {
  href: string
  children: ReactNode
}

export function PageLink({ href, children }: PageLinkProps) {
  return (
    <a
      href={href}
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
          return
        }

        event.preventDefault()
        navigate(href)
      }}
    >
      {children}
    </a>
  )
}
