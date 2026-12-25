import { toMs } from './linkOrder'

export const MAX_PRICE = 40

/** Cart items still to buy. Every list, count and command shows these. */
export const itemsToBuy = (items) => items.filter((item) => !item.boughtAt)

/** Bought items, the latest first. */
export const boughtItems = (items) => items
  .filter((item) => item.boughtAt)
  .sort((a, b) => toMs(b.boughtAt) - toMs(a.boughtAt))

/** A price is kept as typed, in any currency. */
export const cleanPrice = (value) => String(value ?? '').trim().slice(0, MAX_PRICE)
