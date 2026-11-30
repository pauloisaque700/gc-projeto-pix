"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import {
  buscarConta,
  buscarTransferenciaPix,
  decidirTransferenciaPix,
  estornarTransferenciaPix,
  executarTransferenciaAgendada,
  type Conta,
  type TransferenciaPix,
} from "../lib/api";
import { dataReferenciaPix, formatarDataPix, formatarMoeda, linkDetalhesPix, rotuloStatusPix, statusTransferenciaPix } from "../lib/pix";
import { obterSessaoLocal, type SessaoLocal } from "../lib/session";
import { obterLocalizacaoPix } from "../lib/localizacao";
import { registrarNotificacaoPix } from "../lib/notificacoes";
import { useDadosDaSessao, type DadosDaSessao } from "../lib/use-dados-da-sessao";
import BotaoGrande from "./BotaoGrande";
import Card from "./Card";
import SmartphoneHeader from "./SmartphoneHeader";
import StatusPixBadge from "./StatusPixBadge";
import Tela from "./Tela";

interface OperacaoPix {
  transferencia: TransferenciaPix;
  enviado: boolean;
  nomeContraparte: string;
  contaId: string;
}

const AVISO_BLOQUEIO = "Sua conta está bloqueada para novos envios e recebimentos.";

export default function ComprovantePix({ sucesso = false }: { sucesso?: boolean }) {
  return (
    <Suspense fallback={<Tela><p role="status">Carregando transferência...</p></Tela>}>
      <ComprovanteDaRota sucesso={sucesso} />
    </Suspense>
  );
}

function ComprovanteDaRota({ sucesso }: { sucesso: boolean }) {
  const consulta = useSearchParams();
  const { sessao, dados, erro: erroSessao, recarregar } = useDadosDaSessao();
  const id = consulta.get("id");
  const contaId = consulta.get("contaId");
  return <Comprovante key={`${sessao.versao}:${consulta}`} id={id} contaId={contaId} sucesso={sucesso}
    sessao={sessao} dados={dados} erroSessao={erroSessao} recarregar={recarregar} />;
}

