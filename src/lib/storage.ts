/**
 * Asks the browser not to clear the data when it needs space. Safari grants it to apps opened
 * from the Home Screen, and may forget it, so it is asked for on every launch.
 * `null` means the browser cannot say.
 */
export async function keepStorage(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    return null
  }
}
