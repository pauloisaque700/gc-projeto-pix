package com.byebank.pix.domain.usuario;

import java.util.Optional;
import java.util.UUID;

public interface RepositorioUsuario {
    default Usuario inserir(Usuario usuario) {
        return salvar(usuario);
    }

    Usuario salvar(Usuario usuario);

    Optional<Usuario> buscarPorId(UUID id);

    default Optional<StatusUsuario> buscarStatusParaPix(UUID id) {
        return buscarPorId(id).map(Usuario::getStatus);
    }

    boolean existePorDocumento(Documento documento);

    void desativar(Usuario usuario);
}
