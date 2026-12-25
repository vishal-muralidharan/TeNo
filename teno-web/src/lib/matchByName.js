import { normalizeText } from './appHelpers'

/**
 * The items a typed name can mean: those with exactly this name, otherwise those whose name starts with it.
 * More than one item means the name is ambiguous.
 */
export function matchByName(items, nameOf, typed) {
  const wanted = normalizeText(typed)
  if (!wanted) return []
  const exact = items.filter((item) => normalizeText(nameOf(item)) === wanted)
  return exact.length > 0 ? exact : items.filter((item) => normalizeText(nameOf(item)).startsWith(wanted))
}
