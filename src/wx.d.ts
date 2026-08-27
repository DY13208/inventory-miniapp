declare const wx: {
  cloud?: {
    init: (options?: Record<string, unknown>) => void
    callFunction: (options: { name: string; data?: Record<string, unknown> }) => Promise<{ result: unknown }>
  }
}
