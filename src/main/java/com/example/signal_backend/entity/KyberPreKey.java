package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class KyberPreKey {

    private Long id;

    private Long userId;

    private Integer deviceId;

    private Integer kyberPreKeyId;

    private String publicKey;

    private String signature;

    private LocalDateTime createdAt;
}
