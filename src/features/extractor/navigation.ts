export function extractorPath(courseId: string, view?: 'confirmed') {
  const search = new URLSearchParams({ courseId })
  if (view) search.set('view', view)
  return '/extractor?' + search
}
