package com.example.signal_backend.controller;

import com.example.signal_backend.common.ApiResponse;
import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.conversation.ConversationResponse;
import com.example.signal_backend.service.ConversationService;
import com.example.signal_backend.service.impl.ConversationServiceImpl;
import com.example.signal_backend.util.AuthContextUtil;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationService conversationService;

    public ConversationController(ConversationService conversationService) {
        this.conversationService = conversationService;
    }

    @GetMapping
    public ApiResponse<List<ConversationResponse>> listConversations(@RequestParam("userId") Long userId,
                                                                     Authentication authentication) {
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        if (authUserId == null || !authUserId.equals(userId)) {
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized conversation query");
        }
        try {
            List<ConversationResponse> response = conversationService.listConversations(userId);
            return ApiResponse.success("conversations fetched", response);
        } catch (ConversationServiceImpl.ConversationException e) {
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }
}
