import { ReactNode } from 'react';

interface InputProps {
  id?: string;
  label: string;
  placeholder: string;
  icon: ReactNode;
  type?: string;
  value: string; // Adicionado de volta
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void; // Adicionado de volta
}

export default function Input({
  id,
  label,
  placeholder,
  icon,
  type = 'text',
  value,
  onChange,
}: InputProps) {
  return (
    <div className="flex flex-col gap-2 w-full font-sans">
      <label htmlFor={id} className="text-sm font-semibold text-slate-700">{label}</label>
      <div className="relative flex items-center">
        <div className="absolute left-4 text-slate-400 flex items-center justify-center">
          {icon}
        </div>
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          value={value} // Controla o texto
          onChange={onChange} // Captura a digitação
          className="w-full pl-12 pr-4 py-3.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:border-[#4F46E5] text-slate-800 transition-colors"
        />
      </div>
    </div>
  );
}
