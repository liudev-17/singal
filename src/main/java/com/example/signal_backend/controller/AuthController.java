package com.example.signal_backend.controller;

import com.example.signal_backend.common.ApiResponse;
import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.auth.LoginRequest;
import com.example.signal_backend.dto.auth.LoginResponse;
import com.example.signal_backend.dto.auth.RegisterRequest;
import com.example.signal_backend.service.AuthService;
import com.example.signal_backend.service.impl.AuthServiceImpl;
import org.springframework.validation.BindingResult;
import org.springframework.validation.ObjectError;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.Collections;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ApiResponse<Map<String, Long>> register(@Valid @RequestBody RegisterRequest request, BindingResult bindingResult) {
        if (bindingResult.hasErrors()) {
            ObjectError error = bindingResult.getAllErrors().get(0);
            return ApiResponse.fail(ResultCode.BAD_REQUEST, error.getDefaultMessage());
        }

        try {
            Long userId = authService.register(request);
            return ApiResponse.success("register success", Collections.singletonMap("userId", userId));
        } catch (AuthServiceImpl.AuthException e) {
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request, BindingResult bindingResult) {
        if (bindingResult.hasErrors()) {
            ObjectError error = bindingResult.getAllErrors().get(0);
            return ApiResponse.fail(ResultCode.BAD_REQUEST, error.getDefaultMessage());
        }

        try {
            LoginResponse response = authService.login(request);
            return ApiResponse.success("login success", response);
        } catch (AuthServiceImpl.AuthException e) {
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }
}
