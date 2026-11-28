package com.byebank.pix.api.pix;

import com.byebank.pix.domain.pix.TransferenciaPix;
import com.byebank.pix.domain.pix.StatusTransferenciaPix;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransferenciaPixResponse(
        UUID id,
        UUID contaOrigemId,
        UUID contaDestinoId,
        String chaveDestinoUtilizada,
        BigDecimal valor,
        boolean recebimentoExterno,
        String origemExterna,
        Instant criadaEm,
        Instant realizadaEm,
        Instant canceladaEm,
        StatusTransferenciaPix status
) {
    public static TransferenciaPixResponse de(TransferenciaPix transferencia) {
        return new TransferenciaPixResponse(
                transferencia.getId(),
                transferencia.getContaOrigemId(),
                transferencia.getContaDestinoId(),
                transferencia.getChaveDestinoUtilizada(),
                transferencia.getValor().valor(),
                transferencia.ehRecebimentoExterno(),
                transferencia.getOrigemExterna(),
                transferencia.getCriadaEm(),
                transferencia.getRealizadaEm(),
                transferencia.getCanceladaEm(),
                transferencia.getStatus()
        );
    }
}
