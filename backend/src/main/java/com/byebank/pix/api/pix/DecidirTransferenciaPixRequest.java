package com.byebank.pix.api.pix;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;

public record DecidirTransferenciaPixRequest(
        @NotNull UUID contaOrigemId,
        @NotNull @Pattern(regexp = "CANCELAR|CONTINUAR") String decisao
) { }
