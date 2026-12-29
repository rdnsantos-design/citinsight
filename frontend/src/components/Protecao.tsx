import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ProtecaoProps {
  /** Nome da parte, como aparece para quem usa. Ex.: "a conversa de cobranças". */
  parte: string;
  /** Quando muda, a parte tenta aparecer de novo. Ex.: o endereço da tela. */
  chave?: string;
  children: React.ReactNode;
}

interface ProtecaoEstado {
  erro: boolean;
  chave: string | undefined;
}

/**
 * Se a parte de dentro falhar, mostra um aviso no lugar dela, e o resto da tela continua no ar.
 * O React só captura erro de exibição em componente de classe.
 */
export class Protecao extends React.Component<ProtecaoProps, ProtecaoEstado> {
  state: ProtecaoEstado = { erro: false, chave: this.props.chave };

  static getDerivedStateFromError(): Partial<ProtecaoEstado> {
    return { erro: true };
  }

  static getDerivedStateFromProps(
    props: ProtecaoProps,
    estado: ProtecaoEstado
  ): Partial<ProtecaoEstado> | null {
    return props.chave === estado.chave ? null : { erro: false, chave: props.chave };
  }

  componentDidCatch(erro: unknown, info: React.ErrorInfo) {
    console.error(`Falha ao mostrar ${this.props.parte}`, erro, info.componentStack);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <section
        role="alert"
        className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold">Não foi possível mostrar {this.props.parte}</p>
            <p className="mt-0.5 text-xs leading-relaxed">
              O que já foi salvo não se perde. Tente de novo ou recarregue a página.
            </p>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => this.setState({ erro: false })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 hover:bg-amber-100 rounded-lg"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Tentar de novo
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 hover:bg-amber-100 rounded-lg"
          >
            Recarregar
          </button>
        </div>
      </section>
    );
  }
}
