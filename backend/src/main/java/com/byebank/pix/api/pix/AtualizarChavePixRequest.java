package com.byebank.pix.api.pix;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record AtualizarChavePixRequest(
        @NotBlank(message = "O tipo da chave é obrigatório.")
        @Pattern(regexp = "CPF|CNPJ|EMAIL|TELEFONE|ALEATORIA", message = "O tipo da chave PIX é inválido.")
        String tipo,

        @NotBlank(message = "O valor da chave é obrigatório.")
        String valor
) {
}
