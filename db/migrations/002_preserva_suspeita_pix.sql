-- Aplicar uma vez em bancos existentes, após a migração 001 e antes de atualizar a aplicação.
ALTER TABLE transferencia_pix ADD COLUMN suspeita_original BOOLEAN NOT NULL DEFAULT FALSE AFTER status;

UPDATE transferencia_pix SET suspeita_original = TRUE WHERE status = 'SUSPEITA';
