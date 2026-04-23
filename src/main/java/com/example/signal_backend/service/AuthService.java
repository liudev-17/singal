package com.example.signal_backend.service;

import com.example.signal_backend.dto.auth.LoginRequest;
import com.example.signal_backend.dto.auth.LoginResponse;
import com.example.signal_backend.dto.auth.RegisterRequest;

public interface AuthService {

    Long register(RegisterRequest request);

    LoginResponse login(LoginRequest request);
}
