package com.byebank.pix.domain.pix;

import com.byebank.pix.domain.comum.EntidadeBase;
import com.byebank.pix.domain.conta.Dinheiro;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;

public final class TransferenciaPix extends EntidadeBase {
    private final UUID contaOrigemId;
    private final UUID contaDestinoId;
    private final String chaveDestinoUtilizada;
    private final Dinheiro valor;
    private final String origemExterna;
    private final Instant criadaEm;
    private final Instant dataAgendamento;
    private Instant realizadaEm;
    private Instant canceladaEm;
    private volatile StatusTransferenciaPix status;
    private volatile boolean suspeitaOriginal;

    private TransferenciaPix(UUID id, UUID contaOrigemId, UUID contaDestinoId, String chaveDestinoUtilizada,
                              Dinheiro valor, String origemExterna, Instant criadaEm, Instant dataAgendamento,
                              Instant realizadaEm, Instant canceladaEm, StatusTransferenciaPix status,
                              boolean suspeitaOriginal) {
        super(id);
        this.contaOrigemId = contaOrigemId;
        this.contaDestinoId = Objects.requireNonNull(contaDestinoId, "A conta de destino é obrigatória.");
        this.chaveDestinoUtilizada = Objects.requireNonNull(chaveDestinoUtilizada, "A chave PIX utilizada é obrigatória.");
        this.valor = Objects.requireNonNull(valor, "O valor da transferência é obrigatório.");
        if (!valor.ehPositivo()) {
            throw new IllegalArgumentException("O valor de uma transferência PIX deve ser positivo.");
        }
        this.origemExterna = origemExterna;
        this.criadaEm = Objects.requireNonNull(criadaEm, "A data de criação é obrigatória.");
        this.dataAgendamento = dataAgendamento;
        this.realizadaEm = realizadaEm;
        this.canceladaEm = canceladaEm;
        this.status = Objects.requireNonNull(status, "O status da transferência é obrigatório.");
        this.suspeitaOriginal = suspeitaOriginal || status == StatusTransferenciaPix.SUSPEITA;
    }

    public static TransferenciaPix registrarEntreContas(UUID contaOrigemId, UUID contaDestinoId,
                                                          String chaveDestinoUtilizada, Dinheiro valor) {
        Objects.requireNonNull(contaOrigemId, "A conta de origem é obrigatória.");
        Instant agora = Instant.now().truncatedTo(ChronoUnit.MICROS);
        return new TransferenciaPix(UUID.randomUUID(), contaOrigemId, contaDestinoId, chaveDestinoUtilizada,
                valor, null, agora, null, agora, null, StatusTransferenciaPix.CONCLUIDA, false);
    }

    public static TransferenciaPix registrarPendente(UUID contaOrigemId, UUID contaDestinoId,
                                                      String chaveDestinoUtilizada, Dinheiro valor) {
        Objects.requireNonNull(contaOrigemId, "A conta de origem é obrigatória.");
        Instant agora = Instant.now().truncatedTo(ChronoUnit.MICROS);
        return new TransferenciaPix(UUID.randomUUID(), contaOrigemId, contaDestinoId, chaveDestinoUtilizada,
                valor, null, agora, null, null, null, StatusTransferenciaPix.PENDENTE, false);
    }

    public static TransferenciaPix registrarAgendada(UUID contaOrigemId, UUID contaDestinoId,
                                                      String chaveDestinoUtilizada, Dinheiro valor,
                                                      Instant dataAgendamento) {
        Objects.requireNonNull(contaOrigemId, "A conta de origem é obrigatória.");
        Objects.requireNonNull(dataAgendamento, "A data de agendamento é obrigatória.");
        Instant agora = Instant.now().truncatedTo(ChronoUnit.MICROS);
        return new TransferenciaPix(UUID.randomUUID(), contaOrigemId, contaDestinoId, chaveDestinoUtilizada,
                valor, null, agora, dataAgendamento, null, null, StatusTransferenciaPix.PENDENTE, false);
    }

    public static TransferenciaPix registrarRecebimentoExterno(UUID contaDestinoId, String chaveDestinoUtilizada,
                                                                 Dinheiro valor, String origemExterna) {
        String descricao = (origemExterna == null || origemExterna.isBlank())
                ? "Instituição externa"
                : origemExterna.trim();
        Instant agora = Instant.now().truncatedTo(ChronoUnit.MICROS);
        return new TransferenciaPix(UUID.randomUUID(), null, contaDestinoId, chaveDestinoUtilizada,
                valor, descricao, agora, null, agora, null, StatusTransferenciaPix.CONCLUIDA, false);
    }

