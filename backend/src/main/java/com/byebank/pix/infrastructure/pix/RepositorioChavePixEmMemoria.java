package com.byebank.pix.infrastructure.pix;

import com.byebank.pix.application.comum.RecursoNaoEncontradoException;
import com.byebank.pix.application.comum.RegraDeNegocioException;
import com.byebank.pix.domain.pix.ChavePix;
import com.byebank.pix.domain.pix.RepositorioChavePix;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Repository
@Profile("!mysql")
public class RepositorioChavePixEmMemoria implements RepositorioChavePix {
    private final Map<UUID, ChavePix> chavesPorId = new ConcurrentHashMap<>();
    private final Map<String, UUID> idsPorValor = new ConcurrentHashMap<>();

    @Override
    public synchronized ChavePix salvar(ChavePix chave) {
        UUID idExistente = idsPorValor.get(chave.getValor());
        if (idExistente != null && !idExistente.equals(chave.getId())) {
            throw new RegraDeNegocioException("Esta chave PIX já está associada a outra conta.");
        }
        ChavePix anterior = chavesPorId.put(chave.getId(), chave);
        if (anterior != null) {
            idsPorValor.remove(anterior.getValor(), chave.getId());
        }
        idsPorValor.put(chave.getValor(), chave.getId());
        return chave;
    }

    @Override
    public synchronized ChavePix atualizar(ChavePix chave) {
        if (!chavesPorId.containsKey(chave.getId())) {
            throw new RecursoNaoEncontradoException("Chave PIX não encontrada.");
        }
        return salvar(chave);
    }

    @Override
    public Optional<ChavePix> buscarPorId(UUID id) {
        return Optional.ofNullable(chavesPorId.get(id));
    }

    @Override
    public synchronized Optional<ChavePix> buscarPorValor(String valor) {
        UUID id = idsPorValor.get(valor);
        return id == null ? Optional.empty() : Optional.ofNullable(chavesPorId.get(id));
    }

    @Override
    public synchronized boolean existePorValor(String valor) {
        return idsPorValor.containsKey(valor);
    }

    @Override
    public List<ChavePix> listarPorContaId(UUID contaId) {
        return chavesPorId.values().stream()
                .filter(chave -> chave.estaAssociada() && chave.getContaId().equals(contaId))
                .toList();
    }

    @Override
    public synchronized void remover(ChavePix chave) {
        ChavePix removida = chavesPorId.remove(chave.getId());
        if (removida != null) {
            idsPorValor.remove(removida.getValor(), chave.getId());
        }
    }
}
