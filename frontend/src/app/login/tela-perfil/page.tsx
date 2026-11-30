"use client"

import Card from '../../../components/Card'
import Tela from '../../../components/Tela'
import SmartphoneHeader from '../../../components/SmartphoneHeader'
import Input from '../../../components/Input'
import BotaoGrande from '../../../components/BotaoGrande'
import { User, Mail, Phone, CreditCard, Landmark, Hash, Wallet, AlertCircle, CheckCircle2, Camera } from 'lucide-react'
import { Suspense, useState, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { atualizarConta, atualizarUsuario, definirLimiteDiario, definirNotificacao, desativarUsuario, type Conta, type UsuarioResponse } from '../../../lib/api'
import { limparUsuarioLogado, obterSessaoLocal, type SessaoLocal } from '../../../lib/session'
import { useDadosDaSessao } from '../../../lib/use-dados-da-sessao'

const formatarMoeda = (valor: number) =>
  valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function CampoLeitura({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <dl className="flex flex-col gap-1 rounded-xl bg-slate-50 px-4 py-3 text-sm">
      <dt className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold text-slate-700">
        {label}
        <span className="text-xs font-normal text-slate-600">Somente leitura</span>
      </dt>
      <dd className="flex items-center gap-2 text-slate-700">
        <span aria-hidden="true" className="shrink-0 text-slate-500">{icon}</span>
        <span className="min-w-0 break-words">{value}</span>
      </dd>
    </dl>
  )
}

export default function PerfilPage() {
  return (
    <Suspense fallback={<Tela><p role="status">Carregando dados...</p></Tela>}>
      <PerfilComContaSelecionada />
    </Suspense>
  )
}

function PerfilComContaSelecionada() {
  const contaSelecionadaId = useSearchParams().get('contaId')
  const { sessao, dados, erro, recarregar } = useDadosDaSessao()
  const contaSelecionada = dados?.contas.find((conta) => conta.usuarioId === dados.usuario.id
    && (contaSelecionadaId === null || conta.id === contaSelecionadaId)) ?? null

  return (
    <Tela>
      <SmartphoneHeader title="Editar conta" backToUrl="/tela-principal" />
      <div className="flex flex-col gap-5">
        <div className="relative w-20 h-20 mx-auto mt-4 rounded-full bg-indigo-50 flex items-center justify-center" aria-hidden="true">
          <User className="w-10 h-10 text-indigo-500" />
          <Camera className="absolute bottom-0 right-0 w-6 h-6 p-1 rounded-full bg-white text-slate-400" />
        </div>
        {erro && <>
          <p role="alert" className="flex items-start gap-2 text-sm text-red-600"><AlertCircle className="w-5 h-5 shrink-0" />{erro}</p>
          <BotaoGrande text="Tentar novamente" onClick={recarregar} />
        </>}
        {!dados && !erro && <p role="status" className="text-sm text-slate-500">Carregando dados...</p>}
        {dados && <EditarConta
          key={JSON.stringify([sessao.versao, contaSelecionadaId])}
          sessao={sessao}
          usuario={dados.usuario}
          contaInicial={contaSelecionada}
          contaSelecionadaId={contaSelecionadaId}
        />}
      </div>
    </Tela>
  )
}

function EditarConta({ sessao, usuario, contaInicial, contaSelecionadaId }: {
  sessao: SessaoLocal
  usuario: UsuarioResponse
  contaInicial: Conta | null
  contaSelecionadaId: string | null
}) {
  const router = useRouter()
  const [name, setName] = useState(usuario.nomeCompleto)
  const [email, setEmail] = useState(usuario.email)
  const [telefone, setTelefone] = useState(usuario.telefone)
  const [conta, setConta] = useState(contaInicial)
  const [agencia, setAgencia] = useState(contaInicial?.agencia ?? '')
  const [limite, setLimite] = useState(contaInicial ? formatarMoeda(contaInicial.limiteDiario) : '')
  const [notificacao, setNotificacao] = useState(contaInicial?.notificacao ?? null)
  const [salvando, setSalvando] = useState(false)
  const [desativando, setDesativando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const ocupado = salvando || desativando

  function sair() {
    if (obterSessaoLocal() === sessao && limparUsuarioLogado(usuario.id)) {
      router.replace('/login/tela-login')
    }
  }

  async function desativar() {
    if (ocupado || obterSessaoLocal() !== sessao) return
    if (!window.confirm('Você vai sair e não poderá entrar novamente. Suas contas bancárias, chaves PIX e transferências serão mantidas.')) return
    setDesativando(true)
    setErro('')
    setSucesso('')
    try {
      await desativarUsuario(usuario.id)
      sair()
    } catch (error) {
      if (obterSessaoLocal() === sessao) {
        setErro(error instanceof Error ? error.message : 'Não foi possível desativar sua conta.')
      }
    } finally {
      if (obterSessaoLocal() === sessao) setDesativando(false)
    }
  }

  const handleLimiteChange = (valor: string) => {
    const digitos = valor.replace(/\D/g, '')
    setLimite(digitos ? formatarMoeda(Number(digitos) / 100) : '')
  }

  const handleSalvar = async () => {
    const sessaoValida = () => obterSessaoLocal() === sessao
    if (usuario.id !== sessao.usuarioId || ocupado || !sessaoValida()) return
    setErro('')
    setSucesso('')
    const nomeNormalizado = name.trim()
    const emailNormalizado = email.trim()
    const telefoneNumerico = telefone.replace(/\D/g, '')
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
    if (!nomeNormalizado || nomeNormalizado.length > 150) {
      setErro('Informe um nome válido com até 150 caracteres.')
      return
    }
    if (!emailValido) {
      setErro('Informe um e-mail válido.')
      return
    }
    if (telefoneNumerico.length !== 10 && telefoneNumerico.length !== 11) {
      setErro('Informe um telefone válido com DDD.')
      return
    }

    const digitosLimite = limite.replace(/\D/g, '')
    const limiteNumerico = Number(digitosLimite) / 100
    if (conta && (!digitosLimite || !Number.isFinite(limiteNumerico) || limiteNumerico < 0)) {
      setErro('Informe um limite diário válido.')
      return
    }
    if (conta && !/^\d{1,10}$/.test(agencia)) {
      setErro('Informe uma agência válida.')
      return
    }
    if (conta && notificacao !== null && notificacao !== 'EMAIL' && notificacao !== 'SMS') {
      setErro('Selecione um canal de notificação válido.')
      return
    }

    setSalvando(true)
    let algumaAlteracaoSalva = false
    try {
      const atualizado = await atualizarUsuario(usuario.id, {
        nomeCompleto: nomeNormalizado,
        email: emailNormalizado,
        telefone,
      })
      if (!sessaoValida()) return
      algumaAlteracaoSalva = true
      setName(atualizado.nomeCompleto)
      setEmail(atualizado.email)
      setTelefone(atualizado.telefone)
      if (conta) {
        const contaId = conta.id
        await atualizarConta(contaId, { agencia })
        if (!sessaoValida()) return
        await definirLimiteDiario(contaId, limiteNumerico)
        if (!sessaoValida()) return
        const atualizada = await definirNotificacao(contaId, notificacao)
        if (!sessaoValida()) return
        setConta(atualizada)
        setAgencia(atualizada.agencia)
        setLimite(formatarMoeda(atualizada.limiteDiario))
        setNotificacao(atualizada.notificacao)
      }
      setSucesso('Alterações salvas com sucesso.')
    } catch (error) {
      if (!sessaoValida()) return
      const mensagem = error instanceof Error ? error.message : 'Não foi possível salvar as alterações.'
      setErro(algumaAlteracaoSalva ? `Parte das alterações foi salva. ${mensagem} Tente salvar novamente.` : mensagem)
    } finally {
      if (sessaoValida()) setSalvando(false)
    }
  }

  const { tipoDocumento, documento } = usuario
  const icone = 'w-5 h-5 stroke-[1.8]'
  const mensagemSemConta = contaSelecionadaId !== null ? 'A conta solicitada não está disponível neste perfil.'
    : 'Você ainda não possui conta bancária.'

  return (
    <>
      {erro && <p role="alert" className="flex items-start gap-2 text-sm text-red-600"><AlertCircle className="w-5 h-5 shrink-0" />{erro}</p>}
      {sucesso && <p role="status" className="flex items-start gap-2 text-sm text-emerald-600"><CheckCircle2 className="w-5 h-5 shrink-0" />{sucesso}</p>}

      <fieldset disabled={ocupado} className="min-w-0 flex flex-col gap-5" onChange={() => setSucesso('')}>
        <Card>
          <h2 className="text-lg font-semibold text-slate-800">Dados pessoais</h2>
          <Input label="Nome completo" placeholder="Nome completo" icon={<User className={icone} />} value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="E-mail" placeholder="seu@email.com" type="email" icon={<Mail className={icone} />} value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Telefone" placeholder="(00) 00000-0000" type="tel" icon={<Phone className={icone} />} value={telefone} onChange={(e) => setTelefone(e.target.value)} />
          <CampoLeitura label={tipoDocumento} value={documento} icon={<CreditCard className={icone} />} />
          <CampoLeitura label="ID do usuário" value={usuario.id} icon={<Hash className={icone} />} />
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-800">Dados da conta</h2>
          {conta ? <>
            <Input label="Agência" placeholder="Agência" icon={<Landmark className={icone} />} value={agencia} onChange={(e) => setAgencia(e.target.value.replace(/\D/g, '').slice(0, 10))} />
            <CampoLeitura label="Número da conta" value={conta.numero} icon={<Hash className={icone} />} />
            <CampoLeitura label="Titular" value={conta.nomeTitular} icon={<User className={icone} />} />
            <CampoLeitura label="Tipo de conta" value={conta.tipoConta === 'CORRENTE' ? 'Conta Corrente' : 'Conta Poupança'} icon={<Landmark className={icone} />} />
            <Input label="Limite diário" placeholder="R$ 0,00" icon={<Wallet className={icone} />} value={limite} onChange={(e) => handleLimiteChange(e.target.value)} />
            <fieldset className="flex gap-3">
              <legend className="text-sm font-medium text-slate-600 mb-2">Habilitar notificações por:</legend>
              {(['EMAIL', 'SMS'] as const).map((canal) => (
                <label key={canal} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm cursor-pointer ${notificacao === canal ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5] font-semibold' : 'border-gray-200 text-slate-700'}`}>
                  <input type="radio" name="notificacao" value={canal} checked={notificacao === canal} onChange={() => setNotificacao(canal)} className="accent-[#4F46E5]" />
                  {canal === 'EMAIL' ? 'E-mail' : 'SMS'}
                </label>
              ))}
            </fieldset>
            <CampoLeitura label="Status" value={conta.status === 'ATIVA' ? 'Ativa' : 'Bloqueada'} icon={conta.status === 'ATIVA' ? <CheckCircle2 className={icone} /> : <AlertCircle className={icone} />} />
          </> : <p className="text-sm text-slate-500">{mensagemSemConta}</p>}
        </Card>
      </fieldset>

      <BotaoGrande text="Salvar alterações" bgClass="bg-[#4F46E5] hover:bg-[#4338CA]" textClass="text-white font-semibold" widthClass="w-full" disabled={ocupado} isLoading={salvando} onClick={handleSalvar} />
      {conta?.status === 'BLOQUEADA' && <BotaoGrande
        text="Desbloquear conta"
        bgClass="bg-amber-500 hover:bg-amber-600"
        textClass="text-white font-semibold"
        widthClass="w-full"
        disabled={ocupado}
        onClick={() => {
          if (obterSessaoLocal() === sessao) router.push(`/conta/desbloquear-conta?contaId=${encodeURIComponent(conta.id)}`)
        }}
      />}
      <BotaoGrande text="Excluir conta bancária" bgClass="bg-red-500 hover:bg-red-600" textClass="text-white font-semibold" widthClass="w-full" disabled={ocupado || !conta} onClick={() => {
        if (conta && obterSessaoLocal() === sessao) router.push(`/login/tela-remover-conta?contaId=${encodeURIComponent(conta.id)}`)
      }} />
      <BotaoGrande text="Sair" bgClass="bg-white" borderClass="border border-slate-200" textClass="text-slate-700 font-semibold" disabled={ocupado} onClick={sair} />
      <BotaoGrande text="Desativar meu cadastro" bgClass="bg-white" borderClass="border border-red-200" textClass="text-red-700 font-semibold"
        disabled={ocupado} isLoading={desativando} onClick={() => void desativar()} />
    </>
  )
}
