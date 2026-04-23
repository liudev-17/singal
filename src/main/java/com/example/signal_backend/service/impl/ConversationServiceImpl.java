package com.example.signal_backend.service.impl;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.conversation.ConversationResponse;
import com.example.signal_backend.mapper.MessageMapper;
import com.example.signal_backend.service.ConversationService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ConversationServiceImpl implements ConversationService {

    private final MessageMapper messageMapper;

    public ConversationServiceImpl(MessageMapper messageMapper) {
        this.messageMapper = messageMapper;
    }

    @Override
    public List<ConversationResponse> listConversations(Long userId) {
        if (userId == null) {
            throw new ConversationException(ResultCode.BAD_REQUEST, "userId is required");
        }
        return messageMapper.findConversationSummaries(userId);
    }

    public static class ConversationException extends RuntimeException {

        private final int code;

        public ConversationException(int code, String message) {
            super(message);
            this.code = code;
        }

        public int getCode() {
            return code;
        }
    }
}
