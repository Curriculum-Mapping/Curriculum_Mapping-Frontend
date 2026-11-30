import { mockApi } from './mockApi'

// Integration seam: replace this export with an HTTP implementation that follows
// the backend team's contract. Components and context do not depend on fetch details.
export const api = mockApi
