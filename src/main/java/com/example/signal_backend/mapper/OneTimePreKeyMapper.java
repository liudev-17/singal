package com.example.signal_backend.mapper;

import com.example.signal_backend.entity.OneTimePreKey;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface OneTimePreKeyMapper {

    int batchUpsert(@Param("items") List<OneTimePreKey> items);

    OneTimePreKey findFirstUnusedForUpdate(@Param("userId") Long userId,
                                           @Param("deviceId") Integer deviceId);

    int markAsUsed(@Param("id") Long id);

    int countAllByUserAndDevice(@Param("userId") Long userId,
                                @Param("deviceId") Integer deviceId);

    int countAvailableByUserAndDevice(@Param("userId") Long userId,
                                      @Param("deviceId") Integer deviceId);
}
