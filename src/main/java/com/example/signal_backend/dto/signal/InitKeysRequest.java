package com.example.signal_backend.dto.signal;

import lombok.Data;

import javax.validation.Valid;
import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotEmpty;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Size;
import java.util.List;

@Data
public class InitKeysRequest {

    @NotNull(message = "userId is required")
    private Long userId;

    @NotNull(message = "deviceId is required")
    private Integer deviceId;

    @Size(max = 128, message = "deviceName length must be <= 128")
    private String deviceName;

    @NotNull(message = "registrationId is required")
    private Integer registrationId;

    @NotBlank(message = "identityKeyPublic is required")
    private String identityKeyPublic;

    @NotNull(message = "signedPreKeyId is required")
    private Integer signedPreKeyId;

    @NotBlank(message = "signedPreKeyPublic is required")
    private String signedPreKeyPublic;

    @NotBlank(message = "signedPreKeySignature is required")
    private String signedPreKeySignature;

    @NotNull(message = "kyberPreKeyId is required")
    private Integer kyberPreKeyId;

    @NotBlank(message = "kyberPreKeyPublic is required")
    private String kyberPreKeyPublic;

    @NotBlank(message = "kyberPreKeySignature is required")
    private String kyberPreKeySignature;

    @Valid
    @NotEmpty(message = "oneTimePreKeys is required")
    private List<OneTimePreKeyItem> oneTimePreKeys;

    @Data
    public static class OneTimePreKeyItem {

        @NotNull(message = "preKeyId is required")
        private Integer preKeyId;

        @NotBlank(message = "publicKey is required")
        private String publicKey;
    }
}
