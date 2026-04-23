package com.example.signal_backend.service.impl;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.signal.InitKeysRequest;
import com.example.signal_backend.dto.signal.PreKeyBundleResponse;
import com.example.signal_backend.entity.Device;
import com.example.signal_backend.entity.IdentityKey;
import com.example.signal_backend.entity.KyberPreKey;
import com.example.signal_backend.entity.OneTimePreKey;
import com.example.signal_backend.entity.SignedPreKey;
import com.example.signal_backend.mapper.DeviceMapper;
import com.example.signal_backend.mapper.IdentityKeyMapper;
import com.example.signal_backend.mapper.KyberPreKeyMapper;
import com.example.signal_backend.mapper.OneTimePreKeyMapper;
import com.example.signal_backend.mapper.SignedPreKeyMapper;
import com.example.signal_backend.service.SignalKeyService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.CollectionUtils;

import java.util.ArrayList;
import java.util.List;

@Service
public class SignalKeyServiceImpl implements SignalKeyService {

    private static final Logger log = LoggerFactory.getLogger(SignalKeyServiceImpl.class);

    private final DeviceMapper deviceMapper;
    private final IdentityKeyMapper identityKeyMapper;
    private final SignedPreKeyMapper signedPreKeyMapper;
    private final KyberPreKeyMapper kyberPreKeyMapper;
    private final OneTimePreKeyMapper oneTimePreKeyMapper;

