import { useCallback, useEffect, useState } from 'react'

export default function useAsyncData(loadData) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)

  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  useEffect(() => {
    let active = true
    loadData()
      .then((result) => {
        if (active) setResult({ loadData, revision, data: result, error: null })
      })
      .catch((requestError) => {
        if (active) setResult({ loadData, revision, data: null, error: requestError })
      })
    return () => {
      active = false
    }
  }, [loadData, revision])

  const sameLoader = result?.loadData === loadData
  const currentResult = sameLoader && result.revision === revision
  const data = sameLoader ? result.data : null
  const loading = !currentResult
  const error = currentResult ? result.error : null

  return { data, loading, error, refresh }
}
