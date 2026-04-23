package com.example.signal_backend.mapper;

import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

class OneTimePreKeyMapperSqlTest {

    @Test
    void batchUpsertMustNotResetUsedFlagOnDuplicate() throws IOException {
        try (InputStream inputStream = getClass().getClassLoader().getResourceAsStream("mapper/OneTimePreKeyMapper.xml")) {
            Assertions.assertNotNull(inputStream, "mapper/OneTimePreKeyMapper.xml not found");
            String sql = new String(inputStream.readAllBytes(), StandardCharsets.UTF_8).toLowerCase();
            Assertions.assertTrue(sql.contains("on duplicate key update"));
            Assertions.assertFalse(sql.contains("on duplicate key update\n        public_key = values(public_key),\n        is_used = 0"),
                    "batchUpsert must not reset consumed one-time prekeys to unused");
            Assertions.assertFalse(sql.contains("on duplicate key update\r\n        public_key = values(public_key),\r\n        is_used = 0"),
                    "batchUpsert must not reset consumed one-time prekeys to unused");
        }
    }
}
