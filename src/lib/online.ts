/**
 * Wartet auf ein Schreib-Promise nur, wenn das Gerät online ist. Offline landet die Änderung
 * im lokalen Cache und wird später gesendet; das Promise wird dann erst nach dem Reconnect erfüllt.
 * Fehler des (nicht abgewarteten) Promises werden geloggt.
 */
export async function awaitIfOnline(
  promise: Promise<unknown>,
  isOnline: () => boolean = () => navigator.onLine,
): Promise<void> {
  if (isOnline()) {
    await promise
    return
  }
  promise.catch((e: unknown) => console.error('Schreibvorgang fehlgeschlagen', e))
}
