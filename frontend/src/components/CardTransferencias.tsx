import { ArrowUpRight, ArrowDownLeft, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import type { TransferenciaPix } from '../lib/api';
import { rotuloStatusPix } from '../lib/pix';
import StatusPixBadge from './StatusPixBadge';

// Tipagem das propriedades para personalização completa
interface CardTransferenciasProps {
  title: string;          // Ex: "PIX enviado"
  description?: ReactNode;
  amount: number;         // Valor numérico (positivo para entrada, negativo para saída)
  date: string;           // Ex: "Hoje", "Ontem" ou "20/08"
  transferencia: TransferenciaPix;
  type?: 'income' | 'outcome'; // Força a direção se necessário, se não o sinal do amount define
  statusDetail?: string;
  direction?: string;
  neutral?: boolean;
  city?: string | null;
}

export default function CardTransferencias({
  title,
  description,
  amount,
  date,
  transferencia,
  type,
  statusDetail,
  direction,
  neutral = false,
  city,
}: CardTransferenciasProps) {
  // Define se é uma entrada ou saída com base no valor ou propriedade estrita
  const isNegative = type ? type === 'outcome' : amount < 0;
  const detalhe = statusDetail && statusDetail !== rotuloStatusPix(transferencia) ? statusDetail : null;

  // Formata o valor monetário de forma limpa para o padrão brasileiro
  const formatarValor = (valor: number) => {
    const formatado = Math.abs(valor).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${neutral ? '' : isNegative ? '-' : '+'} R$ ${formatado}`;
  };

  return (
    <div className="flex items-center justify-between gap-2 py-4 border-b border-slate-200 last:border-b-0 w-full bg-white">
      
      {/* Lado Esquerdo: Ícone e Informações textuais */}
      <div className="flex min-w-0 items-center gap-3">
        {/* Círculo do Ícone Dinâmico - Cores de fundo e bordas intensificadas */}
        <div 
          className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center border transition-colors ${
            isNegative 
              ? 'bg-red-100 border-red-200' 
              : 'bg-emerald-100 border-emerald-200'
          }`}
        >
          {isNegative ? (
            <ArrowUpRight className="w-5 h-5 text-red-600 stroke-[3]" />
          ) : (
            <ArrowDownLeft className="w-5 h-5 text-emerald-600 stroke-[3]" />
          )}
        </div>

        {/* Textos Principais - Tons de cinza e preto bem profundos */}
        <div className="flex min-w-0 flex-col text-left">
          <span className="text-sm font-black text-slate-900 leading-tight">
            {title}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            {direction && <span className="text-[11px] font-bold uppercase tracking-wide text-slate-700">{direction}</span>}
            <StatusPixBadge transferencia={transferencia} />
            {detalhe && <span className="text-[11px] font-semibold text-slate-700">{detalhe}</span>}
          </span>
          {description && <div className="mt-0.5 break-words text-xs font-medium text-slate-600">{description}</div>}
          {city && (
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              Cidade/UF: {city}
            </span>
          )}
        </div>
      </div>

      {/* Lado Direito: Valor e Data */}
      <div className="flex shrink-0 flex-col items-end text-right">
        {/* Valor - Vermelho escuro para saídas e Verde escuro vibrante para entradas */}
        <span 
          className={`text-sm font-black leading-tight ${
            neutral ? 'text-slate-700' : isNegative ? 'text-red-600' : 'text-emerald-600'
          }`}
        >
          {formatarValor(amount)}
        </span>
        <span className="text-[11px] text-slate-500 font-medium mt-1">
          {date}
        </span>
      </div>

    </div>
  );
}
