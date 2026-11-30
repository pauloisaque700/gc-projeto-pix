package com.byebank.pix.infrastructure.pix;

import com.byebank.pix.application.comum.RecursoNaoEncontradoException;
import com.byebank.pix.application.comum.RegraDeNegocioException;
import com.byebank.pix.domain.conta.Dinheiro;
import com.byebank.pix.domain.pix.RepositorioTransferenciaPix;
import com.byebank.pix.domain.pix.TransferenciaPix;
import com.byebank.pix.domain.pix.StatusTransferenciaPix;
import com.byebank.pix.infrastructure.mysql.ErrosMysql;
import java.math.BigDecimal;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@Profile("mysql")
public class RepositorioTransferenciaPixMysql implements RepositorioTransferenciaPix {
    private static final RowMapper<TransferenciaPix> TRANSFERENCIA = (linha, numero) -> {
        String origem = linha.getString("conta_origem_id");
        String agendamento = linha.getString("data_agendamento");
        String realizada = linha.getString("realizada_em");
        String cancelada = linha.getString("cancelada_em");
        return TransferenciaPix.reconstituir(UUID.fromString(linha.getString("id")),
                origem == null ? null : UUID.fromString(origem), UUID.fromString(linha.getString("conta_destino_id")),
                linha.getString("chave_destino_utilizada"), Dinheiro.de(linha.getBigDecimal("valor")),
                linha.getString("origem_externa"),
                linha.getObject("criada_em", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                agendamento == null ? null : linha.getObject("data_agendamento", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                realizada == null ? null : linha.getObject("realizada_em", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                cancelada == null ? null : linha.getObject("cancelada_em", LocalDateTime.class).toInstant(ZoneOffset.UTC),
                StatusTransferenciaPix.valueOf(linha.getString("status")), linha.getBoolean("suspeita_original"));
    };

    private final JdbcClient jdbc;

    public RepositorioTransferenciaPixMysql(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public TransferenciaPix salvar(TransferenciaPix transferencia) {
        UUID origem = transferencia.getContaOrigemId();
        int atualizadas = jdbc.sql("""
                UPDATE transferencia_pix SET status = :status, data_agendamento = :agendamento,
                       realizada_em = :realizada, cancelada_em = :cancelada, suspeita_original = :suspeita
                WHERE id = :id
                """).param("id", transferencia.getId().toString())
                .param("status", transferencia.getStatus().name())
                .param("suspeita", transferencia.foiSuspeita())
                .param("agendamento", dataHora(transferencia.getDataAgendamento()), Types.TIMESTAMP)
                .param("realizada", dataHora(transferencia.getRealizadaEm()), Types.TIMESTAMP)
                .param("cancelada", dataHora(transferencia.getCanceladaEm()), Types.TIMESTAMP)
                .update();
        if (atualizadas > 0) return transferencia;
        try {
            jdbc.sql("""
                    INSERT INTO transferencia_pix (id, conta_origem_id, conta_destino_id, chave_destino_utilizada,
                                                   valor, status, origem_externa, criada_em, data_agendamento,
                                                   realizada_em, cancelada_em, suspeita_original)
                    VALUES (:id, :origem, :destino, :chave, :valor, :status, :origemExterna, :criadaEm,
                            :agendamento, :realizadaEm, :canceladaEm, :suspeita)
                    """).param("id", transferencia.getId().toString())
                    .param("origem", origem == null ? null : origem.toString(), Types.CHAR)
                    .param("destino", transferencia.getContaDestinoId().toString())
                    .param("chave", transferencia.getChaveDestinoUtilizada()).param("valor", transferencia.getValor().valor())
                    .param("origemExterna", transferencia.getOrigemExterna(), Types.LONGVARCHAR)
                    .param("status", transferencia.getStatus().name())
                    .param("suspeita", transferencia.foiSuspeita())
                    .param("criadaEm", dataHora(transferencia.getCriadaEm()))
                    .param("agendamento", dataHora(transferencia.getDataAgendamento()), Types.TIMESTAMP)
                    .param("realizadaEm", dataHora(transferencia.getRealizadaEm()), Types.TIMESTAMP)
                    .param("canceladaEm", dataHora(transferencia.getCanceladaEm()), Types.TIMESTAMP).update();
            return transferencia;
        } catch (DataAccessException erro) {
            if (ErrosMysql.referenciaInexistente(erro)) {
                throw new RecursoNaoEncontradoException("Conta bancária não encontrada.");
            }
            throw erro;
        }
    }

    @Override
    public Optional<TransferenciaPix> buscarPorId(UUID id) {
        return jdbc.sql("""
                SELECT id, conta_origem_id, conta_destino_id, chave_destino_utilizada, valor, origem_externa,
                       status, criada_em, data_agendamento, realizada_em, cancelada_em, suspeita_original
                FROM transferencia_pix WHERE id = :id
                """).param("id", id.toString()).query(TRANSFERENCIA).optional();
    }

    @Override
    public Optional<TransferenciaPix> buscarPorIdParaAtualizar(UUID id) {
        return jdbc.sql("""
                SELECT id, conta_origem_id, conta_destino_id, chave_destino_utilizada, valor, origem_externa,
                       status, criada_em, data_agendamento, realizada_em, cancelada_em, suspeita_original
                FROM transferencia_pix WHERE id = :id FOR UPDATE
                """).param("id", id.toString()).query(TRANSFERENCIA).optional();
    }

    @Override
    public List<TransferenciaPix> listarPorConta(UUID contaId) {
        return jdbc.sql("""
                SELECT id, conta_origem_id, conta_destino_id, chave_destino_utilizada, valor, origem_externa,
                       status, criada_em, data_agendamento, realizada_em, cancelada_em, suspeita_original
                FROM transferencia_pix WHERE conta_origem_id = :id OR conta_destino_id = :id
                ORDER BY COALESCE(realizada_em, cancelada_em, criada_em) DESC, id
                """).param("id", contaId.toString()).query(TRANSFERENCIA).list();
    }

    @Override
    public Dinheiro totalDebitado(UUID contaId, Instant inicio, Instant fim) {
        BigDecimal total = jdbc.sql("""
                SELECT COALESCE(SUM(valor), 0) FROM transferencia_pix
                WHERE conta_origem_id = :id AND status IN ('CONCLUIDA', 'SUSPEITA') AND realizada_em >= :inicio AND realizada_em < :fim
                """).param("id", contaId.toString())
                .param("inicio", LocalDateTime.ofInstant(inicio, ZoneOffset.UTC))
                .param("fim", LocalDateTime.ofInstant(fim, ZoneOffset.UTC)).query(BigDecimal.class).single();
        return Dinheiro.de(total);
    }

    @Override
    public long contarSuspeitasEnviadas(UUID contaOrigemId) {
        return jdbc.sql("SELECT COUNT(*) FROM transferencia_pix WHERE conta_origem_id = :id AND suspeita_original")
                .param("id", contaOrigemId.toString()).query(Long.class).single();
    }

    @Override
    public void registrarEstorno(UUID transferenciaId, Dinheiro valor, Instant processadoEm) {
        LocalDateTime instante = LocalDateTime.ofInstant(processadoEm, ZoneOffset.UTC);
        jdbc.sql("""
                INSERT INTO estorno_pix (id, transferencia_id, valor, status, solicitado_em, processado_em)
                VALUES (:id, :transferencia, :valor, 'CONCLUIDO', :solicitado, :processado)
                """).param("id", UUID.randomUUID().toString())
                .param("transferencia", transferenciaId.toString())
                .param("valor", valor.valor())
                .param("solicitado", instante)
                .param("processado", instante).update();
    }

    @Override
    public void remover(TransferenciaPix transferencia) {
        // O extrato preserva a movimentação e o total diário após uma tentativa de exclusão da conta.
        throw new RegraDeNegocioException("A conta possui registros vinculados e não pode ser removida.");
    }

    private static LocalDateTime dataHora(Instant instante) {
        return instante == null ? null : LocalDateTime.ofInstant(instante, ZoneOffset.UTC);
    }
}