    public static TransferenciaPix reconstituir(UUID id, UUID contaOrigemId, UUID contaDestinoId,
                                                String chaveDestinoUtilizada, Dinheiro valor, String origemExterna,
                                                Instant realizadaEm) {
        return reconstituir(id, contaOrigemId, contaDestinoId, chaveDestinoUtilizada, valor, origemExterna,
                realizadaEm, null, realizadaEm, null, StatusTransferenciaPix.CONCLUIDA);
    }

    public static TransferenciaPix reconstituir(UUID id, UUID contaOrigemId, UUID contaDestinoId,
                                                String chaveDestinoUtilizada, Dinheiro valor, String origemExterna,
                                                Instant criadaEm, Instant realizadaEm, Instant canceladaEm,
                                                StatusTransferenciaPix status) {
        return reconstituir(id, contaOrigemId, contaDestinoId, chaveDestinoUtilizada, valor, origemExterna,
                criadaEm, null, realizadaEm, canceladaEm, status);
    }

    public static TransferenciaPix reconstituir(UUID id, UUID contaOrigemId, UUID contaDestinoId,
                                                String chaveDestinoUtilizada, Dinheiro valor, String origemExterna,
                                                Instant criadaEm, Instant dataAgendamento, Instant realizadaEm,
                                                Instant canceladaEm, StatusTransferenciaPix status) {
        return reconstituir(id, contaOrigemId, contaDestinoId, chaveDestinoUtilizada, valor, origemExterna,
                criadaEm, dataAgendamento, realizadaEm, canceladaEm, status, false);
    }

    public static TransferenciaPix reconstituir(UUID id, UUID contaOrigemId, UUID contaDestinoId,
                                                String chaveDestinoUtilizada, Dinheiro valor, String origemExterna,
                                                Instant criadaEm, Instant dataAgendamento, Instant realizadaEm,
                                                Instant canceladaEm, StatusTransferenciaPix status, boolean suspeitaOriginal) {
        return new TransferenciaPix(id, contaOrigemId, contaDestinoId, chaveDestinoUtilizada, valor,
                origemExterna, criadaEm, dataAgendamento, realizadaEm, canceladaEm, status, suspeitaOriginal);
    }

    public synchronized void autorizarComoSuspeita() {
        exigirPendente();
        realizadaEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
        suspeitaOriginal = true;
        status = StatusTransferenciaPix.SUSPEITA;
    }

    public synchronized void concluirAgendada() {
        if (status != StatusTransferenciaPix.PENDENTE || dataAgendamento == null) {
            throw new IllegalStateException("Não há agendamento pendente para concluir.");
        }
        realizadaEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
        status = StatusTransferenciaPix.CONCLUIDA;
    }

    public synchronized void cancelar() {
        exigirPendente();
        canceladaEm = Instant.now().truncatedTo(ChronoUnit.MICROS);
        status = StatusTransferenciaPix.CANCELADA;
    }

    public synchronized void estornar() {
        if (status != StatusTransferenciaPix.CONCLUIDA && status != StatusTransferenciaPix.SUSPEITA) {
            throw new IllegalStateException("Somente uma transferência concluída ou suspeita pode ser estornada.");
        }
        status = StatusTransferenciaPix.ESTORNADA;
    }

    public synchronized void exigirPendenteParaDecisao() { exigirPendente(); }

    private void exigirPendente() {
        if (status != StatusTransferenciaPix.PENDENTE) {
            throw new IllegalStateException("Somente uma transferência pendente pode ser decidida.");
        }
    }

    public boolean ehRecebimentoExterno() {
        return contaOrigemId == null;
    }

    public UUID getContaOrigemId() {
        return contaOrigemId;
    }

    public UUID getContaDestinoId() {
        return contaDestinoId;
    }

    public String getChaveDestinoUtilizada() {
        return chaveDestinoUtilizada;
    }

    public Dinheiro getValor() {
        return valor;
    }

    public String getOrigemExterna() {
        return origemExterna;
    }

    public Instant getRealizadaEm() {
        return realizadaEm;
    }

    public Instant getCriadaEm() { return criadaEm; }

    public Instant getDataAgendamento() { return dataAgendamento; }

    public Instant getCanceladaEm() { return canceladaEm; }

    public StatusTransferenciaPix getStatus() { return status; }

    public boolean foiSuspeita() { return suspeitaOriginal; }
}
