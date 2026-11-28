-- Aplicar uma vez em bancos existentes que foram criados antes do fluxo de análise PIX.
ALTER TABLE transferencia_pix
    DROP CHECK ck_transf_status_datas,
    ADD CONSTRAINT ck_transf_status_datas CHECK (
        ((status = 'FALHOU' OR (status = 'PENDENTE' AND data_agendamento IS NOT NULL))
            AND realizada_em IS NULL AND cancelada_em IS NULL)
        OR (status = 'PENDENTE' AND data_agendamento IS NULL AND realizada_em IS NULL AND cancelada_em IS NULL)
        OR (status IN ('CONCLUIDA', 'SUSPEITA', 'ESTORNADA') AND realizada_em IS NOT NULL AND cancelada_em IS NULL)
        OR (status = 'CANCELADA' AND realizada_em IS NULL AND cancelada_em IS NOT NULL)
    );
