package com.byebank.pix.api.conta;

import jakarta.validation.constraints.NotBlank;

public record DesbloquearContaRequest(@NotBlank String senha) { }
