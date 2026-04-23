package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Message {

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