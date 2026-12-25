/** Copies text, also in browsers without the clipboard API. Throws when the text was not copied. */
export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const field = document.createElement('textarea')
  field.value = text
  field.style.position = 'fixed'
  field.style.left = '-9999px'
  document.body.appendChild(field)
  try {
    field.select()
    if (!document.execCommand('copy')) throw new Error('copy was refused')
  } finally {
    field.remove()
  }
}
