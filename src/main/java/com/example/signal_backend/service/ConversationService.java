package com.example.signal_backend.service;

import com.example.signal_backend.dto.conversation.ConversationResponse;

import java.util.List;

public interface ConversationService {

    List<ConversationResponse> listConversations(Long userId);
}
