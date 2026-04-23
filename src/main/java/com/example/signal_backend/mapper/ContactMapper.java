package com.example.signal_backend.mapper;

import com.example.signal_backend.dto.contact.ContactResponse;
import com.example.signal_backend.entity.Contact;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ContactMapper {

    int insertContact(Contact contact);

    Contact findByUserAndContact(@Param("userId") Long userId, @Param("contactUserId") Long contactUserId);

    List<ContactResponse> findByUserId(@Param("userId") Long userId);
}
