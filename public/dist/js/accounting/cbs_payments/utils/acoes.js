import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, escapar, base, moeda, dataBr, janela, falhou } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { verDarf } from "../../darf_cbs/darf.js";
import { numeroDarf } from "./listagem.js";

/*
 * "Mais ações" da linha e da prévia: o DARF do Maestria ERP, o título a pagar, a ligação manual (1063.03, conferida de novo na
 * API), a nota (Débitos de CBS no recolhido por cliente, Créditos de CBS/IBS no recolhido pela empresa) e as telas do
 * mesmo período. A .tela grava os avisos: data-aviso-ligar, -titulo_pagar (115.01), -debitos (1060.01), -creditos (1052.01).
 */

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" });
    return !!aviso;
};
const dois = (n) => String(n).padStart(2, "0");
const ligado = (r) => !!(r.darf_id || r.pagar_id);

/** "MM/AAAA", "AAAA-MM" ou "AAAA-MM-DD" → "AAAA-MM". */
export function periodoIso(p) {
    const t = String(p || "");
    const br = t.match(/^(\d{2})\/(\d{4})$/);
    if (br) return `${br[2]}-${br[1]}`;
    return /^\d{4}-\d{2}/.test(t) ? t.slice(0, 7) : "";
}
const periodosDe = (r) => (Array.isArray(r.periodos) ? r.periodos : String(r.periodos || "").split(/[,;]\s*/)).map(periodoIso).filter(Boolean);
const primeiroPeriodo = (r) => periodosDe(r)[0] || (r.itens && r.itens[0] ? periodoIso(r.itens[0].periodo) : "") || String(r.data_arrecadacao || "").slice(0, 7);
const ultimoDia = (p) => { const [a, m] = p.split("-").map(Number); return `${p}-${dois(new Date(a, m, 0).getDate())}`; };
/** Primeiro dia de alguns meses antes do período (a nota pode ter sido emitida antes do mês da apuração). */
const inicioAntes = (p, meses) => { const [a, m] = p.split("-").map(Number); const d = new Date(a, m - 1 - meses, 1); return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-01`; };

export function menuAcoes(r) {
    const cliente = r.origem === "RECOLHIDO_POR_CLIENTE";
    const daEmpresa = r.origem === "PAGO_PELA_EMPRESA";
    const semNota = daEmpresa ? "O pagamento do saldo do período não é de uma nota." : "";
    const semPeriodo = primeiroPeriodo(r) ? "" : "Pagamento sem período de apuração.";
    return itensMenu([
        ["Pagamento", [
            ["previa", "fa-columns", "Ver prévia"],
            ["darf", "fa-file-invoice-dollar", "Abrir o DARF", { indisponivel: r.darf_id ? "" : "Este pagamento não está ligado a um DARF gerado pelo Maestria ERP." }],
            ["titulo", "fa-file-invoice", "Abrir o título", { permissao: "titulo_pagar", indisponivel: r.pagar_id ? "" : "Este pagamento não está ligado a um título do Contas a pagar." }],
        ]],
        ["Ligação", [
            ["ligar", "fa-link", "Ligar título ou DARF…", { permissao: "ligar", indisponivel: cliente ? "O recolhimento feito por um cliente não tem título a pagar nem DARF da empresa." : ligado(r) ? "O pagamento já está ligado. Desligue antes de ligar a outro título ou DARF." : "" }],
            ["desligar", "fa-unlink", "Desligar", { permissao: "ligar", indisponivel: ligado(r) ? "" : "O pagamento não está ligado a um título nem a um DARF." }],
        ]],
        ["Outras telas", [
            ["nota", "fa-file-alt", cliente ? "Abrir a nota nos débitos" : "Abrir a nota", { permissao: cliente ? "debitos" : "creditos", indisponivel: semNota }],
            ["debitos", "fa-file-invoice-dollar", "Ver os débitos do período", { permissao: "debitos", indisponivel: semPeriodo }],
            ["creditos", "fa-percentage", "Ver os créditos", { permissao: "creditos", indisponivel: semPeriodo }],
        ]],
    ], { atributo: "acao-pagamento", codigo: r.id });
}

/** Detalhe do pagamento (itens, candidatos): o da prévia, se já carregado, ou GET /pagamento_cbs/:id. */
async function detalhe(r) {
    if (Array.isArray(r.itens)) return r;
    const d = await api_requisicao("GET", `/pagamento_cbs/${r.id}`);
    if (!d.ok) { avisarErroApi(d, "Não foi possível carregar o pagamento"); return null; }
    return { ...r, ...d.dados };
}

/** Débitos de CBS filtrados (pelo período e, se houver, pela chave da nota). */
export function abrirDebitos(periodo, chave = "") {
    try {
        sessionStorage.setItem("debitos_cbs_filtros", JSON.stringify({ texto: chave, empresa: "", situacao: "", de: chave ? inicioAntes(periodo, 3) : `${periodo}-01`, ate: ultimoDia(periodo) }));
        sessionStorage.removeItem("debitos_cbs_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/accounting/cbs_debits`;
}

