package com.example.signal_backend.mapper;

import com.example.signal_backend.entity.Device;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface DeviceMapper {

    int upsertDevice(Device device);

    Device findByUserIdAndDeviceId(@Param("userId") Long userId,
                                   @Param("deviceId") Integer deviceId);
}
