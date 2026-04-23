import request from '@/utils/request'

export interface SendMessagePayload {
  clientMessageId: string
  senderUserId: number
  receiverUserId: number
  senderDeviceId: number
  receiverDeviceId: number
  messageType: string
  cipherText: string
  messageVersion?: number
}

export interface MessageResult {
  id: number
  clientMessageId: string
  senderUserId: number
  receiverUserId: number
  senderDeviceId: number
  receiverDeviceId: number
  messageType: string
  cipherText: string
  messageVersion: number
  status: string
  createdAt?: string
}

export function sendMessageApi(data: SendMessagePayload): Promise<MessageResult> {
  return request.post('/api/messages', data) as unknown as Promise<MessageResult>
}

export function fetchOfflineMessagesApi(receiverUserId: number): Promise<MessageResult[]> {
  return request.get('/api/messages/offline', {
    params: { receiverUserId },
  }) as unknown as Promise<MessageResult[]>
}

export function fetchHistoryMessagesApi(userId: number, peerUserId: number): Promise<MessageResult[]> {
  return request.get('/api/messages/history', {
    params: { userId, peerUserId },
  }) as unknown as Promise<MessageResult[]>
}
