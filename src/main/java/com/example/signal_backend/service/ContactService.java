package com.example.signal_backend.service;

import com.example.signal_backend.dto.contact.AddContactRequest;
import com.example.signal_backend.dto.contact.ContactResponse;

import java.util.List;

public interface ContactService {

    ContactResponse addContact(AddContactRequest request);

    List<ContactResponse> listContacts(Long userId);
}
