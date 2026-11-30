-- Aplicar uma vez em bancos criados antes da desativação de usuários.
ALTER TABLE usuario
    DROP CHECK ck_usuario_status,
    ADD CONSTRAINT ck_usuario_status CHECK (status IN ('ATIVO', 'INATIVO', 'ENCERRADO'));
