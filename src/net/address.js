// Supabase's dashboard shows the address of its database, which ends in /rest/v1. Pasted
// into the settings like that, every sign-in went to an address that does not exist.
// This gives the address of the project itself, whichever one was copied.
export const projectUrl = url => (url ?? '').trim().replace(/(\/(rest|auth)\/v1)?\/*$/, '');
