import { useEffect, useState } from 'react'

type CopyState = 'idle' | 'copied' | 'failed'

export function CodeBlock({ code, label }: { code: string; label: string }) {
  const [state, setState] = useState<CopyState>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])

  const copy = () =>
    // `clipboard` is undefined outside secure contexts.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(code))
      .then(
        () => setState('copied'),
        () => setState('failed')
      )

  return (
    <div className="code">
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
      <button type="button" onClick={copy} aria-label={state === 'idle' ? label : undefined}>
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : 'Copy'}
      </button>
    </div>
  )
}
