package com.example.signal_backend.service.impl;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.message.MessageResponse;
import com.example.signal_backend.dto.message.SendMessageRequest;
import com.example.signal_backend.entity.Message;
import com.example.signal_backend.enums.MessageStatus;
import com.example.signal_backend.mapper.MessageMapper;
import com.example.signal_backend.service.MessageService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.CollectionUtils;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class MessageServiceImpl implements MessageService {

    private final MessageMapper messageMapper;

    public MessageServiceImpl(MessageMapper messageMapper) {
        this.messageMapper = messageMapper;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public MessageResponse sendMessage(SendMessageRequest request) {
        Message message = new Message();
        message.setClientMessageId(request.getClientMessageId());
        message.setSenderUserId(request.getSenderUserId());
        message.setReceiverUserId(request.getReceiverUserId());
        message.setSenderDeviceId(request.getSenderDeviceId());
        message.setReceiverDeviceId(request.getReceiverDeviceId());
        message.setMessageType(request.getMessageType());
        message.setCipherText(request.getCipherText());
        message.setMessageVersion(request.getMessageVersion() == null ? 1 : request.getMessageVersion());
        message.setStatus(MessageStatus.SENT.name());

        int affected = messageMapper.insertMessage(message);
        if (affected != 1 || message.getId() == null) {
            throw new MessageException(ResultCode.BAD_REQUEST, "send message failed");
        }

        return toResponse(message);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public List<MessageResponse> pullOfflineMessages(Long receiverUserId) {
        if (receiverUserId == null) {
            throw new MessageException(ResultCode.BAD_REQUEST, "receiverUserId is required");
        }

        List<Message> messages = messageMapper.findOfflineSentMessages(receiverUserId, MessageStatus.SENT.name());
        if (CollectionUtils.isEmpty(messages)) {
            return Collections.emptyList();
        }

        List<Long> ids = messages.stream().map(Message::getId).collect(Collectors.toList());
        messageMapper.updateStatusByIds(ids, MessageStatus.SENT.name(), MessageStatus.PULLED.name());

        LocalDateTime pulledAt = LocalDateTime.now();
        for (Message message : messages) {
            message.setStatus(MessageStatus.PULLED.name());
            message.setPulledAt(pulledAt);
        }

        return messages.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Override
    public List<MessageResponse> listHistoryMessages(Long userId, Long peerUserId) {
        if (userId == null || peerUserId == null) {
            throw new MessageException(ResultCode.BAD_REQUEST, "userId and peerUserId are required");
        }
        if (userId.equals(peerUserId)) {
            throw new MessageException(ResultCode.BAD_REQUEST, "userId and peerUserId must be different");
        }

        List<Message> messages = messageMapper.findHistoryMessages(userId, peerUserId);
        if (CollectionUtils.isEmpty(messages)) {
            return Collections.emptyList();
        }
        return messages.stream().map(this::toResponse).collect(Collectors.toList());
    }

    private MessageResponse toResponse(Message message) {
        MessageResponse response = new MessageResponse();
        response.setId(message.getId());
        response.setClientMessageId(message.getClientMessageId());
        response.setSenderUserId(message.getSenderUserId());
        response.setReceiverUserId(message.getReceiverUserId());
        response.setSenderDeviceId(message.getSenderDeviceId());
        response.setReceiverDeviceId(message.getReceiverDeviceId());
        response.setMessageType(message.getMessageType());
        response.setCipherText(message.getCipherText());
        response.setMessageVersion(message.getMessageVersion());
        response.setStatus(message.getStatus());
        response.setServerReceivedAt(message.getServerReceivedAt());
        response.setDeliveredAt(message.getDeliveredAt());
        response.setPulledAt(message.getPulledAt());
        response.setCreatedAt(message.getCreatedAt());
        return response;
    }

    public static class MessageException extends RuntimeException {

        private final int code;

        public MessageException(int code, String message) {
            super(message);
            this.code = code;
        }

        public int getCode() {
            return code;
        }
    }
}
