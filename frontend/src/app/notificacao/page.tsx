"use client";

import { Bell } from "lucide-react";
import Tela from "../../components/Tela";
import SmartphoneHeader from "../../components/SmartphoneHeader";
import { formatarDataPix } from "../../lib/pix";
import { listarNotificacoes } from "../../lib/notificacoes";
import { useDadosDaSessao } from "../../lib/use-dados-da-sessao";

export default function Notificacoes() {
  const { dados, erro, recarregar } = useDadosDaSessao();
  const notificacoes = dados ? listarNotificacoes(dados.usuario.id) : null;

  return (
    <Tela>
      <SmartphoneHeader title="Notificações" backToUrl="/tela-principal" />
      <div className="flex flex-col gap-4">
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
          <p className="text-sm text-slate-600">Nenhuma notificação até agora.</p>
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
                    <time dateTime={notificacao.criadaEm} className="text-xs text-slate-500">
                      {formatarDataPix(notificacao.criadaEm)}
                    </time>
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
