import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, cartao } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBaixa, estornarBaixa } from "../../baixa/baixa_titulos.js";
import { abrirAgrupamento, cancelarAgrupamento } from "../../title_grouping/acoes.js";
import { abrirRateio } from "../../rateio/rateio.js";
import { recalcularRateio } from "./rateio_recalculo.js";
import { gerarContabilidade } from "../../baixa/lote_contabil.js";
import { recursos } from "../../baixa/recursos.js";
import { itensSituacao, ehSituacao, abrirSituacao } from "../../titulos_situacoes.js";
import { itensCorrecao, ehCorrecao, abrirCorrecao } from "../../titulos_correcao.js";
import { abrirAnexosRegistro } from "../../../helpers/anexos_registro.js";
import { baixarArquivo } from "../../../helpers/baixar_arquivo.js";
import { ITEM_TAREFA, abrirTarefa } from "../../titulos_tarefas.js";
import { abrirAlcada } from "./alcada.js";
import { abrirEnviosBanco, avisarSeNoBanco } from "./banco.js";

/*
 * Menu "Mais ações" do título a pagar (linha da grid e prévia), com as ações do menu da consulta de pagamentos do
 * SAX desktop: detalhes da baixa, agrupamento (origem/destino), rateio (e recálculo dele), contabilidade, históricos, faturamento de origem, aprovar,
 * duplicar, recibo, anexos, aceite e perdido (../../titulos_situacoes.js) e tarefa (../../titulos_tarefas.js). Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela).
 */

const titulos = new Map();
export function lembrar(t) {
    if (!t || t.codigo === undefined) return;
    titulos.set(String(t.codigo), { ...(titulos.get(String(t.codigo)) || {}), ...t });
}

const GRUPOS = [
    ["Consultar", [
        ["baixa", "fa-receipt", "Detalhes da baixa"],
        ["agrupamento", "fa-object-group", "Agrupamento (origem e destino)"],
        ["historicos", "fa-comment-dots", "Históricos"],
        ["faturamento", "fa-file-invoice", "Faturamento de origem"],
        ["envio-banco", "fa-university", "Ver envio ao banco"],
        ["comissoes", "fa-percentage", "Comissões deste título"],
    ]],
    ["Ações", [
        ["ratear", "fa-chart-pie", "Ratear"],
        ["recalcular-rateio", "fa-calculator", "Recalcular rateio"],
        ["contabilidade", "fa-book", "Gerar contabilidade"],
        ["anexos", "fa-paperclip", "Anexos"],
        ITEM_TAREFA,
        ["duplicar", "fa-clone", "Duplicar título"],
        ["recibo", "fa-print", "Recibo do pagamento"],
        ["exportar-cheques", "fa-money-check", "Exportar cheques (CSV)"],
        ["agrupar", "fa-object-group", "Agrupar/desmembrar a partir deste título"],
        ["cancelar-agrupamento", "fa-object-ungroup", "Cancelar agrupamento/desmembramento"],
    ]],
];

const pago = (t) => Number(t.valor_pago) > 0 || (/^\d{4}-\d{2}-\d{2}/.test(String(t.data_pagamento || "")) && String(t.data_pagamento) > "1900-01-01");

// "Gerar contabilidade" só com o módulo Contábil contratado: no título pago, o lote da baixa; no título em aberto, o
// lote da criação do título (a API explica quando a estrutura contábil não contabiliza a criação)
function gruposVisiveis(t) {
    return GRUPOS.map(([nome, itens]) => [nome, itens.filter(([acao]) => acao !== "contabilidade" || recursos.contabil)]);
}

