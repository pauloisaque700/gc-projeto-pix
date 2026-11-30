package com.byebank.pix.application.pix;

import com.byebank.pix.application.comum.RecursoNaoEncontradoException;
import com.byebank.pix.application.comum.RegraDeNegocioException;
import com.byebank.pix.domain.conta.ContaBancaria;
import com.byebank.pix.domain.conta.Dinheiro;
import com.byebank.pix.domain.conta.RepositorioContaBancaria;
import com.byebank.pix.domain.conta.StatusConta;
import com.byebank.pix.domain.pix.ChavePix;
import com.byebank.pix.domain.pix.FabricaChavePix;
import com.byebank.pix.domain.pix.RepositorioChavePix;
import com.byebank.pix.domain.pix.RepositorioTransferenciaPix;
import com.byebank.pix.domain.pix.StatusTransferenciaPix;
import com.byebank.pix.domain.pix.TransferenciaPix;
import com.byebank.pix.domain.usuario.RepositorioUsuario;
import com.byebank.pix.domain.usuario.StatusUsuario;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.BiFunction;

@Service
@Profile("!mysql")
public class ServicoTransferenciaPix {
    private static final ZoneId FUSO_OPERACIONAL = ZoneId.of("America/Sao_Paulo");
    private static final Dinheiro LIMITE_PARA_ANALISE = Dinheiro.de(new BigDecimal("20000.00"));

    private final RepositorioContaBancaria repositorioConta;
    private final RepositorioChavePix repositorioChave;
    private final RepositorioTransferenciaPix repositorioTransferencia;
    private final RepositorioUsuario repositorioUsuario;

    public ServicoTransferenciaPix(RepositorioContaBancaria repositorioConta,
                                    RepositorioChavePix repositorioChave,
                                    RepositorioTransferenciaPix repositorioTransferencia,
                                    RepositorioUsuario repositorioUsuario) {
        this.repositorioConta = repositorioConta;
        this.repositorioChave = repositorioChave;
        this.repositorioTransferencia = repositorioTransferencia;
        this.repositorioUsuario = repositorioUsuario;
    }

    /** Transfere um valor entre duas contas do próprio banco, localizando o destino pela chave PIX informada. */
    public TransferenciaPix transferir(TransferirPixCommand comando) {
        ChavePix chaveDestino = buscarChaveOuFalhar(comando.chaveDestino());
        if (comando.contaOrigemId().equals(chaveDestino.getContaId())) {
            throw new RegraDeNegocioException("Não é possível transferir para a própria conta.");
        }
        Dinheiro valor = converterValor(comando.valor());
        if (comando.dataAgendamento() != null) {
            if (!comando.dataAgendamento().isAfter(Instant.now())) {
                throw new RegraDeNegocioException("A data de agendamento deve ser futura.");
            }
            return movimentar(comando.contaOrigemId(), chaveDestino.getContaId(), (origem, destino) -> {
                buscarContaOuFalhar(origem.getId());
                buscarContaOuFalhar(destino.getId());
                confirmarChaveDestino(chaveDestino);
                origem.garantirContaAtiva();
                destino.garantirContaAtiva();
                validarTitularAtivo(origem);
                validarTitularAtivo(destino);
                return registrar(TransferenciaPix.registrarAgendada(
                        origem.getId(), destino.getId(), chaveDestino.getValor(), valor, comando.dataAgendamento()));
            });
        }
        return movimentar(comando.contaOrigemId(), chaveDestino.getContaId(), (origem, destino) -> {
            buscarContaOuFalhar(origem.getId());
            buscarContaOuFalhar(destino.getId());
            confirmarChaveDestino(chaveDestino);
            TransferenciaPix transferencia = TransferenciaPix.registrarEntreContas(
                    origem.getId(), destino.getId(), chaveDestino.getValor(), valor);
            origem.garantirContaAtiva();
            destino.garantirContaAtiva();
            validarTitularAtivo(origem);
            validarTitularAtivo(destino);
            if (valor.valor().compareTo(LIMITE_PARA_ANALISE.valor()) > 0) {
                if (!origem.temSaldoSuficiente(valor)) {
                    throw new RegraDeNegocioException("Saldo insuficiente para realizar a transferência.");
                }
                TransferenciaPix pendente = TransferenciaPix.registrarPendente(
                        origem.getId(), destino.getId(), chaveDestino.getValor(), valor);
                return registrar(pendente);
            }
            validarLimiteESaldo(origem, valor);
            origem.debitar(valor);
            repositorioConta.salvarSaldo(origem);
            destino.creditar(valor);
            repositorioConta.salvarSaldo(destino);
            return registrar(transferencia);
        });
    }

