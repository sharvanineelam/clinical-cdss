import { useState, useCallback, useEffect } from 'react'

/**
 * Custom hook for making API requests with loading, data, and error state tracking.
 * 
 * @param {Function} apiFunc - The async function to call
 * @param {boolean} immediate - Whether to call the function immediately on mount
 * @param {Array} initialArgs - Initial arguments if immediate is true
 */
export function useApi(apiFunc, immediate = false, initialArgs = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(immediate)
  const [error, setError] = useState(null)

  const execute = useCallback(async (...args) => {
    setLoading(true)
    setError(null)
    try {
      const response = await apiFunc(...args)
      // If response has data property (like axios response), extract it
      const responseData = response && response.data !== undefined ? response.data : response
      setData(responseData)
      return { data: responseData, error: null }
    } catch (err) {
      const errorMsg = 
        err.response?.data?.detail || 
        err.response?.data?.message || 
        err.message || 
        'An unexpected error occurred'
      setError(errorMsg)
      return { data: null, error: errorMsg }
    } finally {
      setLoading(false)
    }
  }, [apiFunc])

  useEffect(() => {
    if (immediate) {
      execute(...initialArgs)
    }
  }, [immediate]) // Note: execute not added to dependency to avoid refetch loops

  return {
    data,
    setData,
    loading,
    error,
    execute,
    reset: () => {
      setData(null)
      setError(null)
      setLoading(false)
    }
  }
}

export default useApi
