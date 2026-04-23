package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class SignedPreKey {

    private Long id;

    private Long userId;

    private Integer deviceId;

    private Integer signedPreKeyId;

    private String publicKey;

    private String signature;

    private LocalDateTime createdAt;
}
