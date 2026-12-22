import { abrirBusca } from "../helpers/modal_busca.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { avisoPermissao } from "../helpers/permissao.js";
import { escapar } from "../helpers/acoes_registro.js";

/* Peças pequenas usadas por mais de uma tela da Editora. */

export const COR_CONFIRMAR = "#1e1d3f";
export const COR_PERIGO = "#dc2626";

/** Data de hoje e outras do mês corrente (fuso do navegador) no formato dos campos de data. */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hoje = () => iso(new Date());
export const inicioDoMes = () => `${hoje().slice(0, 8)}01`;
/** Primeiro e último dia do mês anterior. */
export function mesAnterior() {
    const agora = new Date();
    return { inicio: iso(new Date(agora.getFullYear(), agora.getMonth() - 1, 1)), fim: iso(new Date(agora.getFullYear(), agora.getMonth(), 0)) };
}

export const contar = (n, um, varios) => `${Number(n || 0).toLocaleString("pt-BR")} ${Number(n) === 1 ? um : varios}`;
export const percentual = (v) => `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
export const selo = (texto, cor) => `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
export const opcoesDe = (lista, valor = "codigo", texto = "nome") => (lista || []).map((x) => new Option(x[texto], x[valor]));

/**
 * Função de busca (campoDeBusca, helpers/mala_direta/filtros.js) a partir de uma configuração do modal de busca.
 * `chave`: campo do registro que é o código dele, quando não é "codigo".
 */
export const buscaDe = (config, chave = "codigo") => ({ aoSelecionar, aoLimpar, temValor }) => abrirBusca({
    ...(typeof config === "function" ? config() : config), aoSelecionar: (r) => aoSelecionar({ ...r, codigo: r[chave] }), aoLimpar, temValor,
});

export function semPermissao(acao) {
    const aviso = avisoPermissao(acao);
    if (aviso) Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return !!aviso;
}

/** Pergunta e, confirmando, chama a API e avisa o resultado. Devolve a resposta quando deu certo. */
export async function confirmarEGravar({ titulo, html, botao, perigo = false, metodo, rota, corpo = null, falha }) {
    const r = await Swal.fire({
        icon: perigo ? "warning" : "question", title: titulo, html, showCancelButton: true, confirmButtonText: botao, confirmButtonColor: perigo ? COR_PERIGO : COR_CONFIRMAR,
        cancelButtonText: "Voltar", focusCancel: perigo,
    });
    if (!r.isConfirmed) return null;
    const resposta = await api_requisicao(metodo, rota, corpo);
    if (!resposta.ok) {
        avisarErroApi(resposta, falha);
        return null;
    }
    toastr["success"](resposta.mensagem || "Feito.", "Sucesso");
    return resposta;
}
