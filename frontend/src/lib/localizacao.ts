const CHAVE_LOCALIZACOES = "byebank:localizacaoPix";

type MapaDeLocalizacoes = Record<string, string>;

function lerLocalizacoes(): MapaDeLocalizacoes {
  if (typeof window === "undefined") return {};
  try {
    const armazenado = window.localStorage.getItem(CHAVE_LOCALIZACOES);
    if (!armazenado) return {};
    const dados: unknown = JSON.parse(armazenado);
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return {};
    return Object.fromEntries(
      Object.entries(dados).filter(([, valor]) => typeof valor === "string" && valor.trim()),
    ) as MapaDeLocalizacoes;
  } catch {
    return {};
  }
}

export function salvarLocalizacaoPix(transferenciaId: string, cidade: string) {
  if (typeof window === "undefined" || !transferenciaId) return;
  const localizacoes = lerLocalizacoes();
  const valor = cidade.trim();
  if (valor) {
    localizacoes[transferenciaId] = valor;
  } else {
    delete localizacoes[transferenciaId];
  }
  try {
    window.localStorage.setItem(CHAVE_LOCALIZACOES, JSON.stringify(localizacoes));
  } catch {
    // A localização é apenas um complemento visual da demonstração.
  }
}

export function obterLocalizacaoPix(transferenciaId: string): string | null {
  if (typeof window === "undefined" || !transferenciaId) return null;
  const valor = lerLocalizacoes()[transferenciaId];
  return typeof valor === "string" && valor.trim() ? valor : null;
}