export function itensMenu(t) {
    lembrar(t);
    const visiveis = gruposVisiveis(titulos.get(String(t.codigo)) || t);
    const correcao = ["Juros e atualização", itensCorrecao("P", titulos.get(String(t.codigo)) || t)];
    const situacao = ["Aceite e perdido", itensSituacao("P", titulos.get(String(t.codigo)) || t)];
    // Título na aprovação por alçada: "Aprovação por alçada" em Consultar e sem o Aprovar/Retirar antigo (a liberação é da cadeia)
    if (t.alcada) {
        const grupos = [["Consultar", [["alcada", "fa-sitemap", "Aprovação por alçada"], ...visiveis[0][1]]], visiveis[1], correcao, situacao];
        return montarItens(grupos, { atributo: "acao-pagar", codigo: t.codigo }).replace('<h6 class="dropdown-header">Ações</h6>', `<h6 class="dropdown-header">Ações</h6>${itemBaixa(t)}`);
    }
    // Aprovar / retirar aprovação usa o mesmo tratamento do botão da grid (index.js, .btn-aprovacao)
    const avisoAprovar = avisoPermissao("aprovar");
    const aprovar = avisoAprovar
        ? `<a class="dropdown-item" href="#" data-sem-permissao="${escapar(avisoAprovar)}"><i class="fas fa-check fa-fw mr-2 text-muted"></i>${t.aprovado ? "Retirar aprovação" : "Aprovar pagamento"}</a>`
        : `<a class="dropdown-item btn-aprovacao" href="#" data-codigo="${escapar(t.codigo)}" data-aprovar="${t.aprovado ? 0 : 1}"><i class="fas fa-check fa-fw mr-2 text-muted"></i>${t.aprovado ? "Retirar aprovação" : "Aprovar pagamento"}</a>`;
    return montarItens([...visiveis, correcao, situacao], { atributo: "acao-pagar", codigo: t.codigo }).replace('<h6 class="dropdown-header">Ações</h6>', `<h6 class="dropdown-header">Ações</h6>${itemBaixa(t)}${aprovar}`);
}

// Baixar (título em aberto) ou Estornar baixa (título pago), pelo serviço único de baixa da API
function itemBaixa(t) {
    const [acaoBaixa, iconeBaixa, textoBaixa] = pago(t) ? ["estornar-baixa", "fa-undo", "Estornar baixa"] : ["baixar", "fa-hand-holding-usd", "Baixar"];
    const avisoBaixa = avisoPermissao(acaoBaixa);
    return `<a class="dropdown-item" href="#" ${avisoBaixa ? `data-sem-permissao="${escapar(avisoBaixa)}"` : `data-acao-pagar="${acaoBaixa}" data-codigo="${escapar(t.codigo)}"`}><i class="fas ${iconeBaixa} fa-fw mr-2 text-muted"></i>${textoBaixa}</a>`;
}

const titulo = (t) => `Título ${escapar(t.codigo)}${t.documento ? ` · doc. ${escapar(t.documento)}` : ""}`;
const linhaTitulo = (x) => `<tr><td><a href="${base()}/financial/payments/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">Título ${escapar(x.codigo)}</a><div class="grid-subtitulo">${escapar(x.documento || "")}${x.parcela ? ` · parcela ${x.parcela}` : ""}</div></td>
    <td class="text-nowrap">${dataBr(x.vencimento)}</td><td class="text-right grid-numero">${moeda(x.valor)}</td>
    <td>${x.data_pagamento ? `<span class="badge badge-success">Pago em ${dataBr(x.data_pagamento)}</span>` : '<span class="badge badge-warning">Em aberto</span>'}</td></tr>`;

