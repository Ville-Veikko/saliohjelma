import type { ReactNode } from 'react'
import type { AsyncData } from '../lib/async'

interface Props<T> {
  data: AsyncData<T>
  loadingText?: string
  errorText?: string
  children: (value: T) => ReactNode
}

/** Renderöi AsyncData-tilan paikallaan ilman layout-hyppyä. */
export default function AsyncBoundary<T>({ data, loadingText = 'Ladataan…', errorText, children }: Props<T>) {
  if (data.status === 'success') return <>{children(data.data)}</>
  if (data.status === 'error') return <div className="hist-empty">{errorText ?? `Virhe: ${data.error}`}</div>
  return <div className="hist-empty">{loadingText}</div>
}
