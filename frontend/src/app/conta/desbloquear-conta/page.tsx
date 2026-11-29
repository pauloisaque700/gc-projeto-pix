"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import BotaoGrande from "../../../components/BotaoGrande";
import Card from "../../../components/Card";
import SmartphoneHeader from "../../../components/SmartphoneHeader";
import Tela from "../../../components/Tela";
import { desbloquearConta } from "../../../lib/api";
import { obterSessaoLocal } from "../../../lib/session";
import { useDadosDaSessao } from "../../../lib/use-dados-da-sessao";

export default function DesbloquearContaPage() {
  return (
    <Suspense fallback={<Tela><p role="status">Carregando conta...</p></Tela>}>
      <FormularioDesbloqueio />
    </Suspense>
  );
}

function FormularioDesbloqueio() {
  const router = useRouter();
  const contaId = useSearchParams().get("contaId");
  const { sessao, dados, erro: erroSessao, recarregar } = useDadosDaSessao();
  const conta = dados?.contas.find((item) => item.id === contaId && item.usuarioId === dados.usuario.id);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function confirmar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!conta || conta.status !== "BLOQUEADA" || enviando || obterSessaoLocal() !== sessao) return;
    setErro("");
    setEnviando(true);
    try {
      await desbloquearConta(conta.id, senha);
      if (obterSessaoLocal() === sessao) {
        router.replace(`/login/tela-perfil?contaId=${encodeURIComponent(conta.id)}`);
      }
    } catch (falha) {
      if (obterSessaoLocal() === sessao) {
        setErro(falha instanceof Error ? falha.message : "Não foi possível desbloquear a conta.");
      }
    } finally {
      if (obterSessaoLocal() === sessao) setEnviando(false);
    }
  }

  const voltarPara = conta ? `/login/tela-perfil?contaId=${encodeURIComponent(conta.id)}` : "/conta/minhas-contas-bancarias";

  return (
    <Tela>
      <SmartphoneHeader title="Desbloquear conta" backToUrl={enviando ? "" : voltarPara} />
      {!dados && !erroSessao && <p role="status">Carregando dados da conta...</p>}
      {erroSessao && (
        <div className="flex flex-col gap-3">
          <p role="alert" className="text-sm text-red-600">{erroSessao}</p>
          <BotaoGrande text="Tentar novamente" onClick={recarregar} />
        </div>
      )}
      {dados && !conta && <p role="alert" className="text-sm text-red-600">Esta conta não está disponível nesta sessão.</p>}
      {conta && conta.status !== "BLOQUEADA" && <p role="status" className="text-sm text-slate-600">Esta conta não está bloqueada.</p>}
      {conta?.status === "BLOQUEADA" && (
        <Card>
          <form className="flex flex-col gap-4" onSubmit={confirmar}>
            <p className="text-sm text-slate-700">Digite a senha para confirmar o desbloqueio da conta.</p>
            <label htmlFor="senha-desbloqueio" className="flex flex-col gap-2 text-sm font-semibold text-slate-700">
              Senha
              <input
                id="senha-desbloqueio"
                type="password"
                autoComplete="current-password"
                required
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                disabled={enviando}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </label>
            {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            <button type="submit" disabled={enviando || !senha}
              className="mt-2 w-full rounded-xl bg-indigo-600 py-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
              {enviando ? "Desbloqueando..." : "Confirmar desbloqueio"}
            </button>
          </form>
        </Card>
      )}
    </Tela>
  );
}
