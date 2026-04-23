package com.example.signal_backend.dto.contact;

import lombok.Data;

import java.time.LocalDateTime;

@Data
public class ContactResponse {

    private Long id;

    private Long userId;

    private Long contactUserId;

    private String contactUsername;

    private String contactNickname;

    private String contactAvatarUrl;

    private String remark;

    private LocalDateTime createdAt;
}
