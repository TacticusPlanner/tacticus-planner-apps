const UUID = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi
const LONG_NUMBER = /\d{4,}/g

/** Text with record ids taken out before it is reported: a UUID reads `{id}` and a number of four
 *  or more digits reads `{n}`. */
export function replaceIds(text: string): string {
  return text.replaceAll(UUID, "{id}").replaceAll(LONG_NUMBER, "{n}")
}
