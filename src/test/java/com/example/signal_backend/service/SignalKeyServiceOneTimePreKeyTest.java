package com.example.signal_backend.service;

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
import com.example.signal_backend.service.impl.SignalKeyServiceImpl;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

class SignalKeyServiceOneTimePreKeyTest {

    @Test
    void consumedOneTimePreKeyCannotBeClaimedTwice() {
        DeviceMapper deviceMapper = Mockito.mock(DeviceMapper.class);
        IdentityKeyMapper identityKeyMapper = Mockito.mock(IdentityKeyMapper.class);
        SignedPreKeyMapper signedPreKeyMapper = Mockito.mock(SignedPreKeyMapper.class);
        KyberPreKeyMapper kyberPreKeyMapper = Mockito.mock(KyberPreKeyMapper.class);
        OneTimePreKeyMapper oneTimePreKeyMapper = Mockito.mock(OneTimePreKeyMapper.class);

        SignalKeyServiceImpl service = new SignalKeyServiceImpl(
                deviceMapper,
                identityKeyMapper,
                signedPreKeyMapper,
                kyberPreKeyMapper,
                oneTimePreKeyMapper
        );

        Device device = new Device();
        device.setRegistrationId(12345);
        Mockito.when(deviceMapper.findByUserIdAndDeviceId(2L, 1)).thenReturn(device);

        IdentityKey identityKey = new IdentityKey();
        identityKey.setIdentityKeyPublic("identity-public");
        Mockito.when(identityKeyMapper.findByUserIdAndDeviceId(2L, 1)).thenReturn(identityKey);

        SignedPreKey signedPreKey = new SignedPreKey();
        signedPreKey.setSignedPreKeyId(7);
        signedPreKey.setPublicKey("signed-public");
        signedPreKey.setSignature("signed-signature");
        Mockito.when(signedPreKeyMapper.findLatestByUserIdAndDeviceId(2L, 1)).thenReturn(signedPreKey);

        KyberPreKey kyberPreKey = new KyberPreKey();
        kyberPreKey.setKyberPreKeyId(9);
        kyberPreKey.setPublicKey("kyber-public");
        kyberPreKey.setSignature("kyber-signature");
        Mockito.when(kyberPreKeyMapper.findLatestByUserIdAndDeviceId(2L, 1)).thenReturn(kyberPreKey);

        OneTimePreKey first = new OneTimePreKey();
        first.setId(100L);
        first.setPreKeyId(11);
        first.setPublicKey("one-time-public");
        Mockito.when(oneTimePreKeyMapper.findFirstUnusedForUpdate(2L, 1))
                .thenReturn(first)
                .thenReturn(null);
        Mockito.when(oneTimePreKeyMapper.markAsUsed(100L)).thenReturn(1);

        PreKeyBundleResponse firstBundle = service.getPreKeyBundle(2L, 1);
        Assertions.assertEquals(11, firstBundle.getOneTimePreKeyId());

        Assertions.assertThrows(
                SignalKeyServiceImpl.SignalKeyException.class,
                () -> service.getPreKeyBundle(2L, 1)
        );

        Mockito.verify(oneTimePreKeyMapper, Mockito.times(1)).markAsUsed(100L);
    }
}
