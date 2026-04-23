package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class OneTimePreKey {

    private Long id;

    private Long userId;

    private Integer deviceId;

    private Integer preKeyId;

    private String publicKey;

    private Integer isUsed;

    private LocalDateTime createdAt;
}
