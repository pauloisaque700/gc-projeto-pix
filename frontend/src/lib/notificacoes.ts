import type { TransferenciaPix } from "./api";
import { formatarMoeda, pixEfetivado, rotuloStatusPix } from "./pix";

export interface NotificacaoSimulada {
  id: string;
  transferenciaId: string;
  usuarioId: string;
  mensagem: string;
  criadaEm: string;
}

const PREFIXO_CHAVE = "byebank:notificacoes:";

function chaveDoUsuario(usuarioId: string) {
  return `${PREFIXO_CHAVE}${usuarioId}`;
}

function lerNotificacoes(usuarioId: string): NotificacaoSimulada[] {
  if (typeof window === "undefined" || !usuarioId) return [];
  try {
    const armazenado = window.localStorage.getItem(chaveDoUsuario(usuarioId));
    if (!armazenado) return [];
    const dados: unknown = JSON.parse(armazenado);
    if (!Array.isArray(dados)) return [];
    return dados.filter((item): item is NotificacaoSimulada => {
      if (!item || typeof item !== "object") return false;
      const notificacao = item as Partial<NotificacaoSimulada>;
      return notificacao.usuarioId === usuarioId
        && typeof notificacao.id === "string"
        && typeof notificacao.transferenciaId === "string"
        && typeof notificacao.mensagem === "string"
        && typeof notificacao.criadaEm === "string";
    });
  } catch {
    return [];
  }
}

export function listarNotificacoes(usuarioId: string | null): NotificacaoSimulada[] {
  if (!usuarioId) return [];
  return [...lerNotificacoes(usuarioId)].sort(
    (a, b) => Date.parse(b.criadaEm) - Date.parse(a.criadaEm),
  );
}

export function registrarNotificacaoPix(
  usuarioId: string | null,
  transferencia: TransferenciaPix,
): NotificacaoSimulada | null {
  if (typeof window === "undefined" || !usuarioId || !pixEfetivado(transferencia.status)) return null;

  const atuais = lerNotificacoes(usuarioId);
  if (atuais.some((item) => item.transferenciaId === transferencia.id)) return null;

  const notificacao: NotificacaoSimulada = {
    id: `${usuarioId}:${transferencia.id}`,
    transferenciaId: transferencia.id,
    usuarioId,
    mensagem: `PIX de ${formatarMoeda(transferencia.valor)} para ${transferencia.chaveDestinoUtilizada} efetivado com status ${rotuloStatusPix(transferencia)}.`,
    criadaEm: transferencia.realizadaEm ?? new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(
      chaveDoUsuario(usuarioId),
      JSON.stringify([notificacao, ...atuais].slice(0, 100)),
    );
    return notificacao;
  } catch {
    return null;
  }
}
