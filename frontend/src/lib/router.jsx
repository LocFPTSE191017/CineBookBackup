import { createContext, useContext, useEffect, useState } from 'react'

const RouterContext = createContext({ path: '/', search: '', navigate: () => {} })

function readUrl() {
  return { path: window.location.pathname, search: window.location.search }
}

export function RouterProvider({ children }) {
  const [url, setUrl] = useState(readUrl)

  useEffect(() => {
    const onPopState = () => setUrl(readUrl())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (to, { replace = false } = {}) => {
    if (to !== window.location.pathname + window.location.search) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', to)
      const [path, search = ''] = to.split('?')
      setUrl({ path, search: search ? `?${search}` : '' })
    }
    window.scrollTo(0, 0)
  }

  return <RouterContext.Provider value={{ path: url.path, search: url.search, navigate }}>{children}</RouterContext.Provider>
}

export function useRouter() {
  return useContext(RouterContext)
}

export function Link({ to, children, onClick, ...rest }) {
  const { navigate } = useRouter()

  return (
    <a
      href={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
        event.preventDefault()
        navigate(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
