// {{name}} marks a value to fill in when a prompt is copied. A name starts with a letter or a digit and
// holds letters, digits, spaces and _ . - only, so code such as {{ color: 'red' }} or {{{x}}} stays plain text.
const VARIABLE = /(?<!\{)\{\{[ \t]*([\p{L}\p{N}][\p{L}\p{N}\p{M} _.-]{0,59}?)[ \t]*\}\}(?!\})/gu

const keyOf = (name) => name.toLowerCase()

/** The names in the text, each once and in order. {{Topic}} and {{topic}} are the same variable. */
export function findVariables(text) {
  const names = new Map()
  for (const [, name] of (text || '').matchAll(VARIABLE)) {
    if (!names.has(keyOf(name))) names.set(keyOf(name), name)
  }
  return [...names.values()]
}

/** The text with every value put in exactly as typed. A blank value leaves its placeholder. */
export function fillVariables(text, values) {
  const byKey = new Map(Object.entries(values).map(([name, value]) => [keyOf(name), value]))
  return text.replace(VARIABLE, (placeholder, name) => {
    const value = byKey.get(keyOf(name)) ?? ''
    return value.trim() ? value : placeholder
  })
}
