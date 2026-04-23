package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Device {

    private Long id;

    private Long userId;

    private Integer deviceId;

    private String deviceName;

    private Integer registrationId;

    private Integer isPrimary;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}