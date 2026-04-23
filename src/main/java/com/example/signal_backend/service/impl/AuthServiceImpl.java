package com.example.signal_backend.service.impl;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.auth.LoginRequest;
import com.example.signal_backend.dto.auth.LoginResponse;
import com.example.signal_backend.dto.auth.RegisterRequest;
import com.example.signal_backend.entity.User;
import com.example.signal_backend.mapper.UserMapper;
import com.example.signal_backend.service.AuthService;
import com.example.signal_backend.util.JwtUtil;
import com.example.signal_backend.util.PasswordUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AuthServiceImpl implements AuthService {

    private final UserMapper userMapper;
    private final JwtUtil jwtUtil;

    public AuthServiceImpl(UserMapper userMapper, JwtUtil jwtUtil) {
        this.userMapper = userMapper;
        this.jwtUtil = jwtUtil;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public Long register(RegisterRequest request) {
        User existing = userMapper.findByUsername(request.getUsername());
        if (existing != null) {
            throw new AuthException(ResultCode.USER_ALREADY_EXISTS, "username already exists");
        }

        User user = new User();
        user.setUsername(request.getUsername());
        user.setPasswordHash(PasswordUtil.hash(request.getPassword()));
        user.setNickname(StringUtils.hasText(request.getNickname()) ? request.getNickname() : request.getUsername());
        user.setAvatarUrl(request.getAvatarUrl());
        user.setStatus(1);

        int affected = userMapper.insertUser(user);
        if (affected != 1 || user.getId() == null) {
            throw new AuthException(ResultCode.BAD_REQUEST, "register failed");
        }

        return user.getId();
    }

    @Override
    public LoginResponse login(LoginRequest request) {
        User user = userMapper.findByUsername(request.getUsername());
        if (user == null) {
            throw new AuthException(ResultCode.USER_NOT_FOUND, "user not found");
        }

        if (!PasswordUtil.matches(request.getPassword(), user.getPasswordHash())) {
            throw new AuthException(ResultCode.PASSWORD_ERROR, "password incorrect");
        }

        String token = jwtUtil.generateToken(user.getId(), user.getUsername());
        return new LoginResponse(
                user.getId(),
                user.getUsername(),
                user.getNickname(),
                user.getAvatarUrl(),
                token
        );
    }

    public static class AuthException extends RuntimeException {

        private final int code;

        public AuthException(int code, String message) {
            super(message);
            this.code = code;
        }

        public int getCode() {
            return code;
        }
    }
}
