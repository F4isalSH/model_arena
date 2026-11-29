import type { NextFunction, Request, Response } from 'express'
import type { ApiError } from '../shared/types.ts'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Every error leaves the BFF as { error: string } with a fitting status code.
export function errorHandler(err: unknown, _req: Request, res: Response<ApiError>, _next: NextFunction) {
  const status =
    typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 500
  const message = err instanceof Error ? err.message : 'Unexpected error'
  if (status >= 500) console.error(err)
  res.status(status).json({ error: message })
}
