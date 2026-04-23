import request from '@/utils/request'

export interface RegisterPayload {
  username: string
  password: string
}

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterResult {
  userId: number
}

export interface LoginResult {
  userId: number
  username: string
  nickname?: string
  avatarUrl?: string
  token: string
}

export function registerApi(data: RegisterPayload): Promise<RegisterResult> {
  return request.post('/api/auth/register', data) as unknown as Promise<RegisterResult>
}

export function loginApi(data: LoginPayload): Promise<LoginResult> {
  return request.post('/api/auth/login', data) as unknown as Promise<LoginResult>
}
