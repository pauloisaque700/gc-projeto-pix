package com.byebank.pix.infrastructure.pix;

import com.byebank.pix.domain.conta.Dinheiro;
import com.byebank.pix.domain.pix.RepositorioTransferenciaPix;
import com.byebank.pix.domain.pix.TransferenciaPix;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository; 
import org.springframework.context.annotation.Profile;

@Repository
@Profile("!mysql")
public class RepositorioTransferenciaPixEmMemoria implements RepositorioTransferenciaPix {
    private final Map<UUID, TransferenciaPix> transferenciasPorId = new ConcurrentHashMap<>();
    private final Set<UUID> estornos = ConcurrentHashMap.newKeySet();

    @Override
    public TransferenciaPix salvar(TransferenciaPix transferencia) {
        transferenciasPorId.put(transferencia.getId(), transferencia);
        return transferencia;
    }

    @Override
    public Optional<TransferenciaPix> buscarPorId(UUID id) {
        return Optional.ofNullable(transferenciasPorId.get(id));
    }

    @Override
    public List<TransferenciaPix> listarPorConta(UUID contaId) {
        return transferenciasPorId.values().stream()
                .filter(transferencia -> contaId.equals(transferencia.getContaOrigemId())
                        || contaId.equals(transferencia.getContaDestinoId()))
                .sorted(Comparator.comparing(RepositorioTransferenciaPixEmMemoria::dataReferencia).reversed())
                .toList();
    }

    @Override
    public void registrarEstorno(UUID transferenciaId, Dinheiro valor, Instant processadoEm) {
        estornos.add(transferenciaId);
    }

    public boolean possuiEstorno(UUID transferenciaId) {
        return estornos.contains(transferenciaId);
    }

    @Override
    public void remover(TransferenciaPix transferencia) {
        transferenciasPorId.remove(transferencia.getId());
    }

    private static Instant dataReferencia(TransferenciaPix transferencia) {
        Instant realizadaEm = transferencia.getRealizadaEm();
        if (realizadaEm != null) return realizadaEm;
        Instant canceladaEm = transferencia.getCanceladaEm();
        return canceladaEm != null ? canceladaEm : transferencia.getCriadaEm();
    }
}
