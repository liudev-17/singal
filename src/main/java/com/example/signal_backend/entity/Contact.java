package com.example.signal_backend.entity;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class Contact {

    private Long id;

    private Long userId;

    private Long contactUserId;

    private String remark;

    private LocalDateTime createdAt;
}
