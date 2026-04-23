const TOKEN_KEY = 'signal_demo_token'
const CURRENT_USER_KEY = 'signal_demo_current_user'
const KNOWN_USERS_KEY = 'signal_demo_known_users'

export interface DemoUserProfile {
  userId: number
  username?: string
  nickname?: string
  avatarUrl?: string
}

export function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function removeToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

function parseUser(value: string | null): DemoUserProfile | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as DemoUserProfile
    if (!parsed || typeof parsed.userId !== 'number') return null
    return parsed
  } catch {
    return null
  }
}

export function getCurrentUser(): DemoUserProfile | null {
  return parseUser(localStorage.getItem(CURRENT_USER_KEY))
}

export function setCurrentUser(user: DemoUserProfile): void {
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user))
}

export function removeCurrentUser(): void {
  localStorage.removeItem(CURRENT_USER_KEY)
}

export function getKnownUsers(): DemoUserProfile[] {
  const raw = localStorage.getItem(KNOWN_USERS_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as DemoUserProfile[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item) => item && typeof item.userId === 'number')
  } catch {
    return []
  }
}

export function upsertKnownUser(user: DemoUserProfile): void {
  const list = getKnownUsers()
  const idx = list.findIndex((item) => item.userId === user.userId)
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...user }
  } else {
    list.push(user)
  }
  localStorage.setItem(KNOWN_USERS_KEY, JSON.stringify(list))
}
