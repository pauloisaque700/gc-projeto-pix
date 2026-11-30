"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import Tela from "../../components/Tela";
import SmartphoneHeader from "../../components/SmartphoneHeader";
import { formatarDataPix } from "../../lib/pix";
import { listarNotificacoes, type NotificacaoSimulada } from "../../lib/notificacoes";
import { useDadosDaSessao } from "../../lib/use-dados-da-sessao";

export default function Notificacoes() {
  const { sessao, dados, erro, recarregar } = useDadosDaSessao();
  const [notificacoes, setNotificacoes] = useState<NotificacaoSimulada[] | null>(null);

  useEffect(() => {
    if (!dados) {
      setNotificacoes(null);
      return;
    }
    setNotificacoes(listarNotificacoes(dados.usuario.id));
  }, [dados, sessao]);

  return (
    <Tela>
      <SmartphoneHeader title="Notificações" backToUrl="/tela-principal" />
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Notificações simuladas</h2>
          <p className="mt-1 text-xs text-slate-600">
            Avisos salvos apenas neste navegador para a demonstração do ByeBank.
          </p>
        </div>

        {!dados && !erro && <p role="status" className="text-sm text-slate-600">Carregando notificações...</p>}
        {erro && (
          <>
            <p role="alert" className="text-sm text-red-600">{erro}</p>
            <button type="button" className="text-left text-sm font-semibold text-indigo-700" onClick={recarregar}>
              Tentar novamente
            </button>
          </>
        )}
        {dados && notificacoes?.length === 0 && (
          <p className="text-sm text-slate-600">Nenhuma notificação simulada até agora.</p>
        )}

        {notificacoes && notificacoes.length > 0 && (
          <ul className="flex flex-col gap-3">
            {notificacoes.map((notificacao) => (
              <li key={notificacao.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-50 text-indigo-700">
                    <Bell className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-indigo-200 bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-950">
                        Simulada
                      </span>
                      <time dateTime={notificacao.criadaEm} className="text-xs text-slate-500">
                        {formatarDataPix(notificacao.criadaEm)}
                      </time>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">{notificacao.mensagem}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Tela>
  );
}
