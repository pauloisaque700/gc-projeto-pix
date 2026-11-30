package com.byebank.pix.application.pix;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransferirPixCommand(UUID contaOrigemId, String chaveDestino, BigDecimal valor, Instant dataAgendamento) {
    public TransferirPixCommand(UUID contaOrigemId, String chaveDestino, BigDecimal valor) {
        this(contaOrigemId, chaveDestino, valor, null);
    }
}