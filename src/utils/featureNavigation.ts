export function featureBackState(feature: string, pathname = window.location.pathname) {
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  return path === feature || path.startsWith(`${feature}/`) ? { featureBack: feature } : undefined
}
