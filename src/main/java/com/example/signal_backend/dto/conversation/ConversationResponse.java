package com.example.signal_backend.dto.conversation;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ConversationResponse {

    private Long peerUserId;

    private String peerUsername;

    private String peerNickname;

    private String lastMessage;

    private String lastMessageType;

    private LocalDateTime lastMessageTime;
}
