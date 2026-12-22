import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar, definirCobrancaRegistrada, definirUsaIndice } from "../../receipts/utils/acoes.js";
import { seloBoletoBanco } from "../../cobranca_bancaria/boleto_banco.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grade de Recebimentos > Cobranças (GET /cobranca, colunas escolhidas pelo usuário em GET /grid_preferencia/cobranca).
 * Os títulos vêm no mesmo formato de Contas a receber, então a prévia e o "Mais ações" são os de lá.
 * boleto_banco: situação do boleto registrado pelo Maestria ERP na API do banco (coluna "Boleto no banco" e selo na coluna
 * "Cobrança"); cobranca_registrada: a empresa usa a cobrança registrada (mostra "Registrar no banco" e o grupo do menu).
 */

export const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const data = (d) => {
    const texto = String(d || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) && texto > "1900-01-01" ? texto.split("-").reverse().join("/") : "";
};
export const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

let nomeExibido = "R";
let cobrancaRegistrada = false;
function cliente(t) {
    const c = t.cliente && typeof t.cliente === "object" ? t.cliente : {};
    const razao = textoValido(c.nome) || textoValido(t.cliente_nome);
    const fantasia = textoValido(c.apelido);
    const [principal, outro] = nomeExibido === "F" ? [fantasia, razao] : [razao, fantasia];
    return { titulo: principal || outro || (c.codigo ? `Cliente ${c.codigo}` : "—"), subtitulo: principal && outro && principal !== outro ? outro : "" };
}

const SITUACOES = {
    recebido: ["Recebido", "success"], agrupado: ["Agrupado", "secondary"], perdido: ["Perdido", "dark"], cartorio: ["Em cartório", "danger"],
    caucao: ["Em caução", "info"], vencido: ["Vencido", "danger"], vence_hoje: ["Vence hoje", "warning"], aberto: ["A vencer", "light border"],
};

function selosCobranca(t) {
    const c = t.cobranca || {};
    const selos = [];
    // Boleto da cobrança registrada pelo Maestria ERP: o selo do banco substitui "Sem boleto" e "Registrado no banco"
    const banco = t.boleto_banco && t.boleto_banco.situacao ? seloBoletoBanco(t.boleto_banco, { curto: true }) : "";
    if (!c.com_boleto && !banco) selos.push(['<i class="fas fa-ban mr-1"></i>Sem boleto', "light border", cobrancaRegistrada ? "O boleto ainda não foi gerado (registre no banco ou gere pelo SAX desktop)" : "O boleto ainda não foi gerado (gere pelo SAX desktop)"]);
    else if (c.com_boleto) {
        selos.push([c.boleto_impresso ? "Boleto impresso" : "Boleto não impresso", c.boleto_impresso ? "secondary" : "light border", ""]);
        if (c.em_remessa && !banco) selos.push([c.registrado_api ? "Registrado no banco" : "Em remessa", "info", ""]);
        if (c.email_enviado) selos.push(['<i class="fas fa-envelope mr-1"></i>E-mail', "success", c.data_envio_email ? `Boleto enviado por e-mail em ${data(c.data_envio_email)}` : "Boleto enviado por e-mail"]);
    }
    if (c.duplicata_impressa) selos.push(["Duplicata impressa", "secondary", ""]);
    if (t.data_ultima_cobranca) selos.push([`Cobrado em ${data(t.data_ultima_cobranca)}`, "warning", "Última carta de cobrança ou boleto enviado pela tela"]);
    return `<div class="selos-cobranca">${banco}${banco && selos.length ? " " : ""}${selos.map(([texto, cor, dica]) => `<span class="badge badge-${cor}"${dica ? ` title="${escapar(dica)}"` : ""}>${texto}</span>`).join("")}</div>`;
}

