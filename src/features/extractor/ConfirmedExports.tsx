import { Download } from 'lucide-react'
import { useState } from 'react'
import { api } from '../../services/api'

export default function ConfirmedExports({ setId, className }: { setId: string; className: string }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function download(format: 'csv' | 'json') {
    setPending(true)
    setError('')
    try {
      await api.exportConfirmed(setId, format)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not export the outcomes.')
    } finally {
      setPending(false)
    }
  }
  return <>
    <button className={className} type="button" disabled={pending} onClick={() => void download('csv')}><Download size={15} aria-hidden="true" /> Export CSV</button>
    <button className={className} type="button" disabled={pending} onClick={() => void download('json')}>Export JSON</button>
    {error && <p role="alert">{error}</p>}
  </>
}
