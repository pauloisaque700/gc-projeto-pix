"use client";

import Image from "next/image";
import Link from "next/link";
import { User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Tela from "../../../components/Tela";
import { entrarNaSessaoLocal } from "../../../lib/api";
import { obterSessaoLocal, salvarUsuarioLogado } from "../../../lib/session";

export default function Login() {
  const router = useRouter();
  const [id, setId] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState("");

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (entrando) return;
    const sessao = obterSessaoLocal();
    setErro("");
    setEntrando(true);
    try {
      const usuario = await entrarNaSessaoLocal(id.trim());
      if (obterSessaoLocal() !== sessao) return;
      salvarUsuarioLogado(usuario.id);
      router.replace("/tela-principal");
    } catch (error) {
      if (obterSessaoLocal() === sessao) {
        setErro(error instanceof Error ? error.message : "Não foi possível entrar.");
      }
    } finally {
      setEntrando(false);
    }
  }

  return (
    <Tela>
      <div className="flex min-h-screen w-full flex-1 flex-col px-6 py-10">
        <Image src="/bye.png" alt="ByeBank" width={240} height={40} className="mx-auto h-10 w-60 object-contain" />
        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <h1 className="text-3xl font-bold text-slate-900">Bem-vindo ao ByeBank</h1>
          <div className="mt-6 grid h-28 w-28 place-items-center rounded-full bg-slate-200" aria-hidden="true">
            <User className="h-20 w-20 text-slate-500" />
          </div>
        </div>
        <Link href="/login/cadastrar-usuario" className="mt-10 rounded-xl bg-[#4F46E5] py-4 text-center text-sm font-semibold text-white hover:bg-[#4338CA]">
          Criar cadastro
        </Link>
        <details className="mt-5">
          <summary className="cursor-pointer text-center text-sm font-semibold text-indigo-700">Já tenho cadastro</summary>
          <form onSubmit={entrar} className="mt-4 flex flex-col gap-3">
            <label htmlFor="id-usuario" className="text-sm font-semibold text-slate-700">ID do usuário</label>
            <input id="id-usuario" required value={id} onChange={(event) => setId(event.target.value)}
              aria-describedby="ajuda-login"
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800" />
            <p id="ajuda-login" className="text-xs text-slate-600">Use o ID mostrado no perfil.</p>
            {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            <button type="submit" disabled={entrando || !id.trim()}
              className="rounded-xl border border-indigo-200 py-3 text-sm font-semibold text-indigo-700 disabled:opacity-60">
              {entrando ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </details>
      </div>
    </Tela>
  );
}
