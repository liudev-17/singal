import request from '@/utils/request'

export interface AddContactPayload {
  userId: number
  contactUsername: string
  remark?: string
}

export interface ContactResult {
  id: number
  userId: number
  contactUserId: number
  contactUsername: string
  contactNickname?: string
  contactAvatarUrl?: string
  remark?: string
  createdAt?: string
}

export function addContactApi(data: AddContactPayload): Promise<ContactResult> {
  return request.post('/api/contacts', data) as unknown as Promise<ContactResult>
}

export function fetchContactsApi(userId: number): Promise<ContactResult[]> {
  return request.get('/api/contacts', { params: { userId } }) as unknown as Promise<ContactResult[]>
}
