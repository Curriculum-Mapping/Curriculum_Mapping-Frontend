export function mismatchedSyllabusTitle(courseTitle: string, ...titles: Array<string | null | undefined>) {
  const normalize = (title: string) => title.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
  return titles.find((title) => title && normalize(title) !== normalize(courseTitle))
}
