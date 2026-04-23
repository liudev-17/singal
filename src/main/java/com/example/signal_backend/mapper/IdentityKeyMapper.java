package com.example.signal_backend.mapper;

import com.example.signal_backend.entity.IdentityKey;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface IdentityKeyMapper {

    int upsertIdentityKey(IdentityKey identityKey);

    IdentityKey findByUserIdAndDeviceId(@Param("userId") Long userId,
                                        @Param("deviceId") Integer deviceId);
}
