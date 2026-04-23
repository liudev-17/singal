package com.example.signal_backend.dto.message;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Size;

@Data
public class SendMessageRequest {

    @NotBlank(message = "clientMessageId is required")
    @Size(max = 64, message = "clientMessageId length must be <= 64")
    private String clientMessageId;

    @NotNull(message = "senderUserId is required")
    private Long senderUserId;

    @NotNull(message = "receiverUserId is required")
    private Long receiverUserId;

    @NotNull(message = "senderDeviceId is required")
    private Integer senderDeviceId;

    @NotNull(message = "receiverDeviceId is required")
    private Integer receiverDeviceId;

    @NotBlank(message = "messageType is required")
    @Size(max = 32, message = "messageType length must be <= 32")
    private String messageType;

    @NotBlank(message = "cipherText is required")
    private String cipherText;

    private Integer messageVersion;
}
