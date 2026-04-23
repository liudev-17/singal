package com.example.signal_backend.mapper;

import com.example.signal_backend.entity.KyberPreKey;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface KyberPreKeyMapper {

    int upsertKyberPreKey(KyberPreKey kyberPreKey);

    KyberPreKey findLatestByUserIdAndDeviceId(@Param("userId") Long userId,
                                              @Param("deviceId") Integer deviceId);
}
