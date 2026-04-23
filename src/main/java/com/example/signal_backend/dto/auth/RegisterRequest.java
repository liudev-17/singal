package com.example.signal_backend.dto.auth;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.Size;

@Data
public class RegisterRequest {

    @NotBlank(message = "username is required")
    @Size(min = 3, max = 64, message = "username length must be 3-64")
    private String username;

    @NotBlank(message = "password is required")
    @Size(min = 6, max = 64, message = "password length must be 6-64")
    private String password;

    @Size(max = 64, message = "nickname length must be <= 64")
    private String nickname;

    @Size(max = 255, message = "avatarUrl length must be <= 255")
    private String avatarUrl;
}
