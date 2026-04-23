package com.example.signal_backend.service;

import com.example.signal_backend.dto.message.MessageResponse;
import com.example.signal_backend.dto.message.SendMessageRequest;

import java.util.List;

public interface MessageService {

    MessageResponse sendMessage(SendMessageRequest request);

    List<MessageResponse> pullOfflineMessages(Long receiverUserId);

    List<MessageResponse> listHistoryMessages(Long userId, Long peerUserId);
}
