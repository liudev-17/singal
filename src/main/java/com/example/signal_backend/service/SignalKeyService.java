package com.example.signal_backend.service;

import com.example.signal_backend.dto.signal.InitKeysRequest;
import com.example.signal_backend.dto.signal.PreKeyBundleResponse;

public interface SignalKeyService {

    void initKeys(InitKeysRequest request);

    PreKeyBundleResponse getPreKeyBundle(Long userId, Integer deviceId);
}
