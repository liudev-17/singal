package com.example.signal_backend.dto.contact;

import lombok.Data;

import javax.validation.constraints.NotBlank;
import javax.validation.constraints.NotNull;
import javax.validation.constraints.Size;

@Data
public class AddContactRequest {

    @NotNull(message = "userId is required")
    private Long userId;

    @NotBlank(message = "contactUsername is required")
    @Size(max = 64, message = "contactUsername length must be <= 64")
    private String contactUsername;

    @Size(max = 64, message = "remark length must be <= 64")
    private String remark;
}
