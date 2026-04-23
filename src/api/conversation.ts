import request from '@/utils/request'

export interface ConversationResult {
  peerUserId: number
  peerUsername: string
  peerNickname?: string
  lastMessage: string
  lastMessageType: string
  lastMessageTime?: string
}

export function fetchConversationsApi(userId: number): Promise<ConversationResult[]> {
  return request.get('/api/conversations', { params: { userId } }) as unknown as Promise<ConversationResult[]>
}
