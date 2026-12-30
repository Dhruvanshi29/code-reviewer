import axios from 'axios'

/** Turn a failed request into something the user can act on. */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail
    if (typeof detail === 'string' && detail) return detail
    if (error.response?.status === 429) return 'Too many requests. Wait a minute and try again.'
    if (error.response?.status === 422) return 'The server could not accept this input. Check the code is not empty or over 200 KB.'
    if (error.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.'
    if (!error.response) return 'Could not reach the server. It may still be starting up, so try again in a minute.'
    return `The server returned an error (${error.response.status}). Please try again.`
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}
