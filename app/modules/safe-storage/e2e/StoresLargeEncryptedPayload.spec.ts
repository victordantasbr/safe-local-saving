import { expect, test } from '@playwright/test'

test('stores and reads an AES-GCM ciphertext larger than 5 MiB in browser IndexedDB', async ({ page }) => {
  await page.goto('/')

  const result = await page.evaluate(async () => {
    const repositoryUrl = new URL(
      '/_nuxt/modules/safe-storage/runtime/storage/indexedDbEnvelopeRepo.ts',
      location.origin,
    ).href
    const { clearVault, readEnvelope, writeEnvelope } = await import(repositoryUrl)

    const plaintext = new Uint8Array(6 * 1024 * 1024)
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt'],
    )
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      plaintext,
    ))
    let binary = ''
    const chunkSize = 0x8000
    for (let offset = 0; offset < ciphertext.length; offset += chunkSize) {
      binary += String.fromCharCode(...ciphertext.subarray(offset, offset + chunkSize))
    }

    const dataKey = `e2e:large-envelope:${crypto.randomUUID()}`
    const envelope = {
      version: 1 as const,
      alg: 'AES-GCM' as const,
      iv: btoa(String.fromCharCode(...iv)),
      ciphertext: btoa(binary),
      updatedAt: new Date().toISOString(),
    }

    await writeEnvelope(dataKey, envelope)
    const stored = await readEnvelope(dataKey)
    const storageEstimate = await navigator.storage.estimate()
    await clearVault(`e2e:unused-meta:${crypto.randomUUID()}`, dataKey)

    return {
      storedCiphertextLength: stored?.ciphertext.length ?? 0,
      storedEnvelopeMatches: stored?.ciphertext === envelope.ciphertext,
      expectedCiphertextLength: envelope.ciphertext.length,
      plaintextBytes: plaintext.length,
      storageEstimate,
    }
  })

  expect(result.storedCiphertextLength).toBeGreaterThan(5 * 1024 * 1024)
  expect(result.storedCiphertextLength).toBe(result.expectedCiphertextLength)
  expect(result.storedEnvelopeMatches).toBe(true)
  expect(result.plaintextBytes).toBe(6 * 1024 * 1024)
  expect(result.storageEstimate.usage).toBeGreaterThan(5 * 1024 * 1024)
})
