import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirTelaFiltrada, base, condicaoEm, dataBr, escapar, itensMenu as montarItens, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" da locação do Shopping (linha da listagem e prévia): ativar/inativar (706.03), copiar para outra
 * empresa (706.02), abrir o locatário e os boxes, histórico dos boxes e títulos em aberto do locatário. Sem a permissão
 * o item aparece e o clique mostra o aviso (data-aviso-* da .tela); a API confere de novo.
 */

const locacoes = new Map();
let aoMudar = null;

export const configurarAcoes = ({ depoisDeMudar }) => { aoMudar = depoisDeMudar || null; };
export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    locacoes.set(String(r.codigo), { ...(locacoes.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    const semBox = r.boxes_nomes ? {} : { indisponivel: "Esta locação não tem box." };
    return montarItens([
        ["Consultar", [
            ["locatario", "fa-user", "Abrir locatário"],
            ["box", "fa-store-alt", "Abrir box", semBox],
            ["historico", "fa-history", "Histórico dos boxes", semBox],
            ["titulos", "fa-file-invoice-dollar", "Títulos em aberto do locatário"],
        ]],
        ["Ações", [
            ["situacao", r.ativo === "S" ? "fa-toggle-off" : "fa-toggle-on", r.ativo === "S" ? "Inativar locação" : "Ativar locação"],
            ["copiar", "fa-copy", "Copiar para outra empresa"],
        ]],
    ], { atributo: "acao-locacao", codigo: r.codigo });
}

/** Boxes da locação: a grid só traz os nomes; a prévia já tem a lista. */
async function boxesDa(r) {
    if (Array.isArray(r.boxes)) return r.boxes;
    const resultado = await api_requisicao("GET", `/shp_locacao/${encodeURIComponent(r.codigo)}`);
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível carregar os boxes"); return null; }
    lembrar(resultado.dados);
    return resultado.dados.boxes;
}

async function abrirBox(r) {
    const lista = ((await boxesDa(r)) || []).filter((b) => b.excluido !== "S");
    if (!lista.length) return Swal.fire({ icon: "info", title: "Box excluído", text: "O box desta locação não está mais no cadastro." });
    const abrir = (box) => { location.href = `${base()}/realty/properties/view/${encodeURIComponent(box)}`; };
    if (lista.length === 1) return abrir(lista[0].box);
    const resposta = await Swal.fire({
        title: "Qual box?", input: "select", inputOptions: new Map(lista.map((b) => [String(b.box), b.nome])),
        showCancelButton: true, confirmButtonText: "Abrir", cancelButtonText: "Cancelar",
    });
    if (resposta.isConfirmed) abrir(resposta.value);
}

async function historicoDosBoxes(r) {
    const lista = await boxesDa(r);
    if (!lista || !lista.length) return;
    // Todo o período: a tela abre, por padrão, do início do ano até hoje
    abrirTelaFiltrada({
        chave: "historico_boxes", rota: "realty/box_history", filtros: { inicio: "", fim: "" },
        condicao: { op: "OU", itens: lista.map((b) => ({ campo: "box_codigo", operador: "igual", valor: b.box })) },
    });
}

function titulosEmAberto(r) {
    abrirTelaFiltrada({
        chave: "recebimentos", rota: "financial/receipts", condicao: condicaoEm("cliente", r.locatario, r.locatario_nome || `Cliente ${r.locatario}`),
        filtros: { situacao: "pendentes", filial: String(r.filial) },
    });
}

async function mudarSituacao(r) {
    const inativar = r.ativo === "S";
    const confirma = await Swal.fire({
        icon: "question",
        title: inativar ? "Inativar a locação?" : "Ativar a locação?",
        html: `Locação ${escapar(r.numero)} de <b>${escapar(r.locatario_nome)}</b> (${escapar(r.boxes_nomes || "sem box")}).<br><small class="text-muted">${inativar
            ? "Ela deixa de entrar nas próximas ordens de faturamento, e os boxes sem outra locação ativa ficam livres."
            : "Ela volta a entrar nas ordens de faturamento. Os boxes não podem estar em outra locação ativa da mesma empresa."}</small>`,
        showCancelButton: true, confirmButtonText: inativar ? "Inativar" : "Ativar", cancelButtonText: "Cancelar",
    });
    if (!confirma.isConfirmed) return;
    const enviar = (extra = {}) => api_requisicao("PUT", `/shp_locacao/${encodeURIComponent(r.codigo)}/situacao`, { ativo: inativar ? "N" : "S", ...extra });
    let resultado = await enviar();
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar) {
        const { titulos, quantidade } = resultado.dados;
        const linhas = titulos.map((t) => `<tr><td>${escapar(t.documento || t.codigo)}</td><td>${dataBr(t.vencimento)}</td><td class="text-right grid-numero">${moeda(t.valor)}</td></tr>`).join("");
        const segue = await Swal.fire({
            icon: "warning",
            title: quantidade === 1 ? "Há 1 título em aberto" : `Há ${quantidade} títulos em aberto`,
            html: `<p class="text-left">O locatário tem título em aberto desta locação. Ele continua no contas a receber depois de inativar.</p>
                ${linhas ? `<div style="max-height:220px;overflow:auto"><table class="table table-sm mb-0 text-left"><thead><tr><th>Documento</th><th>Vencimento</th><th class="text-right">Valor</th></tr></thead><tbody>${linhas}</tbody></table></div>` : ""}
                ${linhas && quantidade > titulos.length ? `<p class="small text-muted text-left mb-0">Mostrando os ${titulos.length} primeiros.</p>` : ""}`,
            showCancelButton: true, confirmButtonText: "Inativar assim mesmo", cancelButtonText: "Voltar",
        });
        if (!segue.isConfirmed) return;
        resultado = await enviar({ confirmar: "S" });
    }
    if (!resultado.ok) return avisarErroApi(resultado, inativar ? "Não foi possível inativar a locação" : "Não foi possível ativar a locação");
    lembrar(resultado.dados);
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesLocacao() {
    $(document).on("click", "[data-acao-locacao]", function (e) {
        e.preventDefault();
        const r = locacoes.get(String($(this).data("codigo")));
        if (!r) return;
        switch ($(this).data("acao-locacao")) {
            case "locatario": location.href = `${base()}/general/clients/view/${encodeURIComponent(r.locatario)}`; break;
            case "box": abrirBox(r); break;
            case "historico": historicoDosBoxes(r); break;
            case "titulos": titulosEmAberto(r); break;
            case "situacao": mudarSituacao(r); break;
            case "copiar": location.href = `${base()}/realty/shopping_leases/create?copiar=${encodeURIComponent(r.codigo)}`; break;
            default: break;
        }
    });
}
