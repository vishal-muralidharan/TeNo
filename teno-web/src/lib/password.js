export const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.'

export function isStrongPassword(pass) {
  const minLength = 8
  const hasUpper = /[A-Z]/.test(pass)
  const hasLower = /[a-z]/.test(pass)
  const hasNumber = /[0-9]/.test(pass)
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(pass)
  return pass.length >= minLength && hasUpper && hasLower && hasNumber && hasSpecial
}