async function baixa(t) {
    const $m = janela("Detalhes da baixa", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/contas_pagar/${encodeURIComponent(t.codigo)}/baixa`); } catch (r) { return falhou($m, r); }
    const valor = (v) => `<td class="text-right grid-numero">${moeda(v)}</td>`;
    const secao = (nome, cabecalhos, linhas) => (linhas.length ? `<h6 class="font-weight-bold mt-3">${nome}</h6><div class="table-responsive">${tabela(cabecalhos, linhas, "")}</div>` : "");
    const entrada = (c) => (c.tipo === "C" ? ' <span class="badge badge-light border">Entrada</span>' : "");
    const secoes = [
        secao("Movimentos de conta", [["Data"], ["Conta"], ["Histórico"], ["Valor", 1]], d.contas.map((c) => `<tr><td class="text-nowrap">${dataBr(c.data)}</td><td>${escapar(c.conta)}${c.conciliado ? ' <span class="badge badge-light border">Conciliado</span>' : ""}
            <div class="grid-subtitulo">${escapar(c.plano_nome)}</div></td><td class="small" style="white-space:pre-line">${escapar(c.historico)}${entrada(c)}</td>${valor(c.valor)}</tr>`)),
        secao("Movimentos do caixa", [["Caixa"], ["Histórico"], ["Valor", 1]], d.lancamentos_caixa.map((c) => `<tr><td>${escapar(c.caixa || "Caixa")}<div class="grid-subtitulo">sessão ${escapar(c.sessao)}</div></td><td class="small" style="white-space:pre-line">${escapar(c.historico)}${entrada(c)}</td>${valor(c.valor)}</tr>`)),
        secao("Cheques emitidos", [["Número"], ["Conta"], ["Vencimento"], ["Valor", 1]], d.cheques.map((c) => `<tr><td>${escapar(c.numero)}</td><td>${escapar(c.conta)}</td><td>${dataBr(c.vencimento)}</td>${valor(c.valor)}</tr>`)),
        secao("Cheques de terceiros", [["Número"], ["Emitente"], ["Vencimento"], ["Valor", 1]], d.cheques_terceiros.map((c) => `<tr><td>${escapar(c.numero)}</td><td>${escapar(c.emitente)}<div class="grid-subtitulo">${escapar(c.cliente)}</div></td><td>${dataBr(c.vencimento)}</td>${valor(c.valor)}</tr>`)),
        secao("Créditos do fornecedor usados", [["Data"], ["Histórico"], ["Valor", 1]], d.creditos.map((c) => `<tr><td>${dataBr(c.data)}</td><td class="small">${escapar(c.historico)}</td>${valor(c.valor)}</tr>`)),
    ].join("") || '<p class="text-muted">Nenhum lançamento ligado a esta baixa.</p>';
    const juntos = d.titulos.length > 1 ? secao("Títulos pagos na mesma baixa", [["Título"], ["Fornecedor"], ["Vencimento"], ["Pago", 1]], [
        ...d.titulos.map((x) => `<tr><td><a href="${base()}/financial/payments/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">Título ${escapar(x.codigo)}</a><div class="grid-subtitulo">${escapar(x.documento)}</div></td><td>${escapar(x.fornecedor_nome)}</td><td>${dataBr(x.vencimento)}</td>${valor(x.valor_pago)}</tr>`),
        `<tr class="font-weight-bold"><td colspan="3">Total da baixa</td>${valor(d.totais.valor_pago)}</tr>`]) : "";
    const ocultos = d.titulos_ocultos ? `<p class="small text-muted">Mais ${d.titulos_ocultos} título(s) desta baixa não aparecem porque você não tem acesso a eles.</p>` : "";
    $m.find(".modal-body").html(`
        <div class="pd-indicadores mb-3">
            <div class="pd-indicador"><small>Pago em</small><strong>${dataBr(d.data_pagamento)}</strong></div>
            <div class="pd-indicador"><small>Valor pago</small><strong>${moeda(d.valor_pago)}</strong><small>título ${moeda(d.valor)}</small></div>
            <div class="pd-indicador"><small>Juros / multa</small><strong>${moeda(d.juros + d.multa)}</strong><small>desconto ${moeda(d.desconto)}</small></div>
        </div>
        ${juntos}${ocultos}${secoes}`);
    $m.find(".modal-footer").prepend(`<a class="btn btn-outline-secondary" href="${base()}/financial/payments/baixa/${encodeURIComponent(t.codigo)}" target="_blank" rel="noopener"><i class="fas fa-print mr-1"></i>Imprimir</a>`);
}

async function agrupamento(t) {
    const $m = janela("Agrupamento de títulos", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/contas_pagar/${encodeURIComponent(t.codigo)}/agrupamento`); } catch (r) { return falhou($m, r); }
    if (!d.origem.length && !d.destino.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">Este título não faz parte de um agrupamento ou desmembramento.</p>');
    const cab = [["Título"], ["Vencimento"], ["Valor", 1], ["Situação"]];
    $m.find(".modal-body").html(`
        ${d.origem.length ? `<h6 class="font-weight-bold">Títulos de origem</h6><p class="ajuda mt-0">Este título foi gerado ao agrupar ou desmembrar os títulos abaixo.</p>${tabela(cab, d.origem.map(linhaTitulo), "")}` : ""}
        ${d.destino.length ? `<h6 class="font-weight-bold mt-3">Títulos de destino</h6><p class="ajuda mt-0">Este título foi agrupado ou desmembrado nos títulos abaixo; ele não é pago diretamente.</p>${tabela(cab, d.destino.map(linhaTitulo), "")}` : ""}`);
}

