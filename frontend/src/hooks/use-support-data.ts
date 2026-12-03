import { useCallback, useEffect, useRef, useState } from "react"

interface SupportDataState<T> {
  data: T | null
  error: unknown
  loading: boolean
}

export function useSupportData<T>(
  key: string,
  loader: (signal: AbortSignal) => Promise<T>,
): SupportDataState<T> & { reload: () => void } {
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const [state, setState] = useState<SupportDataState<T>>({
    data: null,
    error: null,
    loading: true,
  })
  const [version, setVersion] = useState(0)

  const reload = useCallback(() => setVersion((value) => value + 1), [])

  useEffect(() => {
    const controller = new AbortController()
    setState((current) => ({ ...current, loading: true, error: null }))
    loaderRef
      .current(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ data, error: null, loading: false })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ data: null, error, loading: false })
        }
      })
    return () => controller.abort()
  }, [key, version])

  return { ...state, reload }
}
