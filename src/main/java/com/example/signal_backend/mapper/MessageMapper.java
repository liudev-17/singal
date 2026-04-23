package com.example.signal_backend.mapper;

import com.example.signal_backend.dto.conversation.ConversationResponse;
import com.example.signal_backend.entity.Message;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface MessageMapper {

    int insertMessage(Message message);

    List<Message> findOfflineSentMessages(@Param("receiverUserId") Long receiverUserId,
                                          @Param("status") String status);

    int updateStatusByIds(@Param("ids") List<Long> ids,
                          @Param("fromStatus") String fromStatus,
                          @Param("toStatus") String toStatus);

    List<ConversationResponse> findConversationSummaries(@Param("userId") Long userId);

    List<Message> findHistoryMessages(@Param("userId") Long userId,
                                      @Param("peerUserId") Long peerUserId);
}
