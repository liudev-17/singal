package com.example.signal_backend.controller;

import com.example.signal_backend.common.ApiResponse;
import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.contact.AddContactRequest;
import com.example.signal_backend.dto.contact.ContactResponse;
import com.example.signal_backend.service.ContactService;
import com.example.signal_backend.service.impl.ContactServiceImpl;
import com.example.signal_backend.util.AuthContextUtil;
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
@RequestMapping("/api/contacts")
public class ContactController {

    private final ContactService contactService;

    public ContactController(ContactService contactService) {
        this.contactService = contactService;
    }

    @PostMapping
    public ApiResponse<ContactResponse> addContact(@Valid @RequestBody AddContactRequest request,
                                                   BindingResult bindingResult,
                                                   Authentication authentication) {
        if (bindingResult.hasErrors()) {
            ObjectError error = bindingResult.getAllErrors().get(0);
            return ApiResponse.fail(ResultCode.BAD_REQUEST, error.getDefaultMessage());
        }
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        if (authUserId == null || !authUserId.equals(request.getUserId())) {
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized contact write");
        }

        try {
            ContactResponse response = contactService.addContact(request);
            return ApiResponse.success("contact added", response);
        } catch (ContactServiceImpl.ContactException e) {
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }

    @GetMapping
    public ApiResponse<List<ContactResponse>> listContacts(@RequestParam("userId") Long userId,
                                                           Authentication authentication) {
        Long authUserId = AuthContextUtil.extractUserId(authentication);
        if (authUserId == null || !authUserId.equals(userId)) {
            return ApiResponse.fail(ResultCode.UNAUTHORIZED, "unauthorized contact query");
        }
        try {
            List<ContactResponse> response = contactService.listContacts(userId);
            return ApiResponse.success("contacts fetched", response);
        } catch (ContactServiceImpl.ContactException e) {
            return ApiResponse.fail(e.getCode(), e.getMessage());
        }
    }
}