const DESENHOS = {
    cliente: (t) => {
        const c = cliente(t);
        const doc = [t.documento ? `doc. ${t.documento}` : "", t.parcela ? `parcela ${t.parcela}` : "", t.filial && t.filial.codigo ? `empresa ${t.filial.codigo}` : ""].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(c.titulo)}</div><div class="grid-subtitulo">${escapar(doc)}</div>`;
    },
    vencimento: (t) => `<span class="grid-numero${t.situacao === "vencido" ? " text-danger font-weight-bold" : t.situacao === "vence_hoje" ? " text-warning font-weight-bold" : ""}">${data(t.vencimento)}</span>`,
    valor: (t) => `<span class="grid-numero font-weight-bold">${moeda(t.valor)}</span>${Number(t.acrescimo) ? `<div class="grid-subtitulo">+ ${moeda(t.acrescimo)}</div>` : ""}`,
    situacao: (t) => {
        const [texto, cor] = SITUACOES[t.situacao] || SITUACOES.aberto;
        return `<span class="badge badge-${cor}">${texto}</span>`;
    },
    faturamento: (t) => (t.cad_nf ? `<a href="${window.base_url || ""}/financial/billings/view/${t.cad_nf}">NF ${escapar(t.numero_nf || t.cad_nf)}</a>` : '<span class="grid-subtitulo">manual</span>'),
    cobranca: selosCobranca,
    boleto_banco: (t) => `<div class="selos-cobranca">${seloBoletoBanco(t.boleto_banco, { vazio: '<span class="grid-subtitulo" title="Sem boleto registrado pelo Maestria ERP">—</span>' })}</div>`,
    contato: (t) => {
        const c = t.contato || {};
        const fone = String(c.celular || "").replace(/\D/g, "").length >= 10 ? c.celular : "";
        return `${c.email ? `<div class="grid-subtitulo text-truncate" style="max-width:220px" title="${escapar(c.email)}"><i class="fas fa-envelope mr-1"></i>${escapar(c.email)}</div>` : '<div class="grid-subtitulo text-danger">sem e-mail</div>'}`
            + (fone ? `<div class="grid-subtitulo"><i class="fab fa-whatsapp mr-1"></i>${escapar(fone)}</div>` : '<div class="grid-subtitulo text-danger">sem celular</div>');
    },
};
const PRIORIDADE = { cliente: 1, valor: 2, cobranca: 3 };
const DIREITA = new Set(["moeda", "quantidade", "valor"]);

function desenharCelula(c, t) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(t.codigo)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](t);
    return formatarValor(c, t[c.dado] !== undefined ? t[c.dado] : t[`col_${c.coluna}`]);
}

function colunaAcoes(t) {
    return `<div class="btn-group">
        <a href="${window.base_url || ""}/financial/receipts/view/${t.codigo}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(itensMenu(t))}
    </div>`;
}

export function params(getFiltros, extras) {
    const p = { ...extras };
    Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) p[k] = v; });
    if (!p.data_inicial && !p.data_final) delete p.tipo_data;
    return p;
}

/** Grade com as colunas escolhidas. Devolve { tabela, ordenacao, valores } (valores: código -> título). */
export function criarGrade({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-cobranca").html(`
        <table id="datatable-cobranca-lista" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    const valores = new Map();
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "vencimento") + 1 || 1;
    let resumo = { total: 0, valor_total: 0, cobranca_registrada: false };

    const tabela = $("#datatable-cobranca-lista").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, deferLoading: 0,
        pageLength: 50, lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["data", "vencimento"].includes(c.tipo) || c.coluna === "codigo" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "asc" };
            const p = params(getFiltros, {
                offset: dt.start, limit: dt.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "vencimento", ordem: ordem.dir }]),
            });
            api_get("/cobranca/", p)
                .then((r) => {
                    const lista = r && Array.isArray(r.data) ? r.data : [];
                    cobrancaRegistrada = !!(r && r.cobranca_registrada);
                    definirCobrancaRegistrada(cobrancaRegistrada);
                    definirUsaIndice(r && r.usa_indice);
                    resumo = { total: Number(r && r.total) || 0, valor_total: Number(r && r.valor_total) || 0, cobranca_registrada: cobrancaRegistrada };
                    $("#aviso_listagem").toggleClass("d-none", !(r && r.aviso)).text((r && r.aviso) || "");
                    if (r && r.nome_exibido) nomeExibido = r.nome_exibido;
                    lista.forEach((t) => { valores.set(String(t.codigo), t); lembrar(t); });
                    callback({ draw: dt.draw, recordsTotal: resumo.total, recordsFiltered: resumo.total, data: lista.map((t) => [t.codigo, ...colunas.map((c) => desenharCelula(c, t)), colunaAcoes(t)]) });
                })
                .catch((erro) => {
                    callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](erro && /403/.test(String(erro.message)) ? "Você não tem permissão para acessar as cobranças." : "Não foi possível carregar os títulos. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(resumo));
    return { tabela, ordenacao, valores };
}
