import type { TransferenciaPix } from "../lib/api";
import { rotuloStatusPix } from "../lib/pix";

const CLASSES_POR_STATUS: Record<TransferenciaPix["status"], string> = {
  CONCLUIDA: "border-emerald-200 bg-emerald-100 text-emerald-950",
  PENDENTE: "border-amber-300 bg-amber-100 text-amber-950",
  CANCELADA: "border-rose-300 bg-rose-100 text-rose-950",
  SUSPEITA: "border-orange-300 bg-orange-100 text-orange-950",
  ESTORNADA: "border-violet-300 bg-violet-100 text-violet-950",
  FALHOU: "border-slate-300 bg-slate-200 text-slate-900",
};

export default function StatusPixBadge({ transferencia }: { transferencia: TransferenciaPix }) {
  const agendado = transferencia.status === "PENDENTE" && Boolean(transferencia.dataAgendamento);
  const classes = agendado
    ? "border-sky-300 bg-sky-100 text-sky-950"
    : CLASSES_POR_STATUS[transferencia.status];

  return (
    <span className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${classes}`}>
      {rotuloStatusPix(transferencia)}
    </span>
  );
}
