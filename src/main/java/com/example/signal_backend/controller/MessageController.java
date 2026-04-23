package com.example.signal_backend.controller;

import com.example.signal_backend.common.ApiResponse;
import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.message.MessageResponse;
import com.example.signal_backend.dto.message.SendMessageRequest;
import com.example.signal_backend.service.MessageService;
import com.example.signal_backend.service.impl.MessageServiceImpl;
import com.example.signal_backend.util.AuthContextUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.validation.BindingResult;
import org.springframework.validation.ObjectError;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/messages")
public class MessageController {

    private static final Logger log = LoggerFactory.getLogger(MessageController.class);

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @PostMapping
    public ApiResponse<MessageResponse> sendMessage(@Valid @RequestBody SendMessageRequest request,
                                                    BindingResult bindingResult,
                                                    Authentication authentication) {
        if (bindingResult.hasErrors()) {
            ObjectError error = bindingResult.getAllErrors().get(0);
            return ApiResponse.fail(ResultCode.BAD_REQUEST, error.getDefaultMessage());
        }
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        log.info("message.send request sender={}, receiver={}, authUser={}, type={}, version={}",
                request.getSenderUserId(),
                request.getReceiverUserId(),
                authUserId,
                request.getMessageType(),
                request.getMessageVersion());
        if (authUserId == null || !authUserId.equals(request.getSenderUserId())) {
            log.warn("message.send unauthorized sender={}, authUser={}", request.getSenderUserId(), authUserId);
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized sender");
        }

        try {
            MessageResponse response = messageService.sendMessage(request);
            log.info("message.send success id={}, status={}", response.getId(), response.getStatus());
            return ApiResponse.success("message sent", response);
        } catch (MessageServiceImpl.MessageException e) {
            log.warn("message.send failed sender={}, receiver={}, message={}",
                    request.getSenderUserId(), request.getReceiverUserId(), e.getMessage());
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }

    @GetMapping("/offline")
    public ApiResponse<List<MessageResponse>> pullOfflineMessages(@RequestParam("receiverUserId") Long receiverUserId,
                                                                  Authentication authentication) {
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        log.info("message.offline request receiver={}, authUser={}", receiverUserId, authUserId);
        if (authUserId == null || !authUserId.equals(receiverUserId)) {
            log.warn("message.offline unauthorized receiver={}, authUser={}", receiverUserId, authUserId);
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized receiver");
        }
        try {
            List<MessageResponse> response = messageService.pullOfflineMessages(receiverUserId);
            log.info("message.offline success receiver={}, count={}", receiverUserId, response.size());
            return ApiResponse.success("offline messages fetched", response);
        } catch (MessageServiceImpl.MessageException e) {
            log.warn("message.offline failed receiver={}, message={}", receiverUserId, e.getMessage());
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }

    @GetMapping("/history")
    public ApiResponse<List<MessageResponse>> historyMessages(@RequestParam("userId") Long userId,
                                                              @RequestParam("peerUserId") Long peerUserId,
                                                              Authentication authentication) {
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        log.info("message.history request user={}, peer={}, authUser={}", userId, peerUserId, authUserId);
        if (authUserId == null || !authUserId.equals(userId)) {
            log.warn("message.history unauthorized user={}, authUser={}", userId, authUserId);
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized history query");
        }
        try {
            List<MessageResponse> response = messageService.listHistoryMessages(userId, peerUserId);
            log.info("message.history success user={}, peer={}, count={}", userId, peerUserId, response.size());
            return ApiResponse.success("history messages fetched", response);
        } catch (MessageServiceImpl.MessageException e) {
            log.warn("message.history failed user={}, peer={}, message={}", userId, peerUserId, e.getMessage());
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }
}
