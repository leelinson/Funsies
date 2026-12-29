import type { Audit } from './audit'
import type { Profile, Term, University } from './types'

/** What every connected feature needs to know about the student at once. */
export type Context = { uni: University; profile: Profile; term: Term; audit: Audit | null }
