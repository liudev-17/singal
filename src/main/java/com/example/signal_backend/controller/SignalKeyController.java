package com.example.signal_backend.controller;

import com.example.signal_backend.common.ApiResponse;
import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.signal.InitKeysRequest;
import com.example.signal_backend.dto.signal.PreKeyBundleResponse;
import com.example.signal_backend.service.SignalKeyService;
import com.example.signal_backend.service.impl.SignalKeyServiceImpl;
import com.example.signal_backend.util.AuthContextUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.validation.BindingResult;
import org.springframework.validation.ObjectError;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/signal")
public class SignalKeyController {

    private static final Logger log = LoggerFactory.getLogger(SignalKeyController.class);

    private final SignalKeyService signalKeyService;

    public SignalKeyController(SignalKeyService signalKeyService) {
        this.signalKeyService = signalKeyService;
    }

    @PostMapping("/keys/init")
    public ApiResponse<Map<String, Object>> initKeys(@Valid @RequestBody InitKeysRequest request,
                                                      BindingResult bindingResult,
                                                      Authentication authentication) {
        if (bindingResult.hasErrors()) {
            ObjectError error = bindingResult.getAllErrors().get(0);
            return ApiResponse.fail(ResultCode.BAD_REQUEST, error.getDefaultMessage());
        }
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        log.info("signal.keys.init request user={}, device={}, authUser={}",
                request.getUserId(), request.getDeviceId(), authUserId);
        if (authUserId == null || !authUserId.equals(request.getUserId())) {
            log.warn("signal.keys.init unauthorized user={}, authUser={}", request.getUserId(), authUserId);
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized signal key write");
        }

        try {
            signalKeyService.initKeys(request);
            Map<String, Object> data = new HashMap<>();
            data.put("userId", request.getUserId());
            data.put("deviceId", request.getDeviceId());
            data.put("savedOneTimePreKeys", request.getOneTimePreKeys() == null ? 0 : request.getOneTimePreKeys().size());
            log.info("signal.keys.init success user={}, device={}, savedOneTimePreKeys={}",
                    request.getUserId(), request.getDeviceId(), data.get("savedOneTimePreKeys"));
            return ApiResponse.success("signal keys initialized", data);
        } catch (SignalKeyServiceImpl.SignalKeyException e) {
            log.warn("signal.keys.init failed user={}, device={}, message={}",
                    request.getUserId(), request.getDeviceId(), e.getMessage());
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }

    @GetMapping("/prekey-bundle/{userId}")
    public ApiResponse<PreKeyBundleResponse> getPreKeyBundle(@PathVariable("userId") Long userId,
                                                              @RequestParam(value = "deviceId", defaultValue = "1") Integer deviceId,
                                                              Authentication authentication) {
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        log.info("signal.prekey-bundle request targetUser={}, device={}, authUser={}", userId, deviceId, authUserId);
        if (authUserId == null) {
            log.warn("signal.prekey-bundle unauthorized authUser is null, targetUser={}", userId);
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized signal key read");
        }
        try {
            PreKeyBundleResponse response = signalKeyService.getPreKeyBundle(userId, deviceId);
            log.info("signal.prekey-bundle success targetUser={}, device={}, oneTimePreKeyId={}",
                    userId, deviceId, response.getOneTimePreKeyId());
            return ApiResponse.success("pre-key bundle fetched", response);
        } catch (SignalKeyServiceImpl.SignalKeyException e) {
            log.warn("signal.prekey-bundle failed targetUser={}, device={}, message={}", userId, deviceId, e.getMessage());
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }
}