async function historicos(t) {
    const $m = janela("Históricos do título", titulo(t), "modal-lg");
    const avisoIncluir = avisoPermissao("alterar");
    async function carregar() {
        let d;
        try { d = await consultar(`/contas_pagar/${encodeURIComponent(t.codigo)}/historico`); } catch (r) { return falhou($m, r); }
        $m.find(".modal-body").html(`
            <div class="form-group">
                <label for="ac_historico">Novo histórico</label>
                <textarea id="ac_historico" class="form-control" rows="2" maxlength="5000"></textarea>
                <div class="text-right mt-2"><button type="button" class="btn btn-primary btn-sm" id="ac_incluir" ${avisoIncluir ? `data-sem-permissao="${escapar(avisoIncluir)}"` : ""}><i class="fas fa-plus mr-1"></i>Incluir</button></div>
            </div>
            ${d.data.map((h) => cartao(`<strong>${dataBr(h.data)} ${escapar(h.hora)}</strong><span class="grid-subtitulo">${escapar(h.usuario)}</span>`, `<div style="white-space:pre-line">${escapar(h.historico)}</div>`)).join("") || '<p class="text-muted mb-0">Nenhum histórico registrado.</p>'}`);
    }
    $m.on("click", "#ac_incluir:not([data-sem-permissao])", async () => {
        const historico = String($m.find("#ac_historico").val() || "").trim();
        if (!historico) return $m.find("#ac_historico").trigger("focus");
        const r = await api_requisicao("POST", `/contas_pagar/${encodeURIComponent(t.codigo)}/historico`, { historico });
        if (!r.ok) return avisarErroApi(r, "Não foi possível incluir o histórico");
        toastr["success"]("Histórico incluído.");
        carregar();
    });
    carregar();
}

