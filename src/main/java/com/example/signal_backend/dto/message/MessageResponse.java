package com.example.signal_backend.dto.message;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class MessageResponse {

    private Long id;

    private String clientMessageId;

    private Long senderUserId;

    private Long receiverUserId;

    private Integer senderDeviceId;

    private Integer receiverDeviceId;

    private String messageType;

    private String cipherText;

    private Integer messageVersion;

    private String status;

    private LocalDateTime serverReceivedAt;

    private LocalDateTime deliveredAt;

    private LocalDateTime pulledAt;

    private LocalDateTime createdAt;
}
