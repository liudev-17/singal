package com.example.signal_backend.dto.signal;

import lombok.Data;

@Data
public class PreKeyBundleResponse {

    private Long userId;

    private Integer deviceId;

    private Integer registrationId;

    private String identityKeyPublic;

    private Integer signedPreKeyId;

    private String signedPreKeyPublic;

    private String signedPreKeySignature;

    private Integer kyberPreKeyId;

    private String kyberPreKeyPublic;

    private String kyberPreKeySignature;

    private Integer oneTimePreKeyId;

    private String oneTimePreKeyPublic;
}