    public TransferenciaPix decidirPendente(UUID transferenciaId, UUID contaOrigemId, String decisao) {
        TransferenciaPix transferencia = repositorioTransferencia.buscarPorIdParaAtualizar(transferenciaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Transferência PIX não encontrada."));
        synchronized (transferencia) {
            if (!contaOrigemId.equals(transferencia.getContaOrigemId())) {
                throw new RegraDeNegocioException("Somente a conta que enviou o PIX pode decidir a transferência.");
            }
            if ("CANCELAR".equals(decisao)) {
                transferencia.cancelar();
                return repositorioTransferencia.salvar(transferencia);
            }
            if (!"CONTINUAR".equals(decisao)) {
                throw new RegraDeNegocioException("A decisão deve ser CANCELAR ou CONTINUAR.");
            }
            if (transferencia.getDataAgendamento() != null) {
                throw new RegraDeNegocioException("Use Executar agora para movimentar um PIX agendado.");
            }
            return movimentar(transferencia.getContaOrigemId(), transferencia.getContaDestinoId(), (origem, destino) -> {
                transferencia.exigirPendenteParaDecisao();
                origem.garantirContaAtiva();
                destino.garantirContaAtiva();
                validarTitularAtivo(origem);
                validarTitularAtivo(destino);
                validarLimiteESaldo(origem, transferencia.getValor());
                confirmarChaveDaTransferencia(transferencia);
                origem.debitar(transferencia.getValor());
                repositorioConta.salvarSaldo(origem);
                destino.creditar(transferencia.getValor());
                repositorioConta.salvarSaldo(destino);
                transferencia.autorizarComoSuspeita();
                TransferenciaPix salva = repositorioTransferencia.salvar(transferencia);
                if (repositorioTransferencia.contarSuspeitasEnviadas(origem.getId()) >= 3) {
                    origem.bloquear();
                    repositorioConta.salvar(origem);
                }
                return salva;
            });
        }
    }

    public TransferenciaPix executarAgendada(UUID transferenciaId, UUID contaOrigemId) {
        TransferenciaPix transferencia = repositorioTransferencia.buscarPorIdParaAtualizar(transferenciaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Transferência PIX não encontrada."));
        synchronized (transferencia) {
            if (!contaOrigemId.equals(transferencia.getContaOrigemId())) {
                throw new RegraDeNegocioException("Somente a conta que enviou o PIX pode executar o agendamento.");
            }
            if (transferencia.getStatus() != StatusTransferenciaPix.PENDENTE
                    || transferencia.getDataAgendamento() == null) {
                throw new RegraDeNegocioException("Não há agendamento pendente para esta transferência.");
            }
            return movimentar(transferencia.getContaOrigemId(), transferencia.getContaDestinoId(), (origem, destino) -> {
                transferencia.exigirPendenteParaDecisao();
                if (origem.getStatus() != StatusConta.ATIVA || destino.getStatus() != StatusConta.ATIVA) {
                    transferencia.cancelar();
                    return repositorioTransferencia.salvar(transferencia);
                }
                validarTitularAtivo(origem);
                validarTitularAtivo(destino);
                validarLimiteESaldo(origem, transferencia.getValor());
                confirmarChaveDaTransferencia(transferencia);
                origem.debitar(transferencia.getValor());
                repositorioConta.salvarSaldo(origem);
                destino.creditar(transferencia.getValor());
                repositorioConta.salvarSaldo(destino);
                if (transferencia.getValor().valor().compareTo(LIMITE_PARA_ANALISE.valor()) > 0) {
                    transferencia.autorizarComoSuspeita();
                } else {
                    transferencia.concluirAgendada();
                }
                TransferenciaPix salva = repositorioTransferencia.salvar(transferencia);
                if (salva.getStatus() == StatusTransferenciaPix.SUSPEITA
                        && repositorioTransferencia.contarSuspeitasEnviadas(origem.getId()) >= 3) {
                    origem.bloquear();
                    repositorioConta.salvar(origem);
                }
                return salva;
            });
        }
    }

    public TransferenciaPix estornar(UUID transferenciaId, UUID contaOrigemId) {
        TransferenciaPix transferencia = repositorioTransferencia.buscarPorIdParaAtualizar(transferenciaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Transferência PIX não encontrada."));
        synchronized (transferencia) {
            if (!contaOrigemId.equals(transferencia.getContaOrigemId())) {
                throw new RegraDeNegocioException("Somente quem enviou o PIX pode solicitar o estorno.");
            }
            if (transferencia.getStatus() != StatusTransferenciaPix.CONCLUIDA
                    && transferencia.getStatus() != StatusTransferenciaPix.SUSPEITA) {
                throw new RegraDeNegocioException(
                        "Somente transferências concluídas ou suspeitas podem ser estornadas.");
            }
            return movimentar(transferencia.getContaOrigemId(), transferencia.getContaDestinoId(), (origem, destino) -> {
                if (!destino.temSaldoSuficiente(transferencia.getValor())) {
                    throw new RegraDeNegocioException("Saldo insuficiente na conta de destino para estorno.");
                }
                destino.debitarEstorno(transferencia.getValor());
                repositorioConta.salvarSaldo(destino);
                origem.creditarEstorno(transferencia.getValor());
                repositorioConta.salvarSaldo(origem);
                transferencia.estornar();
                TransferenciaPix salva = repositorioTransferencia.salvar(transferencia);
                repositorioTransferencia.registrarEstorno(salva.getId(), salva.getValor(), Instant.now());
                return salva;
            });
        }
    }

    private void validarLimiteESaldo(ContaBancaria origem, Dinheiro valor) {
        var dia = java.time.Instant.now().atZone(FUSO_OPERACIONAL).toLocalDate();
        Dinheiro totalDebitado = repositorioTransferencia.totalDebitado(origem.getId(),
                dia.atStartOfDay(FUSO_OPERACIONAL).toInstant(), dia.plusDays(1).atStartOfDay(FUSO_OPERACIONAL).toInstant());
        if (!origem.getLimiteDiario().ehMaiorOuIgualA(totalDebitado.somar(valor))) {
            throw new RegraDeNegocioException("Limite diário de transferência excedido.");
        }
        if (!origem.temSaldoSuficiente(valor)) {
            throw new RegraDeNegocioException("Saldo insuficiente para realizar a transferência.");
        }
    }

    private void confirmarChaveDaTransferencia(TransferenciaPix transferencia) {
        repositorioChave.buscarPorValorParaTransferencia(transferencia.getChaveDestinoUtilizada())
                .filter(atual -> atual.getContaId().equals(transferencia.getContaDestinoId()))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Chave PIX de destino não encontrada."));
    }

    /**
     * Simula o recebimento de um PIX vindo de fora do banco (já que este projeto
     * ainda não integra com outras instituições), creditando diretamente a conta
     * de destino localizada pela chave PIX informada.
     */
    public TransferenciaPix receberExterno(ReceberPixExternoCommand comando) {
        ChavePix chaveDestino = buscarChaveOuFalhar(comando.chaveDestino());
        Dinheiro valor = converterValor(comando.valor());
        return movimentar(null, chaveDestino.getContaId(), (origem, destino) -> {
            buscarContaOuFalhar(destino.getId());
            confirmarChaveDestino(chaveDestino);
            validarTitularAtivo(destino);
            destino.creditar(valor);
            repositorioConta.salvarSaldo(destino);
            return registrar(TransferenciaPix.registrarRecebimentoExterno(
                    destino.getId(), chaveDestino.getValor(), valor, comando.origemExterna()));
        });
    }

    protected TransferenciaPix movimentar(UUID origemId, UUID destinoId,
                                          BiFunction<ContaBancaria, ContaBancaria, TransferenciaPix> operacao) {
        ContaBancaria destino = buscarContaOuFalhar(destinoId);
        if (origemId == null) {
            return destino.executarComRollbackFinanceiro(() -> operacao.apply(null, destino));
        }
        ContaBancaria origem = buscarContaOuFalhar(origemId);
        boolean origemPrimeiro = origemId.compareTo(destinoId) < 0;
        ContaBancaria primeira = origemPrimeiro ? origem : destino;
        ContaBancaria segunda = origemPrimeiro ? destino : origem;
        return primeira.executarComRollbackFinanceiro(() -> segunda.executarComRollbackFinanceiro(
                () -> operacao.apply(origem, destino)));
    }

    protected TransferenciaPix registrar(TransferenciaPix transferencia) {
        try {
            return repositorioTransferencia.salvar(transferencia);
        } catch (RuntimeException | Error falha) {
            repositorioTransferencia.remover(transferencia);
            throw falha;
        }
    }

    public TransferenciaPix buscarPorId(UUID id) {
        return repositorioTransferencia.buscarPorId(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Transferência PIX não encontrada."));
    }

    /** Extrato de PIX de uma conta (transferências em que ela aparece como origem ou destino). */
    public List<TransferenciaPix> listarExtrato(UUID contaId) {
        ContaBancaria conta = buscarContaOuFalhar(contaId);
        synchronized (conta) {
            buscarContaOuFalhar(contaId);
            return repositorioTransferencia.listarPorConta(contaId);
        }
    }

    private ChavePix buscarChaveOuFalhar(String chaveDigitada) {
        if (chaveDigitada == null || chaveDigitada.isBlank()) {
            throw new RegraDeNegocioException("Informe a chave PIX de destino.");
        }
        String valorNormalizado = FabricaChavePix.normalizarParaBusca(chaveDigitada);
        return repositorioChave.buscarPorValor(valorNormalizado)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Chave PIX de destino não encontrada."));
    }

    private void confirmarChaveDestino(ChavePix chave) {
        repositorioChave.buscarPorValorParaTransferencia(chave.getValor())
                .filter(atual -> atual.getId().equals(chave.getId()) && atual.getContaId().equals(chave.getContaId()))
                .orElseThrow(() -> new RecursoNaoEncontradoException("Chave PIX de destino não encontrada."));
    }

    private ContaBancaria buscarContaOuFalhar(UUID contaId) {
        return repositorioConta.buscarPorId(contaId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Conta bancária não encontrada."));
    }

    private void validarTitularAtivo(ContaBancaria conta) {
        StatusUsuario status = repositorioUsuario.buscarStatusParaPix(conta.getUsuarioId())
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário titular da conta não encontrado."));
        if (status != StatusUsuario.ATIVO) {
            throw new RegraDeNegocioException("O titular da conta está inativo.");
        }
    }

    private Dinheiro converterValor(BigDecimal valor) {
        Dinheiro dinheiro = Dinheiro.de(valor);
        if (!dinheiro.ehPositivo()) {
            throw new RegraDeNegocioException("O valor da transação PIX deve ser positivo.");
        }
        return dinheiro;
    }

}
