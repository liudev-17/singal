package com.example.signal_backend.service.impl;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.contact.AddContactRequest;
import com.example.signal_backend.dto.contact.ContactResponse;
import com.example.signal_backend.entity.Contact;
import com.example.signal_backend.entity.User;
import com.example.signal_backend.mapper.ContactMapper;
import com.example.signal_backend.mapper.UserMapper;
import com.example.signal_backend.service.ContactService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
public class ContactServiceImpl implements ContactService {

    private final ContactMapper contactMapper;
    private final UserMapper userMapper;

    public ContactServiceImpl(ContactMapper contactMapper, UserMapper userMapper) {
        this.contactMapper = contactMapper;
        this.userMapper = userMapper;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ContactResponse addContact(AddContactRequest request) {
        User owner = userMapper.findById(request.getUserId());
        if (owner == null) {
            throw new ContactException(ResultCode.USER_NOT_FOUND, "current user not found");
        }

        User contactUser = userMapper.findByUsername(request.getContactUsername());
        if (contactUser == null) {
            throw new ContactException(ResultCode.USER_NOT_FOUND, "contact user not found");
        }

        if (owner.getId().equals(contactUser.getId())) {
            throw new ContactException(ResultCode.BAD_REQUEST, "cannot add yourself as contact");
        }

        Contact existing = contactMapper.findByUserAndContact(owner.getId(), contactUser.getId());
        if (existing != null) {
            throw new ContactException(ResultCode.BAD_REQUEST, "contact already exists");
        }

        Contact contact = new Contact();
        contact.setUserId(owner.getId());
        contact.setContactUserId(contactUser.getId());
        contact.setRemark(StringUtils.hasText(request.getRemark()) ? request.getRemark().trim() : null);

        int affected = contactMapper.insertContact(contact);
        if (affected != 1 || contact.getId() == null) {
            throw new ContactException(ResultCode.BAD_REQUEST, "add contact failed");
        }
        Contact persisted = contactMapper.findByUserAndContact(owner.getId(), contactUser.getId());

        ContactResponse response = new ContactResponse();
        response.setId(contact.getId());
        response.setUserId(owner.getId());
        response.setContactUserId(contactUser.getId());
        response.setContactUsername(contactUser.getUsername());
        response.setContactNickname(contactUser.getNickname());
        response.setContactAvatarUrl(contactUser.getAvatarUrl());
        response.setRemark(contact.getRemark());
        response.setCreatedAt(persisted == null ? null : persisted.getCreatedAt());
        return response;
    }

    @Override
    public List<ContactResponse> listContacts(Long userId) {
        if (userId == null) {
            throw new ContactException(ResultCode.BAD_REQUEST, "userId is required");
        }
        return contactMapper.findByUserId(userId);
    }

    public static class ContactException extends RuntimeException {

        private final int code;

        public ContactException(int code, String message) {
            super(message);
            this.code = code;
        }

        public int getCode() {
            return code;
        }
    }
}
