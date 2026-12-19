import { describe, it, expect } from 'vitest'
import { requireFirebaseConfig } from '../../src/lib/firebaseConfig'

const fullEnv = () => ({
  VITE_FIREBASE_API_KEY: 'test-api-key-value',
  VITE_FIREBASE_AUTH_DOMAIN: 'test-auth-domain-value',
  VITE_FIREBASE_PROJECT_ID: 'test-project-id-value',
  VITE_FIREBASE_APP_ID: 'test-app-id-value',
  VITE_FIREBASE_STORAGE_BUCKET: 'test-bucket-value',
  VITE_FIREBASE_MESSAGING_SENDER_ID: 'test-sender-value',
  VITE_FIREBASE_MEASUREMENT_ID: 'test-measurement-value',
})

describe('requireFirebaseConfig', () => {
  it('missing api key names VITE_FIREBASE_API_KEY in the error', () => {
    const env = { ...fullEnv(), VITE_FIREBASE_API_KEY: '' }

    expect(() => requireFirebaseConfig(env)).toThrow('Missing Firebase config: VITE_FIREBASE_API_KEY')
    expect(() => requireFirebaseConfig(env)).not.toThrow(/VITE_FIREBASE_PROJECT_ID/)
  })

  it('all four required values present returns the config', () => {
    const config = requireFirebaseConfig(fullEnv())

    expect(config).toEqual({
      apiKey: 'test-api-key-value',
      authDomain: 'test-auth-domain-value',
      projectId: 'test-project-id-value',
      storageBucket: 'test-bucket-value',
      messagingSenderId: 'test-sender-value',
      appId: 'test-app-id-value',
      measurementId: 'test-measurement-value',
    })
  })

  it('the error never contains a value', () => {
    const env = fullEnv()
    delete env.VITE_FIREBASE_AUTH_DOMAIN
    env.VITE_FIREBASE_APP_ID = undefined

    let message = ''
    try {
      requireFirebaseConfig(env)
    } catch (error) {
      message = error.message
    }

    expect(message).toContain('VITE_FIREBASE_AUTH_DOMAIN')
    expect(message).toContain('VITE_FIREBASE_APP_ID')
    for (const value of Object.values(fullEnv())) {
      expect(message).not.toContain(value)
    }
  })
})