async function duplicar(t, aoAlterar) {
    const c = await Swal.fire({
        icon: "question", title: "Duplicar título",
        html: `<p class="mb-2">${titulo(t)}</p><p class="small text-muted mb-0">O título novo recebe o fornecedor, o valor, o plano financeiro, o centro de custo e o histórico deste, com o documento terminado em "*" e o vencimento e o lançamento de hoje. Ele nasce sem aprovação e sem baixa; revise o vencimento.</p>`,
        showCancelButton: true, confirmButtonText: "Duplicar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/contas_pagar/${encodeURIComponent(t.codigo)}/duplicar`, {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível duplicar o título");
    await Swal.fire({ icon: "success", title: "Título duplicado", text: r.dados.message, confirmButtonColor: "#3d5170" });
    location.href = `${base()}/financial/payments/edit/${encodeURIComponent(r.dados.codigo)}`;
    if (aoAlterar) aoAlterar();
}

// Valor por extenso (reais e centavos) para o recibo
function extenso(valor) {
    const u = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
    const d = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
    const c = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
    const ate999 = (n) => {
        if (n === 100) return "cem";
        const partes = [];
        if (n >= 100) partes.push(c[Math.floor(n / 100)]);
        const r = n % 100;
        if (r >= 20) { partes.push(d[Math.floor(r / 10)]); if (r % 10) partes.push(u[r % 10]); } else if (r) partes.push(u[r]);
        return partes.join(" e ");
    };
    const inteiro = Math.floor(valor);
    const centavos = Math.round((valor - inteiro) * 100);
    const grupos = [[1e9, "bilhão", "bilhões"], [1e6, "milhão", "milhões"], [1e3, "mil", "mil"], [1, "", ""]];
    let resto = inteiro;
    const partes = [];
    for (const [div, s, p] of grupos) {
        const q = Math.floor(resto / div);
        resto %= div;
        if (!q) continue;
        partes.push(div === 1e3 && q === 1 ? "mil" : `${ate999(q)}${s ? ` ${q === 1 ? s : p}` : ""}`);
    }
    let texto = partes.length ? `${partes.join(", ").replace(/, ([^,]*)$/, " e $1")} ${inteiro === 1 ? "real" : "reais"}` : "";
    if (centavos) texto += `${texto ? " e " : ""}${ate999(centavos)} centavo${centavos === 1 ? "" : "s"}`;
    return texto || "zero real";
}

// Exportada: a janela de baixa (financial/baixa/pagar.js) oferece o recibo ao concluir, como o desktop
export async function recibo(t) {
    let r;
    try { r = await consultar(`/contas_pagar/${encodeURIComponent(t.codigo)}/recibo`); } catch (e) { return avisarErroApi(e, "Não foi possível emitir o recibo"); }
    const e = r.empresa;
    const f = r.fornecedor;
    const local = [e.cidade, e.estado].filter(Boolean).join("/");
    const w = window.open("", "_blank");
    if (!w) return toastr["warning"]("Libere as janelas pop-up do navegador para imprimir o recibo.");
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo ${escapar(r.codigo)}</title>
        <style>body{font-family:Arial,sans-serif;max-width:760px;margin:32px auto;color:#222}h1{text-align:center;letter-spacing:.2em}
        .valor{float:right;border:2px solid #333;padding:6px 14px;font-size:1.25rem;font-weight:bold}.bloco{margin:28px 0;line-height:1.7}
        .assinatura{margin-top:70px;text-align:center}.assinatura div{border-top:1px solid #333;width:60%;margin:0 auto;padding-top:4px}small{color:#555}
        @media print{button{display:none}}</style></head><body>
        <button onclick="print()">Imprimir</button>
        <h1>RECIBO</h1><div class="valor">${moeda(r.valor)}</div>
        <div class="bloco">Recebi(emos) de <strong>${escapar(e.razao_social || e.nome_fantasia || "")}</strong>${e.cnpj ? `, CNPJ ${escapar(e.cnpj)}` : ""}, a importância de
        <strong>${moeda(r.valor)}</strong> (${escapar(extenso(r.valor))}), referente a: ${escapar(r.referencia)}.</div>
        <div class="bloco">${escapar(local)}${local ? ", " : ""}${dataBr(r.data_pagamento)}.</div>
        <div class="assinatura"><div><strong>${escapar(f.razao_social || "")}</strong><br><small>${f.cnpj ? `CNPJ/CPF ${escapar(f.cnpj)}` : ""}${f.inscricao ? ` · IE ${escapar(f.inscricao)}` : ""}</small><br>
        <small>${escapar([[f.endereco, f.numero].filter(Boolean).join(", "), f.bairro, [f.cidade, f.estado].filter(Boolean).join("/"), f.cep].filter(Boolean).join(" · "))}</small></div></div>
        </body></html>`);
    w.document.close();
}

// Comissões pagas por este título (gerado pelo Gerenciador de comissões ou pelo desktop: contas_comis), com o pagamento
// inteiro (todos os títulos e comissões ligados); o estorno fica no Gerenciador de comissões
async function comissoes(t) {
    const $m = janela("Comissões deste título", titulo(t), "modal-lg");
    let d;
    try { d = await consultar(`/comissao_gerenciador/titulo_pagar/${encodeURIComponent(t.codigo)}`); } catch (r) { return falhou($m, r); }
    if (!d.comissoes.length && !d.comissoes_ocultas) return $m.find(".modal-body").html('<p class="text-muted mb-0">Este título não é pagamento de comissões.</p>');
    const fat = (c) => (c.numero_nf === null || c.numero_nf === undefined ? `Faturamento ${escapar(c.nota)}` : `${escapar(c.serie || "")} ${escapar(c.numero_nf)}`);
    const linhasComissao = d.comissoes.map((c) => `<tr><td><span class="grid-numero">${fat(c)}</span><div class="grid-subtitulo">${escapar(c.cliente_nome || "")}${Number(c.titulo_receber) > 0 ? ` · título a receber ${escapar(c.titulo_receber)}` : ""}</div></td>
        <td>${escapar(c.vendedor_nome || "")}</td><td class="text-nowrap">${dataBr(c.data_pgto)}</td>
        <td class="text-right">${c.comissao === null ? '<i class="fas fa-lock text-muted" title="Dado restrito (072.04)"></i>' : `<span class="grid-numero">${moeda(c.comissao)}</span>`}</td></tr>`);
    const linhasTitulos = d.titulos.map((x) => `<tr><td><a href="${base()}/financial/payments/view/${encodeURIComponent(x.codigo)}" target="_blank" rel="noopener">Título ${escapar(x.codigo)}</a>
        <div class="grid-subtitulo">${escapar(x.documento || "")}${x.parcela ? ` · parcela ${escapar(x.parcela)}` : ""}</div></td><td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td class="text-right grid-numero">${moeda(x.valor)}</td><td>${x.bloqueio ? `<span class="grid-subtitulo">${escapar(x.bloqueio)}</span>` : ""}</td></tr>`);
    $m.find(".modal-body").html(`
        <p class="ajuda mt-0">${d.titulos.length > 1
        ? `Pagamento de comissões com ${d.titulos.length} títulos (abaixo). Excluir só este título não é permitido: para estornar, exclua todos os títulos do pagamento juntos (marque-os na listagem e use Remover) ou use Vendas &gt; Comissões &gt; Gerenciador de comissões &gt; Estornar pagamento.`
        : "Pagamento de comissões: excluir este título estorna o pagamento (o mesmo que Vendas &gt; Comissões &gt; Gerenciador de comissões &gt; Estornar pagamento)."}
        Com o estorno, as comissões voltam para "sem pagamento". Título baixado, com lançamento em conta ou em remessa não pode ser excluído (o motivo aparece ao lado do título).</p>
        ${d.comissoes_ocultas ? `<div class="alert alert-warning">O pagamento tem ${d.comissoes_ocultas} comissão(ões) de empresa ou vendedor que você não pode ver.</div>` : ""}
        <h6 class="font-weight-bold">Comissões <small class="text-muted">· ${d.comissoes.length}</small></h6>
        ${tabela([["Faturamento"], ["Vendedor"], ["Pago em"], ["Comissão", 1]], linhasComissao, "Nenhuma comissão visível para você.")}
        <h6 class="font-weight-bold mt-3">Títulos do pagamento <small class="text-muted">· ${moeda(d.total_titulos)}</small></h6>
        ${tabela([["Título"], ["Vencimento"], ["Valor", 1], [""]], linhasTitulos, "")}`);
    return undefined;
}

export function ligarAcoesPagar({ aoAlterar, aoAlterarAlcada } = {}) {
    $(document).on("click", "[data-acao-pagar]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-pagar");
        const t = titulos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "alcada": abrirAlcada(t.codigo, { subtitulo: titulo(t), aoAlterar: aoAlterarAlcada || aoAlterar }); break;
            case "baixa":
                if (!(Number(t.valor_pago) > 0)) return toastr["info"]("Este título ainda não foi pago.");
                baixa(t); break;
            case "agrupamento": agrupamento(t); break;
            case "envio-banco": abrirEnviosBanco(t.codigo, titulo(t)); break;
            case "comissoes": comissoes(t); break;
            case "ratear": abrirRateio({ tipo: "P", codigo: t.codigo, subtitulo: titulo(t), aoGravar: aoAlterar }); break;
            case "recalcular-rateio": recalcularRateio(t, { subtitulo: titulo(t), aoConcluir: aoAlterar }); break;
            case "contabilidade": gerarContabilidade({ tipo: "P", codigo: t.codigo, criacao: !pago(t), aoConcluir: aoAlterar }); break;
            case "anexos": abrirAnexosRegistro({ url: `/contas_pagar/${encodeURIComponent(t.codigo)}/anexos`, subtitulo: titulo(t) }); break;
            case "historicos": historicos(t); break;
            case "tarefa": abrirTarefa({ tipo: "G", codigos: [t.codigo], subtitulo: titulo(t), aoConcluir: aoAlterar }); break;
            case "faturamento":
                if (!t.cad_nf && !(t.nota && t.nota.codigo)) return toastr["info"]("Este pagamento não foi gerado a partir de um faturamento.");
                location.href = `${base()}/financial/billings/view/${encodeURIComponent(t.cad_nf || t.nota.codigo)}`; break;
            case "baixar":
                avisarSeNoBanco([t.codigo]).then((noBanco) => { if (!noBanco) abrirBaixa({ tipo: "P", codigos: [String(t.codigo)], aoConcluir: aoAlterar }); });
                break;
            case "estornar-baixa": estornarBaixa({ tipo: "P", codigo: t.codigo, documento: t.documento, aoConcluir: aoAlterar }); break;
            case "duplicar": duplicar(t, aoAlterar); break;
            case "recibo":
                if (!(Number(t.valor_pago) > 0)) return toastr["info"]("O recibo é emitido para títulos pagos.");
                recibo(t); break;
            case "exportar-cheques":
                if (!(Number(t.valor_pago) > 0)) return toastr["info"]("Só um título pago com cheques de terceiros tem o que exportar.");
                baixarArquivo(`${base()}/financial/payments/cheques_csv/${encodeURIComponent(t.codigo)}`, { titulo: "Exportar cheques" }); break;
            case "agrupar":
                if (Number(t.valor_pago) > 0 || t.situacao === "agrupado" || t.situacao === "pago") return toastr["info"]("Só títulos em aberto e ainda não agrupados podem ser agrupados ou desmembrados.");
                abrirAgrupamento("P", t); break;
            case "cancelar-agrupamento": cancelarAgrupamento("P", t, aoAlterar); break;
            default:
                if (ehSituacao(acao)) abrirSituacao({ tipo: "P", acao, codigos: [t.codigo], aoConcluir: aoAlterar });
                else if (ehCorrecao(acao)) abrirCorrecao({ tipo: "P", acao, titulo: t, aoConcluir: aoAlterar });
                break;
        }
    });
}
