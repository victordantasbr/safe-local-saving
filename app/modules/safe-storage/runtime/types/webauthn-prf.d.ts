interface AuthenticationExtensionsClientInputs {
  prf?: {
    eval?: {
      first: BufferSource
      second?: BufferSource
    }
  }
}

interface AuthenticationExtensionsClientOutputs {
  prf?: {
    enabled?: boolean
    results?: {
      first?: ArrayBuffer
      second?: ArrayBuffer
    }
  }
}

interface PublicKeyCredential {
  getClientExtensionResults(): AuthenticationExtensionsClientOutputs
}
