package com.byebank.pix.application.usuario;

import com.byebank.pix.application.comum.RegraDeNegocioException;
import com.byebank.pix.application.conta.CadastroContaBancariaCommand;
import com.byebank.pix.application.conta.ServicoContaBancaria;
import com.byebank.pix.application.pix.AssociarChavePixCommand;
import com.byebank.pix.application.pix.ReceberPixExternoCommand;
import com.byebank.pix.application.pix.ServicoChavePix;
import com.byebank.pix.application.pix.ServicoTransferenciaPix;
import com.byebank.pix.application.pix.TransferirPixCommand;
import com.byebank.pix.domain.conta.ContaBancaria;
import com.byebank.pix.domain.pix.ChavePix;
import com.byebank.pix.domain.pix.TipoChavePix;
import com.byebank.pix.domain.pix.TransferenciaPix;
import com.byebank.pix.domain.usuario.StatusUsuario;
import com.byebank.pix.domain.usuario.TipoDocumento;
import com.byebank.pix.domain.usuario.Usuario;
import com.byebank.pix.infrastructure.conta.RepositorioContaBancariaEmMemoria;
import com.byebank.pix.infrastructure.pix.RepositorioChavePixEmMemoria;
import com.byebank.pix.infrastructure.pix.RepositorioTransferenciaPixEmMemoria;
import com.byebank.pix.infrastructure.usuario.RepositorioUsuarioEmMemoria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ServicoUsuarioTest {
    private RepositorioUsuarioEmMemoria repositorioUsuario;
    private RepositorioContaBancariaEmMemoria repositorioConta;
    private RepositorioChavePixEmMemoria repositorioChave;
    private RepositorioTransferenciaPixEmMemoria repositorioTransferencia;
    private ServicoContaBancaria servicoConta;
    private ServicoChavePix servicoChave;
    private ServicoTransferenciaPix servicoTransferencia;
    private ServicoUsuario servicoUsuario;

    @BeforeEach
    void preparar() {
        repositorioUsuario = new RepositorioUsuarioEmMemoria();
        repositorioConta = new RepositorioContaBancariaEmMemoria();
        repositorioChave = new RepositorioChavePixEmMemoria();
        repositorioTransferencia = new RepositorioTransferenciaPixEmMemoria();
        servicoConta = new ServicoContaBancaria(
                repositorioConta, repositorioUsuario, repositorioChave, repositorioTransferencia
        );
        servicoChave = new ServicoChavePix(repositorioChave, repositorioConta, repositorioUsuario);
        servicoTransferencia = new ServicoTransferenciaPix(repositorioConta, repositorioChave, repositorioTransferencia, repositorioUsuario);
        servicoUsuario = new ServicoUsuario(repositorioUsuario);
    }

    @Test
    void deveCadastrarUsuario() {
        Usuario usuario = servicoUsuario.cadastrar(comandoPadrao());

        assertEquals("Maria da Silva", usuario.getNomeCompleto());
        assertEquals("52998224725", usuario.getDocumento().valor());
        assertEquals("maria@exemplo.com", usuario.getEmail().valor());
    }

    @Test
    void deveImpedirDocumentoDuplicado() {
        servicoUsuario.cadastrar(comandoPadrao());

        assertThrows(RegraDeNegocioException.class, () -> servicoUsuario.cadastrar(comandoPadrao()));
    }

    @Test
    void deveAtualizarDadosDoUsuarioSemAlterarDocumento() {
        Usuario usuario = servicoUsuario.cadastrar(comandoPadrao());

        Usuario atualizado = servicoUsuario.atualizar(usuario.getId(), new AtualizacaoUsuarioCommand(
                "Maria de Souza", "maria.souza@exemplo.com", "(88) 99999-8888"
        ));

        assertEquals("Maria de Souza", atualizado.getNomeCompleto());
        assertEquals("maria.souza@exemplo.com", atualizado.getEmail().valor());
        assertEquals("52998224725", atualizado.getDocumento().valor());
    }

    @Test
    void deveDesativarUsuarioPreservandoSuasContasChavesETransferencias() {
        Usuario usuario = servicoUsuario.cadastrar(comandoPadrao());
        ContaBancaria conta1 = criarConta(usuario);
        ContaBancaria conta2 = criarConta(usuario);
        ChavePix chave1 = associarEmail(conta1, "c1@exemplo.com");
        ChavePix chave2 = associarEmail(conta2, "c2@exemplo.com");
        TransferenciaPix recebimento = receberExterno("c1@exemplo.com", "100.00");
        TransferenciaPix entreContas = transferir(conta1, "c2@exemplo.com", "40.00");

        servicoUsuario.desativar(usuario.getId());

        assertEquals(StatusUsuario.INATIVO, servicoUsuario.buscarPorId(usuario.getId()).getStatus());
        assertEquals(2, servicoConta.listarPorUsuario(usuario.getId()).size());
        assertEquals(chave1, servicoChave.buscarPorValor("c1@exemplo.com"));
        assertEquals(chave2, servicoChave.buscarPorValor("c2@exemplo.com"));
        assertEquals(recebimento, servicoTransferencia.buscarPorId(recebimento.getId()));
        assertEquals(entreContas, servicoTransferencia.buscarPorId(entreContas.getId()));
    }

    @Test
    void deveDesativarUsuarioSemContasEImpedirReentrada() {
        Usuario usuario = servicoUsuario.cadastrar(comandoPadrao());

        servicoUsuario.desativar(usuario.getId());
        servicoUsuario.desativar(usuario.getId());
        assertThrows(RegraDeNegocioException.class, () -> servicoUsuario.validarSessaoLocal(usuario.getId()));
    }

    @Test
    void devePreservarPixExistenteEImpedirNovasMovimentacoesDoInativo() {
        Usuario usuarioA = servicoUsuario.cadastrar(comandoPadrao());
        Usuario usuarioB = servicoUsuario.cadastrar(comandoOutroUsuario());
        ContaBancaria contaA1 = criarConta(usuarioA);
        ContaBancaria contaB1 = criarConta(usuarioB);
        associarEmail(contaA1, "a1@exemplo.com");
        associarEmail(contaB1, "b1@exemplo.com");
        receberExterno("a1@exemplo.com", "100.00");
        TransferenciaPix cruzada = transferir(contaA1, "b1@exemplo.com", "30.00");

        servicoUsuario.desativar(usuarioA.getId());

        assertThrows(RegraDeNegocioException.class, () -> transferir(contaA1, "b1@exemplo.com", "1.00"));
        assertThrows(RegraDeNegocioException.class, () -> transferir(contaB1, "a1@exemplo.com", "1.00"));
        assertThrows(RegraDeNegocioException.class, () -> receberExterno("a1@exemplo.com", "1.00"));
        assertEquals("70.00", contaA1.getSaldo().valor().toPlainString());
        assertEquals("30.00", contaB1.getSaldo().valor().toPlainString());
        assertEquals(List.of(cruzada), servicoTransferencia.listarExtrato(contaB1.getId()));
        assertEquals(2, servicoTransferencia.listarExtrato(contaA1.getId()).size());
    }

    private ContaBancaria criarConta(Usuario usuario) {
        ContaBancaria conta = servicoConta.cadastrar(new CadastroContaBancariaCommand(usuario.getId(), "0001", null));
        conta.debitar(com.byebank.pix.domain.conta.Dinheiro.de(new BigDecimal("100000.00")));
        return conta;
    }

    private ChavePix associarEmail(ContaBancaria conta, String email) {
        return servicoChave.associar(new AssociarChavePixCommand(conta.getId(), TipoChavePix.EMAIL, email));
    }

    private TransferenciaPix receberExterno(String chaveDestino, String valor) {
        return servicoTransferencia.receberExterno(
                new ReceberPixExternoCommand(chaveDestino, new BigDecimal(valor), "Banco Externo")
        );
    }

    private TransferenciaPix transferir(ContaBancaria origem, String chaveDestino, String valor) {
        servicoConta.definirLimiteDiario(origem.getId(), new BigDecimal("1000.00"));
        return servicoTransferencia.transferir(
                new TransferirPixCommand(origem.getId(), chaveDestino, new BigDecimal(valor))
        );
    }

    private CadastroUsuarioCommand comandoPadrao() {
        return new CadastroUsuarioCommand(
                "Maria da Silva", TipoDocumento.CPF, "529.982.247-25", "Maria@Exemplo.com", "(88) 99999-0000"
        );
    }

    private CadastroUsuarioCommand comandoOutroUsuario() {
        return new CadastroUsuarioCommand(
                "João Souza", TipoDocumento.CPF, "111.444.777-35", "joao@exemplo.com", "(88) 98888-0000"
        );
    }
}