/** Créditos de CBS/IBS filtrados (pelo período e, se houver, pela chave da nota). */
export function abrirCreditos(periodo, chave = "") {
    try {
        sessionStorage.setItem("creditos_ibscbs_filtros", JSON.stringify({ texto: chave, tributo: "CBS", empresa: "", situacao: "", de: chave ? inicioAntes(periodo, 3) : `${periodo}-01`, ate: ultimoDia(periodo) }));
        sessionStorage.removeItem("creditos_ibscbs_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/accounting/ibs_cbs_credits`;
}

/** Abre a nota do item na tela de débitos (recolhido por cliente) ou de créditos (recolhido pela empresa). */
export function abrirNotaItem(r, item) {
    const periodo = periodoIso(item.periodo) || primeiroPeriodo(r);
    if (!periodo) { toastr["info"]("Nota sem período de apuração."); return; }
    if (r.origem === "RECOLHIDO_POR_CLIENTE") abrirDebitos(periodo, item.chave || "");
    else abrirCreditos(periodo, item.chave || "");
}

async function abrirNota(r) {
    const d = await detalhe(r);
    if (!d) return;
    const notas = (d.itens || []).filter((i) => i.chave);
    if (!notas.length) { toastr["info"]("O pagamento não traz a chave de acesso da nota."); return; }
    if (notas.length === 1) { abrirNotaItem(d, notas[0]); return; }
    const $m = janela("Notas do pagamento", `DARF nº ${escapar(numeroDarf(d.numero_darf) || "")}`, "modal-lg");
    $m.find(".modal-body").html(notas.map((i, n) => `<button type="button" class="btn btn-light border btn-block text-left mb-2" data-nota-item="${n}">
        <div class="grid-titulo">${escapar(i.numero_nota ? `Nota ${i.numero_nota}` : i.chave)}</div>
        <div class="grid-subtitulo">${escapar(i.nome || "")}${i.ni ? ` · ${escapar(i.ni)}` : ""} · ${moeda(i.total)}</div></button>`).join(""));
    $m.on("click", "[data-nota-item]", function () { abrirNotaItem(d, notas[Number($(this).data("nota-item"))]); });
}

export function abrirTitulo(codigo) {
    if (negado("titulo_pagar")) return;
    window.open(`${base()}/financial/payments/view/${encodeURIComponent(codigo)}`, "_blank", "noopener");
}

// ---------- Ligação manual ----------

const SELO_DARF = { GERADO: "badge-primary", PAGO: "badge-success", VENCIDO: "badge-danger", SUBSTITUIDO: "badge-secondary" };

const cartaoDarf = (c) => `<button type="button" class="btn btn-light border btn-block text-left mb-2" data-ligar-darf="${escapar(c.id)}">
    <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><span class="grid-titulo">DARF do Maestria ERP nº ${escapar(c.id)}</span>
    <span class="badge ${SELO_DARF[c.situacao] || "badge-light border"} align-self-center">${escapar(c.situacao_rotulo || c.situacao || "")}</span></div>
    <div class="grid-subtitulo">${c.tipo === "ADQUIRENTE" ? "Notas do fornecedor" : `Apuração ${escapar(c.periodo || "")}`} · vencimento ${dataBr(c.vencimento) || "—"} · <strong class="grid-numero">${moeda(c.total)}</strong></div>
    ${c.situacao === "SUBSTITUIDO" ? '<div class="small text-warning">Este DARF foi substituído.</div>' : ""}</button>`;

const cartaoTitulo = (t) => `<button type="button" class="btn btn-light border btn-block text-left mb-2" data-ligar-titulo="${escapar(t.codigo)}">
    <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem"><span class="grid-titulo">Título ${escapar(t.codigo)}${t.documento ? ` · ${escapar(t.documento)}` : ""}</span>
    ${t.pago ? `<span class="badge badge-success align-self-center">Baixado${t.data_pgto ? ` em ${dataBr(t.data_pgto)}` : ""}</span>` : '<span class="badge badge-warning align-self-center">Em aberto</span>'}</div>
    <div class="grid-subtitulo">${t.fornecedor ? `${escapar(t.fornecedor)} · ` : ""}vencimento ${dataBr(t.vencimento) || "—"} · <strong class="grid-numero">${moeda(t.valor)}</strong>${t.filial ? ` · empresa ${escapar(t.filial)}` : ""}${t.historico ? ` · ${escapar(t.historico)}` : ""}</div></button>`;

/** Janela da ligação manual: DARFs candidatos e títulos sugeridos. Devolve uma promessa resolvida com true se ligou. */
async function ligar(r) {
    if (negado("ligar")) return false;
    const d = await detalhe(r);
    if (!d) return false;
    const $m = janela("Ligar o pagamento", `DARF nº ${escapar(numeroDarf(d.numero_darf) || "")} · arrecadado em ${dataBr(d.data_arrecadacao) || "—"} · ${moeda(d.total)}`, "modal-lg");
    const titulos = await api_requisicao("GET", `/pagamento_cbs/${d.id}/titulos`);
    if (!titulos.ok) { falhou($m, titulos); return false; }
    const listaTitulos = Array.isArray(titulos.dados) ? titulos.dados : (titulos.dados && titulos.dados.data) || [];
    const candidatos = d.candidatos_darf || [];
    $m.find(".modal-body").html(`
        <p class="small text-muted">Escolha o DARF gerado pelo Maestria ERP ou o título do Contas a pagar que corresponde a este pagamento. A ligação não baixa o título: a baixa continua no Contas a pagar.</p>
        <h6 class="mt-2">DARFs do Maestria ERP que podem ser este pagamento</h6>
        ${candidatos.length ? candidatos.map(cartaoDarf).join("") : '<p class="text-muted small">Nenhum DARF do Maestria ERP com o mesmo tipo, período e valor.</p>'}
        <h6 class="mt-3">Títulos sugeridos do Contas a pagar</h6>
        <p class="small text-muted mb-2">Do fornecedor da Receita nos parâmetros, com valor até R$ 1,00 de diferença e vencimento até 45 dias antes ou depois, ainda não ligados.</p>
        ${listaTitulos.length ? listaTitulos.map(cartaoTitulo).join("") : '<p class="text-muted small mb-0">Nenhum título sugerido.</p>'}`);
    return new Promise((resolve) => {
        let ligou = false;
        $m.on("hidden.bs.modal", () => resolve(ligou));
        $m.on("click", "[data-ligar-darf], [data-ligar-titulo]", async function () {
            const darf = $(this).data("ligar-darf");
            const titulo = $(this).data("ligar-titulo");
            const alvo = darf !== undefined ? `o DARF do Maestria ERP nº ${darf}` : `o título ${titulo}`;
            const c = await Swal.fire({
                icon: "question", title: "Ligar o pagamento?", html: `O pagamento do DARF nº ${escapar(numeroDarf(d.numero_darf) || "")} será ligado a ${escapar(alvo)}.${darf !== undefined ? '<p class="small text-muted mt-2 mb-0">O DARF do Maestria ERP passa a "Pago", com a data de arrecadação e o número da Receita.</p>' : ""}`,
                showCancelButton: true, confirmButtonText: "Ligar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
            });
            if (!c.isConfirmed) return;
            const resposta = await api_requisicao("POST", `/pagamento_cbs/${d.id}/ligar`, darf !== undefined ? { darf: Number(darf) } : { titulo: Number(titulo) });
            if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível ligar o pagamento"); return; }
            toastr["success"]((resposta.dados && resposta.dados.message) || "Pagamento ligado.");
            ligou = true;
            $m.modal("hide");
        });
    });
}

async function desligar(r) {
    if (negado("ligar")) return false;
    const alvo = [r.darf_id ? `do DARF do Maestria ERP nº ${r.darf_id}` : "", r.pagar_id ? `do título ${r.pagar_id}` : ""].filter(Boolean).join(" e ");
    const c = await Swal.fire({
        icon: "warning", title: "Desligar o pagamento?", html: `O pagamento do DARF nº ${escapar(numeroDarf(r.numero_darf) || "")} deixa de estar ligado ${escapar(alvo)}.<p class="small text-muted mt-2 mb-0">O DARF do Maestria ERP volta a "Gerado" ou "Vencido", se não houver outro pagamento ligado a ele, e não é ligado sozinho de novo a este pagamento. O título não muda.</p>`,
        showCancelButton: true, confirmButtonText: "Desligar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return false;
    const resposta = await api_requisicao("POST", `/pagamento_cbs/${r.id}/desligar`, {});
    if (!resposta.ok) { avisarErroApi(resposta, "Não foi possível desligar o pagamento"); return false; }
    toastr["success"]((resposta.dados && resposta.dados.message) || "Pagamento desligado.");
    return true;
}

export function ligarAcoes({ registro, abrirPrevia, aoConcluir }) {
    $(document).on("click", "[data-acao-pagamento]", async function (e) {
        e.preventDefault();
        const id = String($(this).data("codigo"));
        const r = registro(id);
        if (!r) return;
        switch ($(this).data("acao-pagamento")) {
            case "previa": abrirPrevia(id); return;
            case "darf": verDarf(r.darf_id); return;
            case "titulo": abrirTitulo(r.pagar_id); return;
            case "ligar": if (await ligar(r)) aoConcluir(); return;
            case "desligar": if (await desligar(r)) aoConcluir(); return;
            case "nota": abrirNota(r); return;
            case "debitos": abrirDebitos(primeiroPeriodo(r)); return;
            case "creditos": abrirCreditos(primeiroPeriodo(r)); return;
            default:
        }
    });
}