function Comprovante({ id, contaId, sucesso, sessao, dados, erroSessao, recarregar }: {
  id: string | null;
  contaId: string | null;
  sucesso: boolean;
  sessao: SessaoLocal;
  dados: DadosDaSessao | null;
  erroSessao: string | null;
  recarregar: () => void;
}) {
  const [operacao, setOperacao] = useState<OperacaoPix | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [decidindo, setDecidindo] = useState(false);
  const [executando, setExecutando] = useState(false);
  const [estornando, setEstornando] = useState(false);
  const [bloqueioConfirmado, setBloqueioConfirmado] = useState(false);
  const [localizacao, setLocalizacao] = useState<string | null>(null);

  async function avisarSeContaBloqueada(contaIdAtual: string) {
    try {
      const contaAtualizada = await buscarConta(contaIdAtual);
      if (obterSessaoLocal() === sessao && contaAtualizada.status === "BLOQUEADA") {
        setBloqueioConfirmado(true);
      }
    } catch {
      // A operação já foi concluída; uma falha ao atualizar o aviso não altera a transação.
    }
  }

  async function decidir(decisao: "CANCELAR" | "CONTINUAR") {
    if (!operacao || decidindo || executando || obterSessaoLocal() !== sessao) return;
    setDecidindo(true);
    setErro(null);
    try {
      const transferencia = await decidirTransferenciaPix(
        operacao.transferencia.id, operacao.contaId, decisao,
      );
      if (obterSessaoLocal() === sessao) {
        setOperacao({ ...operacao, transferencia });
        registrarNotificacaoPix(sessao.usuarioId, transferencia);
        if (decisao === "CONTINUAR") await avisarSeContaBloqueada(operacao.contaId);
      }
    } catch (falha) {
      if (obterSessaoLocal() === sessao) {
        setErro(falha instanceof Error ? falha.message : "Não foi possível atualizar a transferência.");
      }
    } finally {
      if (obterSessaoLocal() === sessao) setDecidindo(false);
    }
  }

  async function executar() {
    if (!operacao || executando || decidindo || obterSessaoLocal() !== sessao) return;
    setExecutando(true);
    setErro(null);
    try {
      const transferencia = await executarTransferenciaAgendada(operacao.transferencia.id, operacao.contaId);
      if (obterSessaoLocal() === sessao) {
        setOperacao({ ...operacao, transferencia });
        registrarNotificacaoPix(sessao.usuarioId, transferencia);
        if (transferencia.status === "SUSPEITA") await avisarSeContaBloqueada(operacao.contaId);
      }
    } catch (falha) {
      if (obterSessaoLocal() === sessao) {
        setErro(falha instanceof Error ? falha.message : "Não foi possível executar o agendamento.");
      }
    } finally {
      if (obterSessaoLocal() === sessao) setExecutando(false);
    }
  }

  async function estornar() {
    if (!operacao || !podeEstornar || decidindo || executando || estornando || obterSessaoLocal() !== sessao) return;
    if (!window.confirm("Deseja estornar esta transferência? O valor voltará para a conta de origem.")) return;
    setEstornando(true);
    setErro(null);
    try {
      const transferencia = await estornarTransferenciaPix(operacao.transferencia.id, operacao.contaId);
      if (obterSessaoLocal() === sessao) setOperacao({ ...operacao, transferencia });
    } catch (falha) {
      if (obterSessaoLocal() === sessao) {
        setErro(falha instanceof Error ? falha.message : "Não foi possível estornar a transferência.");
      }
    } finally {
      if (obterSessaoLocal() === sessao) setEstornando(false);
    }
  }

  useEffect(() => {
    if (!id || !dados || obterSessaoLocal() !== sessao) return;
    let ativo = true;
    const sessaoValida = () => ativo && obterSessaoLocal() === sessao;
    async function carregar(transferenciaId: string, contas: Conta[]) {
      try {
        const transferencia = await buscarTransferenciaPix(transferenciaId);
        if (!sessaoValida()) return;
        const origem = contas.find((conta) => conta.id === transferencia.contaOrigemId);
        const destino = contas.find((conta) => conta.id === transferencia.contaDestinoId);
        const conta = contaId !== null
          ? [origem, destino].find((item) => item?.id === contaId)
          : origem ?? destino;
        const enviado = conta?.id === transferencia.contaOrigemId;
        if (!conta || (sucesso && !enviado)) {
          throw new Error("A transferência não está disponível para as contas desta sessão.");
        }
        const contraparteId = enviado ? transferencia.contaDestinoId : transferencia.contaOrigemId;
        const nomeContraparte = contraparteId
          ? (await buscarConta(contraparteId)).nomeTitular
          : transferencia.origemExterna ?? "Origem externa";
        if (sessaoValida()) {
          setOperacao({ transferencia, enviado, nomeContraparte, contaId: conta.id });
          setLocalizacao(obterLocalizacaoPix(transferencia.id));
        }
      } catch (error) {
        if (sessaoValida()) setErro(error instanceof Error ? error.message : "Não foi possível consultar a transferência.");
      }
    }
    void carregar(id, dados.contas);
    return () => { ativo = false; };
  }, [id, contaId, sucesso, sessao, dados]);

  const mensagem = erroSessao ?? (!id ? "Informe uma transferência para consultar o comprovante." : erro);
  const pendente = operacao?.transferencia.status === "PENDENTE";
  const remetente = Boolean(operacao && operacao.transferencia.contaOrigemId === operacao.contaId);
  const cancelada = operacao?.transferencia.status === "CANCELADA";
  const suspeita = operacao?.transferencia.status === "SUSPEITA";
  const estornada = operacao?.transferencia.status === "ESTORNADA";
  const agendada = Boolean(operacao?.transferencia.dataAgendamento);
  const podeEstornar = Boolean(operacao?.enviado && (operacao.transferencia.status === "CONCLUIDA"
    || operacao.transferencia.status === "SUSPEITA"));
  const mostrarBloqueio = bloqueioConfirmado || (suspeita && remetente
    && dados?.contas.some((conta) => conta.id === operacao?.contaId && conta.status === "BLOQUEADA"));
  const volta = operacao && !sucesso
    ? `/conta/historico-transacoes?contaId=${encodeURIComponent(operacao.contaId)}`
    : "/tela-principal";

  const detalheStatus = operacao ? statusTransferenciaPix(operacao.transferencia, !operacao.enviado) : undefined;

  return (
    <Tela>
      <SmartphoneHeader title={pendente ? "PIX pendente" : sucesso && operacao ? "PIX realizado" : "Detalhes do PIX"} backToUrl={volta} />
      {mensagem && <p role="alert" className="text-sm text-red-600">{mensagem}</p>}
      {erroSessao && <BotaoGrande text="Tentar novamente" onClick={recarregar} />}
      {!operacao && !mensagem && <p role="status">Carregando transferência...</p>}
      {operacao && (
        <div className="flex flex-col gap-4">
          {sucesso && !pendente && !cancelada && !estornada && (
            <div role="status" className="flex items-center gap-2 text-emerald-700">
              <Check className="h-6 w-6" /> Transferência executada com sucesso.
            </div>
          )}
          <Card>
            <div className="text-center">
              <p className="text-sm text-slate-500">{operacao.enviado ? "Valor enviado" : "Valor recebido"}</p>
              <strong className="text-3xl text-slate-900">{formatarMoeda(operacao.transferencia.valor)}</strong>
            </div>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt>{operacao.enviado ? "Destinatário" : "Remetente"}</dt>
                <dd className="text-right font-semibold">{operacao.nomeContraparte}</dd>
              </div>
              <div className="flex justify-between gap-4"><dt>Chave PIX</dt><dd className="break-all text-right">{operacao.transferencia.chaveDestinoUtilizada}</dd></div>
              <div className="flex justify-between gap-4"><dt>{pendente || cancelada ? "Solicitada em" : "Data e hora"}</dt><dd className="text-right">{formatarDataPix(cancelada ? operacao.transferencia.criadaEm : dataReferenciaPix(operacao.transferencia))}</dd></div>
              {agendada && operacao.transferencia.dataAgendamento && (
                <div className="flex justify-between gap-4"><dt>Agendado para</dt><dd className="text-right">{formatarDataPix(operacao.transferencia.dataAgendamento)}</dd></div>
              )}
              <div className="flex justify-between gap-4"><dt>ID da transação</dt><dd className="break-all text-right">{operacao.transferencia.id}</dd></div>
              <div className="flex justify-between gap-4">
                <dt>Status</dt>
                <dd className="flex flex-col items-end gap-1 text-right">
                  <StatusPixBadge transferencia={operacao.transferencia} />
                  {detalheStatus && detalheStatus !== rotuloStatusPix(operacao.transferencia) && (
                    <span className="text-xs text-slate-600">{detalheStatus}</span>
                  )}
                </dd>
              </div>
              {localizacao && (
                <div className="flex justify-between gap-4">
                  <dt>Localização simulada</dt>
                  <dd className="text-right font-semibold">{localizacao}</dd>
                </div>
              )}
              {cancelada && operacao.transferencia.canceladaEm && <div className="flex justify-between gap-4"><dt>Cancelada em</dt><dd className="text-right">{formatarDataPix(operacao.transferencia.canceladaEm)}</dd></div>}
            </dl>
          </Card>
          {pendente && remetente ? (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-amber-800">
                {agendada
                  ? "O valor ainda não foi debitado. Você pode executar o agendamento agora ou cancelar."
                  : "O valor não foi debitado. Confirme se deseja autorizar este PIX acima de R$ 20.000,00."}
              </p>
              {agendada && (
                <BotaoGrande text="Executar agora" isLoading={executando} disabled={decidindo} onClick={() => void executar()} />
              )}
              {!agendada && (
                <BotaoGrande text="Continuar com o PIX" isLoading={decidindo} onClick={() => void decidir("CONTINUAR")} />
              )}
              <button type="button" disabled={decidindo || executando} onClick={() => void decidir("CANCELAR")}
                className="rounded-xl border border-slate-200 py-4 text-sm font-semibold text-slate-700 disabled:opacity-60">
                Cancelar transação
              </button>
            </div>
          ) : sucesso && !pendente ? (
            <>
              <Link href={linkDetalhesPix(operacao.transferencia.id, operacao.contaId)} className="text-center text-sm font-semibold text-indigo-700">
                Ver detalhes da transferência
              </Link>
              <Link href="/tela-principal" className="rounded-xl bg-indigo-600 py-4 text-center text-sm font-semibold text-white">Voltar ao início</Link>
            </>
          ) : null}
          {suspeita && (
            <p role="status" className="text-sm text-amber-800">PIX autorizado e registrado no histórico como suspeito.</p>
          )}
          {mostrarBloqueio && <p role="alert" className="text-sm text-red-700">{AVISO_BLOQUEIO}</p>}
          {estornada && (
            <p role="status" className="text-sm text-slate-700">Esta transferência foi estornada e o valor voltou para a conta de origem.</p>
          )}
          {podeEstornar && (
            <button type="button" disabled={estornando || executando || decidindo} onClick={() => void estornar()}
              className="rounded-xl border border-red-200 py-4 text-sm font-semibold text-red-600 disabled:opacity-60">
              {estornando ? "Estornando..." : "Estornar transferência"}
            </button>
          )}
        </div>
      )}
    </Tela>
  );
}
