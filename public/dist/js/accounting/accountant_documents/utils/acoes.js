import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu as montarItens, escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Ações dos documentos, usadas na listagem, na prévia e na página. A API diz em `pode` o que o lado do usuário (empresa ou
 * contador) pode fazer e confere a permissão: 1077.04 (alterar), 1077.05 (excluir) e 1077.06 (documentos de folha).
 */

export const ROTA = "accounting/accountant_documents";
export const API = "/contador_documento";
export const COR = "#1e1d3f";
const CORES = { VIGENTE: "success", A_VENCER: "warning", VENCIDO: "danger" };
/** Selo da validade; vazio para o documento sem validade. */
export const selo = (r) => (r.validade ? `<span class="badge badge-${CORES[r.situacao] || "secondary"}">${escapar(r.situacao_nome)}</span>` : "");

/** "vence hoje", "vence em 18 dias", "venceu há 6 dias"; vazio quando falta mais do que o prazo do aviso. */
export function vencimento(r) {
    if (r.situacao !== "A_VENCER" && r.situacao !== "VENCIDO") return "";
    const n = Math.abs(r.faltam);
    const dias = `${n} ${n === 1 ? "dia" : "dias"}`;
    return r.faltam === 0 ? "vence hoje" : r.faltam > 0 ? `vence em ${dias}` : `venceu há ${dias}`;
}
export const corValidade = (r) => (r.situacao === "VENCIDO" ? "text-danger" : r.situacao === "A_VENCER" ? "font-weight-bold" : "");

/** Sem a permissão da folha, a categoria continua na lista; escolhida, mostra o caminho e volta para a anterior. */
export function ligarCategoria($campo, opcoes) {
    let anterior = $campo.val();
    $campo.on("change", (e) => {
        const aviso = opcoes.folha ? "" : avisoPermissao("folha");
        if ($campo.val() !== opcoes.restrita || !aviso) { anterior = $campo.val(); return; }
        e.stopImmediatePropagation();
        $campo.val(anterior);
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi", confirmButtonColor: COR });
    });
}

/** Ninguém do outro lado recebeu o aviso: diz o que falta. */
export async function avisarSemDestinatario(dados, lado) {
    if (!dados || dados.avisados !== 0) return;
    await Swal.fire({
        icon: "info", title: "Ninguém foi avisado", confirmButtonColor: COR,
        text: lado === "EMPRESA" ? "O documento foi enviado, mas nenhum contador ativo pode recebê-lo no momento. Confira em Colaboradores as empresas e as permissões dele." : "O documento foi enviado, mas ninguém da empresa pode recebê-lo no momento. Avise a empresa por outro meio.",
    });
}

/** Exclui os documentos (todos ou nenhum). Devolve true quando excluiu. */
export async function excluir(codigos) {
    const varios = codigos.length > 1;
    const d = await Swal.fire({
        icon: "warning", title: varios ? `Excluir os ${codigos.length} documentos selecionados?` : "Excluir o documento?",
        text: "Os arquivos também são apagados e não podem ser recuperados.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#c0392b",
    });
    if (!d.isConfirmed) return false;
    const r = await api_requisicao("DELETE", API, { codigos: codigos.map(Number) });
    if (!r.ok) {
        if (r.status === 409) await Swal.fire({ icon: "warning", title: "Não foi possível excluir", html: String(r.mensagem).split("<br>").map(escapar).join("<br>"), confirmButtonColor: COR });
        else await avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](escapar(r.dados.message));
    return true;
}

export function itensMenu(r) {
    const dono = r.meu_envio ? "" : `Só ${r.lado === "CONTADOR" ? "o contador, que enviou o documento," : "a empresa, que enviou o documento,"} pode fazer isso.`;
    return montarItens([["Documento", [
        ["alterar", "fa-pen", "Alterar ou trocar os arquivos", { indisponivel: r.pode.alterar ? "" : dono }],
        ["excluir", "fa-trash-alt", "Excluir", { indisponivel: r.pode.excluir ? "" : dono }],
    ]]], { atributo: "acao-documento", codigo: r.codigo });
}

/** Liga os itens do menu dentro de `raiz`; registro(codigo) devolve o documento; aoConcluir(excluidos) recarrega. */
export function ligarAcoes(raiz, { registro, aoConcluir }) {
    const acoes = {
        alterar: (r) => { location.href = `${base()}/${ROTA}/edit/${encodeURIComponent(r.codigo)}`; },
        excluir: async (r) => { if (await excluir([r.codigo])) aoConcluir([r.codigo]); },
    };
    $(raiz).on("click", "[data-acao-documento]", function (e) {
        e.preventDefault();
        const r = registro(String($(this).attr("data-codigo")));
        if (r) acoes[$(this).attr("data-acao-documento")](r);
    });
}
