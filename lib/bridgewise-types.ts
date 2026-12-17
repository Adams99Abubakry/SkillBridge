export const bridgewiseModes = ['chat','jobs','gigs'] as const
export type BridgewiseMode = typeof bridgewiseModes[number]
export type BridgewiseTurn = { role: 'user' | 'assistant'; content: string }
export type BridgewiseListing = { title: string; detail: string; href: string }
