import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes, abrirTitulo, abrirNotaItem } from "./acoes.js";
import { registros, seloSituacao, seloOrigem, numeroDarf, chaveFormatada, listaPeriodos, nomeDe } from "./listagem.js";
import { verDarf } from "../../darf_cbs/darf.js";

/*
 * Prévia do pagamento (GET /pagamento_cbs/:id): valores segundo a Receita, o DARF do Maestria ERP e o título a pagar ligados,
 * a composição (notas ou períodos), os candidatos quando "A conferir" e as versões anteriores.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const seTem = (rotulo, v) => (Number(v) ? linha(rotulo, moeda(v)) : "");
const periodoBr = (p) => (/^\d{4}-\d{2}/.test(String(p || "")) ? `${String(p).slice(5, 7)}/${String(p).slice(0, 4)}` : escapar(p || ""));
const LIGACAO = { NUMERO: "pelo número do DARF", COMPARACAO: "pela comparação de período e valor", MANUAL: "manualmente" };

function htmlValores(d) {
    return [
        linha("Arrecadação", dataBr(d.data_arrecadacao) || "—"),
        linha("Número do DARF", `<span class="grid-numero">${escapar(numeroDarf(d.numero_darf) || "—")}</span>`),
        listaPeriodos(d) ? linha("Períodos de apuração", escapar(listaPeriodos(d))) : "",
        d.vencimento ? linha("Vencimento", dataBr(d.vencimento)) : "",
        linha("Principal", moeda(d.principal)), seTem("Multa", d.multa), seTem("Juros", d.juros),
        linha("<strong>Total</strong>", `<strong>${moeda(d.total)}</strong>`),
        d.empresa_nome ? linha("Empresa", escapar(d.empresa_nome)) : "",
        '<p class="small text-muted mb-0 mt-1">Valores segundo a Receita: confira com o contador.</p>',
    ].join("");
}

function htmlLigacao(d) {
    if (!d.ligacao && !d.ligado_em) return "";
    const rotulo = d.ligacao_rotulo || LIGACAO[d.ligacao] || "";
    const como = rotulo.charAt(0).toLowerCase() + rotulo.slice(1);
    return `<p class="small text-muted mb-0">Ligado ${escapar(como)}${d.ligado_por ? ` por ${escapar(d.ligado_por)}` : ""}${d.ligado_em ? ` em ${dataBr(d.ligado_em)}` : ""}.</p>`;
}

function htmlDarf(d) {
    if (d.origem === "RECOLHIDO_POR_CLIENTE") return "";
    if (!d.darf) return `<p class="small text-muted mb-0">${d.situacao === "A_CONFERIR" ? "Mais de um DARF do Maestria ERP pode ser este pagamento: escolha em \"Ligar título ou DARF…\"." : "Nenhum DARF gerado pelo Maestria ERP ligado a este pagamento."}</p>`;
    const x = d.darf;
    return [
        linha("Número no Maestria ERP", `nº ${escapar(x.id)}${x.situacao_rotulo || x.situacao ? ` <span class="badge badge-light border">${escapar(x.situacao_rotulo || x.situacao)}</span>` : ""}`),
        x.tipo === "CONTRIBUINTE" && x.periodo ? linha("Apuração", escapar(x.periodo)) : "",
        x.vencimento ? linha("Vencimento", dataBr(x.vencimento)) : "",
        linha("Total do DARF", moeda(x.total)),
        x.numero && String(x.numero) !== String(d.numero_darf) ? linha("Número do DARF", `<span class="grid-numero">${escapar(numeroDarf(x.numero))}</span>`) : "",
        x.substituido ? '<div class="alert alert-warning small mb-1 mt-1"><i class="fas fa-ban mr-1"></i>Foi pago um DARF que já tinha sido substituído.</div>' : "",
        `<button type="button" class="btn btn-sm btn-outline-secondary mt-1" data-pd-darf="${escapar(x.id)}"><i class="fas fa-file-invoice-dollar mr-1"></i>Abrir o DARF</button>`,
        htmlLigacao(d),
    ].join("");
}

function htmlTitulo(d) {
    if (d.origem === "RECOLHIDO_POR_CLIENTE") return "";
    if (!d.titulo) return `<p class="small text-muted mb-0">Nenhum título do Contas a pagar ligado.${d.darf ? "" : " Use \"Ligar título ou DARF…\" no menu Mais ações."}</p>${d.darf ? "" : htmlLigacao(d)}`;
    const t = d.titulo;
    return [
        linha("Título", `${escapar(t.codigo)}${t.documento ? ` · ${escapar(t.documento)}` : ""}`),
        linha("Valor", moeda(t.valor)), t.vencimento ? linha("Vencimento", dataBr(t.vencimento)) : "",
        linha("Situação", t.pago ? `<span class="badge badge-success">Baixado${t.data_pgto ? ` em ${dataBr(t.data_pgto)}` : ""}</span>${t.valor_pago ? ` ${moeda(t.valor_pago)}` : ""}` : '<span class="badge badge-warning">Em aberto</span>'),
        t.filial ? linha("Empresa", escapar(Number(t.filial) === Number(d.empresa) && d.empresa_nome ? d.empresa_nome : String(t.filial).padStart(2, "0"))) : "",
        `<button type="button" class="btn btn-sm btn-outline-secondary mt-1" data-pd-titulo="${escapar(t.codigo)}"><i class="fas fa-file-invoice mr-1"></i>Abrir o título</button>`,
        d.darf ? "" : htmlLigacao(d),
    ].join("");
}

function htmlItens(d) {
    if (!(d.itens || []).length) return "";
    return d.itens.map((i, n) => {
        const valores = [["principal", i.principal], ["multa", i.multa], ["juros", i.juros]].filter(([, v], k) => k === 0 || Number(v)).map(([r, v]) => `${moeda(v)} <small class="text-muted">${r}</small>`).join(" · ");
        const extras = [];
        if (d.origem === "RECOLHIDO_POR_CLIENTE" && i.receber) {
            extras.push(i.receber.abertos
                ? `<div class="small text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Título a receber em aberto${i.receber.valor ? ` (${moeda(i.receber.valor)})` : ""}${i.receber.desconto ? `, com ${moeda(i.receber.desconto)} de desconto` : ", sem o desconto da CBS recolhida"}</div>`
                : '<div class="small text-success">Título a receber sem pendência</div>');
        }
        if (d.origem === "RECOLHIDO_PELA_EMPRESA" && i.abatido !== undefined && i.abatido !== null) {
            extras.push(`<div class="small ${Number(i.abatido) + 0.05 < Number(i.principal) ? "text-warning" : "text-success"}">Abatido do fornecedor: ${moeda(i.abatido)}</div>`);
        }
        const nota = i.numero_nota ? `Nota ${escapar(i.numero_nota)}` : i.chave ? `<span class="text-monospace small">${escapar(chaveFormatada(i.chave))}</span>` : `Período ${periodoBr(i.periodo)}`;
        return `<div class="border-top py-2">
            <div class="d-flex justify-content-between" style="gap:.5rem"><strong>${nota}</strong><strong class="grid-numero">${moeda(i.total)}</strong></div>
            <div class="grid-subtitulo">${[i.nome ? escapar(i.nome) : "", i.ni ? escapar(i.ni) : "", i.periodo ? `apuração ${periodoBr(i.periodo)}` : "", i.vencimento ? `vencimento ${dataBr(i.vencimento)}` : ""].filter(Boolean).join(" · ")}</div>
            <div class="small">${valores}</div>${extras.join("")}
            ${i.chave && d.origem !== "PAGO_PELA_EMPRESA" ? `<a href="#" class="small text-primary font-weight-bold" data-pd-nota="${n}"><i class="fas fa-file-alt mr-1"></i>${d.origem === "RECOLHIDO_POR_CLIENTE" ? "Ver nos débitos" : "Ver nos créditos"}</a>` : ""}
        </div>`;
    }).join("");
}

const htmlCandidatos = (d) => (d.situacao === "A_CONFERIR" && (d.candidatos_darf || []).length ? `${d.candidatos_darf.map((c) => linha(
    `DARF do Maestria ERP nº ${escapar(c.id)}<br><small class="text-muted">${c.tipo === "ADQUIRENTE" ? "Notas do fornecedor" : `Apuração ${escapar(c.periodo || "")}`} · vencimento ${dataBr(c.vencimento) || "—"}${c.situacao ? ` · ${escapar(c.situacao_rotulo || c.situacao)}` : ""}</small>`,
    moeda(c.total),
)).join("")}<p class="small text-muted mb-0 mt-1">Escolha o certo em "Ligar título ou DARF…" no menu Mais ações.</p>` : "");

const htmlHistorico = (d) => ((d.historico || []).length ? d.historico.map((h) => {
    let itens = h.itens;
    if (typeof itens === "string") { try { itens = JSON.parse(itens); } catch (e) { itens = null; } }
    return linha(`${dataBr(h.gravado_em)}${Array.isArray(itens) ? `<br><small class="text-muted">${itens.length} ite${itens.length === 1 ? "m" : "ns"}</small>` : ""}`, moeda(h.total));
}).join("") + '<p class="small text-muted mb-0 mt-1">Valores que a Receita informou antes da última busca.</p>' : "");

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    const cliente = d.origem === "RECOLHIDO_POR_CLIENTE";
    return {
        titulo: `DARF nº ${escapar(numeroDarf(d.numero_darf) || d.id)}`,
        subtitulo: `${seloSituacao(d)} ${seloOrigem(d)} <span class="ml-1">${escapar(nomeDe(d))}</span>`,
        corpo: [
            (d.avisos || []).map((a) => `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>${escapar(a)}</div>`).join(""),
            bloco("Pagamento segundo a Receita", htmlValores(d)),
            bloco("Candidatos", htmlCandidatos(d)),
            bloco("DARF do Maestria ERP", htmlDarf(d)),
            bloco("Título a pagar", htmlTitulo(d)),
            bloco(cliente ? "Notas recolhidas pelo cliente" : d.origem === "RECOLHIDO_PELA_EMPRESA" ? "Notas do fornecedor" : "Composição", htmlItens(d)),
            bloco("Versões anteriores", htmlHistorico(d)),
        ].join(""),
        rodape: `${d.titulo
            ? `<a ${linkPermitido(`${base()}/financial/payments/view/${encodeURIComponent(d.titulo.codigo)}`, "titulo_pagar")} target="_blank" rel="noopener" class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>Abrir o título</a>`
            : d.darf ? `<button type="button" class="btn btn-primary" data-pd-darf="${escapar(d.darf.id)}"><i class="fas fa-file-invoice-dollar mr-1"></i>Abrir o DARF</button>` : ""}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

export function criarPrevia() {
    const previa = criarPainelDetalhe({
        chave: "pagamentos_cbs",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/pagamento_cbs/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
    $(document).on("click", "[data-pd-darf]", function (e) { e.preventDefault(); verDarf($(this).data("pd-darf")); });
    $(document).on("click", "[data-pd-titulo]", function (e) { e.preventDefault(); abrirTitulo($(this).data("pd-titulo")); });
    $(document).on("click", "[data-pd-nota]", function (e) {
        e.preventDefault();
        const d = registros.get(String(previa.atual()));
        const item = d && d.itens ? d.itens[Number($(this).data("pd-nota"))] : null;
        if (!item) return;
        const aviso = avisoPermissao(d.origem === "RECOLHIDO_POR_CLIENTE" ? "debitos" : "creditos");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
        abrirNotaItem(d, item);
    });
    return previa;
}
