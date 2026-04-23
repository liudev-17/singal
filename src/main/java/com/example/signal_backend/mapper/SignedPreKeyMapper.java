package com.example.signal_backend.mapper;

import com.example.signal_backend.entity.SignedPreKey;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface SignedPreKeyMapper {

    int upsertSignedPreKey(SignedPreKey signedPreKey);

    SignedPreKey findLatestByUserIdAndDeviceId(@Param("userId") Long userId,
                                               @Param("deviceId") Integer deviceId);
}