    public SignalKeyServiceImpl(DeviceMapper deviceMapper,
                                IdentityKeyMapper identityKeyMapper,
                                SignedPreKeyMapper signedPreKeyMapper,
                                KyberPreKeyMapper kyberPreKeyMapper,
                                OneTimePreKeyMapper oneTimePreKeyMapper) {
        this.deviceMapper = deviceMapper;
        this.identityKeyMapper = identityKeyMapper;
        this.signedPreKeyMapper = signedPreKeyMapper;
        this.kyberPreKeyMapper = kyberPreKeyMapper;
        this.oneTimePreKeyMapper = oneTimePreKeyMapper;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void initKeys(InitKeysRequest request) {
        Device device = new Device();
        device.setUserId(request.getUserId());
        device.setDeviceId(request.getDeviceId());
        device.setDeviceName(request.getDeviceName());
        device.setRegistrationId(request.getRegistrationId());
        device.setIsPrimary(1);
        deviceMapper.upsertDevice(device);

        IdentityKey identityKey = new IdentityKey();
        identityKey.setUserId(request.getUserId());
        identityKey.setDeviceId(request.getDeviceId());
        identityKey.setIdentityKeyPublic(request.getIdentityKeyPublic());
        identityKeyMapper.upsertIdentityKey(identityKey);

        SignedPreKey signedPreKey = new SignedPreKey();
        signedPreKey.setUserId(request.getUserId());
        signedPreKey.setDeviceId(request.getDeviceId());
        signedPreKey.setSignedPreKeyId(request.getSignedPreKeyId());
        signedPreKey.setPublicKey(request.getSignedPreKeyPublic());
        signedPreKey.setSignature(request.getSignedPreKeySignature());
        signedPreKeyMapper.upsertSignedPreKey(signedPreKey);

        KyberPreKey kyberPreKey = new KyberPreKey();
        kyberPreKey.setUserId(request.getUserId());
        kyberPreKey.setDeviceId(request.getDeviceId());
        kyberPreKey.setKyberPreKeyId(request.getKyberPreKeyId());
        kyberPreKey.setPublicKey(request.getKyberPreKeyPublic());
        kyberPreKey.setSignature(request.getKyberPreKeySignature());
        kyberPreKeyMapper.upsertKyberPreKey(kyberPreKey);

        if (CollectionUtils.isEmpty(request.getOneTimePreKeys())) {
            log.warn("signal.keys.init no one-time prekeys user={}, device={}", request.getUserId(), request.getDeviceId());
            return;
        }

        List<OneTimePreKey> oneTimePreKeys = new ArrayList<>(request.getOneTimePreKeys().size());
        for (InitKeysRequest.OneTimePreKeyItem item : request.getOneTimePreKeys()) {
            OneTimePreKey oneTimePreKey = new OneTimePreKey();
            oneTimePreKey.setUserId(request.getUserId());
            oneTimePreKey.setDeviceId(request.getDeviceId());
            oneTimePreKey.setPreKeyId(item.getPreKeyId());
            oneTimePreKey.setPublicKey(item.getPublicKey());
            oneTimePreKey.setIsUsed(0);
            oneTimePreKeys.add(oneTimePreKey);
        }

        int firstPreKeyId = request.getOneTimePreKeys().get(0).getPreKeyId();
        int lastPreKeyId = request.getOneTimePreKeys().get(request.getOneTimePreKeys().size() - 1).getPreKeyId();
        log.info("signal.keys.init upload one-time prekeys user={}, device={}, count={}, firstPreKeyId={}, lastPreKeyId={}, signedPreKeyId={}, kyberPreKeyId={}",
                request.getUserId(), request.getDeviceId(), request.getOneTimePreKeys().size(), firstPreKeyId, lastPreKeyId,
                request.getSignedPreKeyId(), request.getKyberPreKeyId());

        oneTimePreKeyMapper.batchUpsert(oneTimePreKeys);

        int totalCount = oneTimePreKeyMapper.countAllByUserAndDevice(request.getUserId(), request.getDeviceId());
        int availableCount = oneTimePreKeyMapper.countAvailableByUserAndDevice(request.getUserId(), request.getDeviceId());
        log.info("signal.keys.init saved one-time prekeys user={}, device={}, totalCount={}, availableCount={}",
                request.getUserId(), request.getDeviceId(), totalCount, availableCount);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PreKeyBundleResponse getPreKeyBundle(Long userId, Integer deviceId) {
        Device device = deviceMapper.findByUserIdAndDeviceId(userId, deviceId);
        if (device == null) {
            throw new SignalKeyException(ResultCode.USER_NOT_FOUND, "device not found");
        }

        IdentityKey identityKey = identityKeyMapper.findByUserIdAndDeviceId(userId, deviceId);
        if (identityKey == null) {
            throw new SignalKeyException(ResultCode.BAD_REQUEST, "identity key not found");
        }

        SignedPreKey signedPreKey = signedPreKeyMapper.findLatestByUserIdAndDeviceId(userId, deviceId);
        if (signedPreKey == null) {
            throw new SignalKeyException(ResultCode.BAD_REQUEST, "signed pre key not found");
        }

        KyberPreKey kyberPreKey = kyberPreKeyMapper.findLatestByUserIdAndDeviceId(userId, deviceId);
        if (kyberPreKey == null) {
            throw new SignalKeyException(ResultCode.BAD_REQUEST, "kyber pre key not found");
        }

        int availableBefore = oneTimePreKeyMapper.countAvailableByUserAndDevice(userId, deviceId);
        int totalBefore = oneTimePreKeyMapper.countAllByUserAndDevice(userId, deviceId);
        log.info("signal.prekey-bundle before allocate user={}, device={}, totalOneTimePreKeys={}, availableOneTimePreKeys={}",
                userId, deviceId, totalBefore, availableBefore);

        OneTimePreKey oneTimePreKey = oneTimePreKeyMapper.findFirstUnusedForUpdate(userId, deviceId);
        if (oneTimePreKey == null) {
            if (totalBefore == 0) {
                log.warn("signal.prekey-bundle no one-time prekey records user={}, device={}", userId, deviceId);
            } else {
                log.warn("signal.prekey-bundle all one-time prekeys consumed user={}, device={}, total={}", userId, deviceId, totalBefore);
            }
            throw new SignalKeyException(ResultCode.BAD_REQUEST, "no available one-time pre key");
        }

        int marked = oneTimePreKeyMapper.markAsUsed(oneTimePreKey.getId());
        if (marked != 1) {
            throw new SignalKeyException(ResultCode.BAD_REQUEST, "consume one-time pre key failed");
        }

        int availableAfter = oneTimePreKeyMapper.countAvailableByUserAndDevice(userId, deviceId);
        log.info("signal.prekey-bundle allocated user={}, device={}, allocatedPreKeyId={}, signedPreKeyId={}, kyberPreKeyId={}, availableAfter={}",
                userId, deviceId, oneTimePreKey.getPreKeyId(), signedPreKey.getSignedPreKeyId(), kyberPreKey.getKyberPreKeyId(), availableAfter);

        PreKeyBundleResponse response = new PreKeyBundleResponse();
        response.setUserId(userId);
        response.setDeviceId(deviceId);
        response.setRegistrationId(device.getRegistrationId());
        response.setIdentityKeyPublic(identityKey.getIdentityKeyPublic());
        response.setSignedPreKeyId(signedPreKey.getSignedPreKeyId());
        response.setSignedPreKeyPublic(signedPreKey.getPublicKey());
        response.setSignedPreKeySignature(signedPreKey.getSignature());
        response.setKyberPreKeyId(kyberPreKey.getKyberPreKeyId());
        response.setKyberPreKeyPublic(kyberPreKey.getPublicKey());
        response.setKyberPreKeySignature(kyberPreKey.getSignature());
        response.setOneTimePreKeyId(oneTimePreKey.getPreKeyId());
        response.setOneTimePreKeyPublic(oneTimePreKey.getPublicKey());
        return response;
    }

    public static class SignalKeyException extends RuntimeException {

        private final int code;

        public SignalKeyException(int code, String message) {
            super(message);
            this.code = code;
        }

        public int getCode() {
            return code;
        }
    }
}
