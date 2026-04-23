package com.example.signal_backend.controller;

import com.example.signal_backend.common.ResultCode;
import com.example.signal_backend.dto.contact.AddContactRequest;
import com.example.signal_backend.dto.message.SendMessageRequest;
import com.example.signal_backend.service.ContactService;
import com.example.signal_backend.service.ConversationService;
import com.example.signal_backend.service.MessageService;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.validation.BeanPropertyBindingResult;

class AccessControlControllerTest {

    @Test
    void messageControllerRejectsSenderMismatch() {
        MessageService messageService = Mockito.mock(MessageService.class);
        MessageController controller = new MessageController(messageService);

        SendMessageRequest request = new SendMessageRequest();
        request.setClientMessageId("msg-1");
        request.setSenderUserId(2L);
        request.setReceiverUserId(3L);
        request.setSenderDeviceId(1);
        request.setReceiverDeviceId(1);
        request.setMessageType("PREKEY");
        request.setCipherText("cipher");

        Authentication auth = new UsernamePasswordAuthenticationToken(1L, null);
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(request, "request");

        Integer code = controller.sendMessage(request, bindingResult, auth).getCode();
        Assertions.assertEquals(ResultCode.UNAUTHORIZED, code);
        Mockito.verifyNoInteractions(messageService);
    }

    @Test
    void contactControllerRejectsUserMismatch() {
        ContactService contactService = Mockito.mock(ContactService.class);
        ContactController controller = new ContactController(contactService);

        AddContactRequest request = new AddContactRequest();
        request.setUserId(9L);
        request.setContactUsername("peer");

        Authentication auth = new UsernamePasswordAuthenticationToken(10L, null);
        BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(request, "request");

        Integer code = controller.addContact(request, bindingResult, auth).getCode();
        Assertions.assertEquals(ResultCode.UNAUTHORIZED, code);
        Mockito.verifyNoInteractions(contactService);
    }

    @Test
    void conversationControllerRejectsUserMismatch() {
        ConversationService conversationService = Mockito.mock(ConversationService.class);
        ConversationController controller = new ConversationController(conversationService);

        Authentication auth = new UsernamePasswordAuthenticationToken(11L, null);
        Integer code = controller.listConversations(12L, auth).getCode();

        Assertions.assertEquals(ResultCode.UNAUTHORIZED, code);
        Mockito.verifyNoInteractions(conversationService);
    }
}
