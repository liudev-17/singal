package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class IdentityKey {

    private Long id;

    private Long userId;

    private Integer deviceId;

    private String identityKeyPublic;

    private LocalDateTime createdAt;
}
