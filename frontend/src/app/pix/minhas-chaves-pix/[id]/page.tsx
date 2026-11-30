"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Card from "../../../../components/Card";
import SmartphoneHeader from "../../../../components/SmartphoneHeader";
import Tela from "../../../../components/Tela";
import { ApiError, atualizarChavePix, listarChavesPixDaConta, type ChavePixResponse, type Conta, type TipoChavePix } from "../../../../lib/api";
import { formatarDataPix, ROTULOS_TIPO_CHAVE_PIX, rotuloConta } from "../../../../lib/pix";
import { obterSessaoLocal, type SessaoLocal } from "../../../../lib/session";
import { useDadosDaSessao } from "../../../../lib/use-dados-da-sessao";

interface ResultadoChave {
  conta: Conta;
  chave: ChavePixResponse | null;
  erro: string | null;
}

const carregando = <p role="status" className="text-sm text-slate-600">Carregando detalhes da chave PIX...</p>;

export default function DetalhesChavePix() {
  return (
    <Tela>
      <SmartphoneHeader title="Detalhes da chave PIX" backToUrl="/pix/minhas-chaves-pix" />
      <Suspense fallback={carregando}>
        <ChaveSelecionada />
      </Suspense>
    </Tela>
  );
}

function ChaveSelecionada() {
  const { id } = useParams<{ id: string }>();
  const contaId = useSearchParams().get("contaId");
  return <ConsultaDaChave key={`${id}:${contaId ?? ""}`} id={id} contaId={contaId} />;
}

function ConsultaDaChave({ id, contaId }: { id: string; contaId: string | null }) {
  const { sessao, dados, erro: erroSessao, recarregar } = useDadosDaSessao();
  const conta = dados?.contas.find((item) => item.id === contaId && item.usuarioId === dados.usuario.id);
  const [resultado, setResultado] = useState<ResultadoChave | null>(null);

  useEffect(() => {
    if (!conta || obterSessaoLocal() !== sessao) return;
    let ativo = true;
    const sessaoValida = () => ativo && obterSessaoLocal() === sessao;

    async function consultar(contaConsultada: Conta) {
      try {
        const chaves = await listarChavesPixDaConta(contaConsultada.id);
        if (!sessaoValida()) return;
        const chave = chaves.find((item) => item.id === id && item.contaId === contaConsultada.id) ?? null;
        setResultado({ conta: contaConsultada, chave, erro: null });
      } catch (error) {
        if (!sessaoValida()) return;
        const mensagem = error instanceof Error ? error.message : "Não foi possível consultar a chave PIX.";
        setResultado({ conta: contaConsultada, chave: null, erro: mensagem });
      }
    }

    void consultar(conta);
    return () => { ativo = false; };
  }, [conta, id, sessao]);

  const atual = resultado?.conta === conta ? resultado : null;
  const erro = erroSessao ?? atual?.erro;

  if (erro) {
    return (
      <div className="flex flex-col gap-2">
        <p role="alert" className="text-sm text-red-600">{erro}</p>
        <button type="button" className="text-sm font-semibold text-indigo-700" onClick={recarregar}>
          Tentar novamente
        </button>
      </div>
    );
  }
  if (dados && !conta) {
    return <p role="status" className="text-sm text-slate-600">Selecione uma chave vinculada a uma conta da sua sessão na lista de chaves PIX.</p>;
  }
  if (!atual) return carregando;

  const { chave } = atual;
  if (!chave) return <p role="status" className="text-sm text-slate-600">Chave PIX não encontrada nesta conta.</p>;

  return (
    <DetalhesDaChave key={sessao.versao} chave={chave} conta={atual.conta} sessao={sessao}
      aoSalvar={(editada) => setResultado({ ...atual, chave: editada })} />
  );
}

function DetalhesDaChave({ chave, conta, sessao, aoSalvar }: {
  chave: ChavePixResponse;
  conta: Conta;
  sessao: SessaoLocal;
  aoSalvar: (chave: ChavePixResponse) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [tipo, setTipo] = useState(chave.tipo);
  const [valor, setValor] = useState(chave.valor);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [salva, setSalva] = useState(false);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando || obterSessaoLocal() !== sessao) return;
    setErro("");
    setSalvando(true);
    try {
      const resposta = await atualizarChavePix(chave.id, { tipo, valor: valor.trim() });
      if (obterSessaoLocal() !== sessao) return;
      aoSalvar(resposta);
      setEditando(false);
      setSalva(true);
    } catch (error) {
      if (obterSessaoLocal() === sessao) {
        setErro(error instanceof ApiError
          ? Object.values(error.campos)[0] ?? error.message
          : "Não foi possível salvar a chave PIX.");
      }
    } finally {
      if (obterSessaoLocal() === sessao) setSalvando(false);
    }
  }

  const estiloCampo = "rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800";

  return (
    <Card>
      <dl className="space-y-4 text-sm text-slate-700">
        <div>
          <dt className="text-slate-500">Tipo de chave</dt>
          <dd className="font-semibold">{ROTULOS_TIPO_CHAVE_PIX[chave.tipo]}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Chave PIX</dt>
          <dd className="break-all font-semibold">{chave.valor}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Conta vinculada</dt>
          <dd className="font-semibold">{rotuloConta(conta)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Data de cadastro</dt>
          <dd className="font-semibold"><time dateTime={chave.criadaEm}>{formatarDataPix(chave.criadaEm)}</time></dd>
        </div>
      </dl>
      {salva && <p role="status" className="text-sm text-emerald-700">Chave PIX atualizada.</p>}
      {editando ? (
        <form onSubmit={salvar}>
          <fieldset disabled={salvando} className="flex flex-col gap-3">
            <label htmlFor="tipo-chave-pix" className="text-sm font-semibold text-slate-700">Tipo da chave</label>
            <select id="tipo-chave-pix" value={tipo} className={estiloCampo} onChange={(event) => {
              const novoTipo = event.target.value as TipoChavePix;
              setTipo(novoTipo);
              setValor(novoTipo === chave.tipo ? chave.valor : "");
            }}>
              {Object.entries(ROTULOS_TIPO_CHAVE_PIX)
                .filter(([opcao]) => opcao !== "ALEATORIA" || chave.tipo === opcao)
                .map(([opcao, rotulo]) => <option key={opcao} value={opcao}>{rotulo}</option>)}
            </select>
            <label htmlFor="valor-chave-pix" className="text-sm font-semibold text-slate-700">Valor da chave</label>
            <input id="valor-chave-pix" value={valor} className={estiloCampo} required readOnly={tipo === "ALEATORIA"}
              onChange={(event) => setValor(event.target.value)} />
            {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
            <button type="submit" disabled={!valor.trim()} className="rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white disabled:opacity-60">
              {salvando ? "Salvando..." : "Salvar chave PIX"}
            </button>
            <button type="button" className="text-sm font-semibold text-slate-700" onClick={() => setEditando(false)}>Cancelar</button>
          </fieldset>
        </form>
      ) : (
        <button type="button" className="rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white" onClick={() => {
          setTipo(chave.tipo);
          setValor(chave.valor);
          setErro("");
          setSalva(false);
          setEditando(true);
        }}>Editar</button>
      )}
    </Card>
  );
}
