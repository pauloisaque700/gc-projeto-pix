package com.byebank.pix.api.comum;

import com.byebank.pix.application.comum.RecursoNaoEncontradoException;
import com.byebank.pix.application.comum.RegraDeNegocioException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice
public class ManipuladorDeExcecoesApi {
    private static final Logger LOG = LoggerFactory.getLogger(ManipuladorDeExcecoesApi.class);

    @ExceptionHandler({BadSqlGrammarException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ErroApi> tratarFalhaNoBanco(DataAccessException excecao) {
        LOG.error("Falha de acesso ao banco de dados", excecao);
        return resposta(HttpStatus.INTERNAL_SERVER_ERROR, "Não foi possível concluir a operação.", Map.of());
    }

    @ExceptionHandler(RecursoNaoEncontradoException.class)
    public ResponseEntity<ErroApi> tratarNaoEncontrado(RecursoNaoEncontradoException excecao) {
        return resposta(HttpStatus.NOT_FOUND, excecao.getMessage(), Map.of());
    }

    // IllegalStateException foi incluída aqui porque regras de domínio como saldo
    // insuficiente (ContaBancaria.debitar) e chave PIX já associada/inválida
    // (ChavePix.associar) são sinalizadas com esse tipo, e sem esse tratamento
    // elas resultavam em erro 500 não tratado em vez de uma resposta 422 clara.
    @ExceptionHandler({RegraDeNegocioException.class, IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<ErroApi> tratarRegraDeNegocio(RuntimeException excecao) {
        return resposta(HttpStatus.UNPROCESSABLE_CONTENT, excecao.getMessage(), Map.of());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErroApi> tratarValidacao(MethodArgumentNotValidException excecao) {
        Map<String, String> campos = new LinkedHashMap<>();
        for (FieldError erro : excecao.getBindingResult().getFieldErrors()) {
            campos.putIfAbsent(erro.getField(), erro.getDefaultMessage());
        }
        return resposta(HttpStatus.BAD_REQUEST, "Existem campos inválidos na requisição.", campos);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroApi> tratarTipoDeParametroInvalido(MethodArgumentTypeMismatchException excecao) {
        return resposta(HttpStatus.BAD_REQUEST, "Existem campos inválidos na requisição.",
                Map.of(excecao.getName(), "O parâmetro tem formato inválido."));
    }

    private ResponseEntity<ErroApi> resposta(HttpStatus status, String mensagem, Map<String, String> campos) {
        ErroApi erro = new ErroApi(Instant.now(), status.value(), status.name(), mensagem, campos);
        return ResponseEntity.status(status).body(erro);
    }
}
