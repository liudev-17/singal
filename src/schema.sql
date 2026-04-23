CREATE DATABASE IF NOT EXISTS signal_backend
DEFAULT CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE signal_backend;

CREATE TABLE IF NOT EXISTS users (
                                     id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                     username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(64) NOT NULL,
    avatar_url VARCHAR(255) DEFAULT NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS devices (
                                       id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                       user_id BIGINT NOT NULL,
                                       device_id INT NOT NULL,
                                       device_name VARCHAR(128) DEFAULT NULL,
    registration_id INT NOT NULL,
    is_primary TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_device (user_id, device_id)
    );

CREATE TABLE IF NOT EXISTS identity_keys (
                                             id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                             user_id BIGINT NOT NULL,
                                             device_id INT NOT NULL,
                                             identity_key_public TEXT NOT NULL,
                                             created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                             UNIQUE KEY uk_identity_key (user_id, device_id)
    );

CREATE TABLE IF NOT EXISTS signed_pre_keys (
                                               id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                               user_id BIGINT NOT NULL,
                                               device_id INT NOT NULL,
                                               signed_pre_key_id INT NOT NULL,
                                               public_key TEXT NOT NULL,
                                               signature TEXT NOT NULL,
                                               created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                               UNIQUE KEY uk_signed_pre_key (user_id, device_id, signed_pre_key_id)
    );

CREATE TABLE IF NOT EXISTS one_time_pre_keys (
                                                 id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                 user_id BIGINT NOT NULL,
                                                 device_id INT NOT NULL,
                                                 pre_key_id INT NOT NULL,
                                                 public_key TEXT NOT NULL,
                                                 is_used TINYINT NOT NULL DEFAULT 0,
                                                 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                                 UNIQUE KEY uk_one_time_pre_key (user_id, device_id, pre_key_id),
    INDEX idx_user_device_used (user_id, device_id, is_used)
    );

CREATE TABLE IF NOT EXISTS messages (
                                        id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                        client_message_id VARCHAR(64) NOT NULL UNIQUE,
    sender_user_id BIGINT NOT NULL,
    receiver_user_id BIGINT NOT NULL,
    sender_device_id INT NOT NULL,
    receiver_device_id INT NOT NULL,
    message_type VARCHAR(32) NOT NULL,
    cipher_text LONGTEXT NOT NULL,
    message_version INT NOT NULL DEFAULT 1,
    status VARCHAR(32) NOT NULL,
    server_received_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    delivered_at DATETIME DEFAULT NULL,
    pulled_at DATETIME DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_receiver_status (receiver_user_id, status),
    INDEX idx_sender_receiver_created (sender_user_id, receiver_user_id, created_at)
    );

CREATE TABLE IF NOT EXISTS kyber_pre_keys (
                                              id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                              user_id BIGINT NOT NULL,
                                              device_id INT NOT NULL,
                                              kyber_pre_key_id INT NOT NULL,
                                              public_key TEXT NOT NULL,
                                              signature TEXT NOT NULL,
                                              created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                                              UNIQUE KEY uk_kyber_pre_key (user_id, device_id, kyber_pre_key_id),
    INDEX idx_kyber_user_device (user_id, device_id)
    );

CREATE TABLE IF NOT EXISTS contacts (
                                        id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                        user_id BIGINT NOT NULL,
                                        contact_user_id BIGINT NOT NULL,
                                        remark VARCHAR(64) DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_contact (user_id, contact_user_id)
    );