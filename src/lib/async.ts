/** Yhtenäinen async-tila Sheets-hauille. Komponentit renderöivät tilan paikallaan. */
export type AsyncData<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: string }

export const idle = <T>(): AsyncData<T> => ({ status: 'idle' })
export const loading = <T>(): AsyncData<T> => ({ status: 'loading' })
export const success = <T>(data: T): AsyncData<T> => ({ status: 'success', data })
export const failure = <T>(error: string): AsyncData<T> => ({ status: 'error', error })
