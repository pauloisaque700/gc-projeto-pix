package com.byebank.pix.api.pix;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record EstornarTransferenciaPixRequest(@NotNull(message = "A conta de origem é obrigatória.") UUID contaOrigemId) {
}
