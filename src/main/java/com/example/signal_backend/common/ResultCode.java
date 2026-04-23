package com.example.signal_backend.common;

public class ResultCode {

    private ResultCode() {
    }

    public static final int SUCCESS = 0;
    public static final int BAD_REQUEST = 400;
    public static final int UNAUTHORIZED = 401;
    public static final int USER_ALREADY_EXISTS = 1001;
    public static final int USER_NOT_FOUND = 1002;
    public static final int PASSWORD_ERROR = 1003;
}
