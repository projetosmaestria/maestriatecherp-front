import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, janela, tabela, falhou } from "../../../helpers/acoes_registro.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";

/*
 * Alterações do Gerenciador de faturamentos que o SAX desktop faz pelo menu de contexto da consulta de notas
 * (API controllers/financeiro/faturamento_alteracoes.js): vendedores/compradores, outros dados, rastreamento,
 * avaliação, chave da NF-e, CFOP e custo do item, destino das parcelas agrupadas e transmissão em lote.
 * Sem a permissão o botão aparece e o clique mostra o aviso (data-aviso-<ação> na .tela, ou o 403 da API, que
 * confere de novo em cada gravação).
 */

const url = (codigo, resto = "") => `/faturamentos/${encodeURIComponent(codigo)}${resto}`;
const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};
const semAviso = (acao) => (avisoPermissao(acao) ? `data-sem-permissao="${escapar(avisoPermissao(acao))}"` : "");
const valor = ($m, id) => String($m.find(`#${id}`).val() ?? "").trim();
const botaoSalvar = (id, texto = "Salvar") => `<button type="button" class="btn btn-primary" id="${id}"><i class="fas fa-check mr-1"></i>${texto}</button>`;

async function gravar($botao, metodo, caminho, corpo, contexto) {
    $botao.prop("disabled", true);
    const r = await api_requisicao(metodo, caminho, corpo);
    $botao.prop("disabled", false);
    if (!r.ok) {
        avisarErroApi(r, contexto);
        return null;
    }
    return r;
}

/* ------------------------------------------------------------------ vendedores */

export async function abrirVendedores(codigo, titulo, aoMudar) {
    const $m = janela("Vendedores / compradores", titulo, "modal-lg");
    const desenhar = async () => {
        const r = await api_requisicao("GET", url(codigo, "/vendedores"));
        if (!r.ok) return falhou($m, r);
        const lista = r.dados.vendedores || [];
        $m.find(".modal-body").html(tabela([["Vendedor / comprador"], ["Comissão gerada", 1], ["A pagar", 1], ["Paga", 1], [""]], lista.map((v) => `
            <tr>
                <td><div class="grid-titulo">${escapar(v.nome)} ${v.principal ? '<span class="badge badge-primary">principal</span>' : ""}</div><div class="grid-subtitulo">cód. ${escapar(v.vendedor)} · ${v.seq}º</div></td>
                <td class="text-right grid-numero">${moeda(v.comissao_gerada)}</td>
                <td class="text-right grid-numero">${moeda(v.comissao_a_pagar)}</td>
                <td class="text-right grid-numero">${v.comissao_paga ? `<span class="text-danger">${moeda(v.comissao_paga)}</span>` : "—"}</td>
                <td class="text-right text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-primary rf-trocar" data-vendedor="${v.vendedor}" data-nome="${escapar(v.nome)}" ${semAviso("vendedor-alterar")} title="Trocar por outro colaborador"><i class="fas fa-exchange-alt"></i><span class="d-none d-md-inline ml-1">Trocar</span></button>
                    <button type="button" class="btn btn-sm btn-outline-danger rf-excluir" data-vendedor="${v.vendedor}" data-nome="${escapar(v.nome)}" ${semAviso("vendedor-excluir")} title="Excluir da nota"><i class="fas fa-trash-alt"></i></button>
                </td>
            </tr>`), "A nota não tem vendedor/comprador.")
            + '<p class="ajuda mt-2 mb-0">Ao trocar, a comissão passa para o novo colaborador. Ao excluir, a comissão dele é redistribuída entre os demais, na proporção de cada um. Não é possível quando a comissão já foi paga.</p>');
    };
    $m.on("click", ".rf-trocar:not([data-sem-permissao])", function () {
        const atual = $(this).data("vendedor");
        const nome = $(this).data("nome");
        buscarColaborador({
            titulo: `Trocar ${nome} por`,
            aoSelecionar: async (c) => {
                const r = await api_requisicao("PUT", url(codigo, `/vendedores/${atual}`), { novo: c.codigo });
                if (!r.ok) return avisarErroApi(r, "Não foi possível trocar o vendedor");
                toastr["success"](r.mensagem || `Trocado por ${textoColaborador(c)}.`);
                await desenhar();
                if (aoMudar) aoMudar();
            },
        });
    });
    $m.on("click", ".rf-excluir:not([data-sem-permissao])", async function () {
        const vendedor = $(this).data("vendedor");
        const { isConfirmed } = await Swal.fire({
            icon: "warning", title: "Excluir o vendedor da nota?", text: `${$(this).data("nome")} sai da nota e a comissão dele é redistribuída entre os demais vendedores.`,
            showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        });
        if (!isConfirmed) return;
        const r = await api_requisicao("DELETE", url(codigo, `/vendedores/${vendedor}`));
        if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o vendedor");
        toastr["success"](r.mensagem || "Vendedor excluído.");
        await desenhar();
        if (aoMudar) aoMudar();
    });
    await desenhar();
}

/* ------------------------------------------------------------------ outros dados */

const campo = (id, rotulo, html, classe = "col-12 col-md-6") => `<div class="${classe}"><div class="form-group"><label for="${id}">${rotulo}</label>${html}</div></div>`;
const entrada = (id, v, extra = "") => `<input type="text" id="${id}" class="form-control" value="${escapar(v ?? "")}" ${extra}>`;
const travado = (pode, motivo) => (pode ? "" : `disabled title="${escapar(motivo)}"`);
const avisoPerm = (p) => `Sem a permissão ${p.codigo} (${p.nome})`;

export async function abrirDados(codigo, titulo, aoMudar) {
    const $m = janela("Alterar outros dados", titulo, "modal-lg");
    const r = await api_requisicao("GET", url(codigo, "/dados"));
    if (!r.ok) return falhou($m, r);
    const { dados: d, travas: t } = r.dados;
    // Valores de preenchimento do desktop ("00000-000", "0") ficam vazios na tela (e não contam como alteração)
    ["cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado"].forEach((k) => { if (!/[1-9a-z]/i.test(String(d[k] || ""))) d[k] = ""; });
    const p = t.permissoes;
    if (t.nota_bloqueada) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(t.nota_bloqueada)}</div>`);
        return;
    }
    // Mês fiscal fechado: só a classificação financeira (plano, centro de custo e projeto) continua liberada
    const mes = t.mes_fechado || "";
    const tObs = travado(t.observacoes && !mes, mes || avisoPerm(p.observacoes));
    const tSaida = travado(t.data_saida && !mes, mes || avisoPerm(p.data_saida));
    const tEmissao = travado(t.data_emissao && !mes, mes || t.data_emissao_motivo || avisoPerm(p.data_emissao));
    const tFinanceiro = travado(t.demais, avisoPerm(p.demais));
    const tDemais = travado(t.demais && !mes, mes || avisoPerm(p.demais));
    const tEnd = travado(t.endereco && !mes, mes || t.endereco_motivo || avisoPerm(p.demais));
    $m.find(".modal-body").html(`
        ${mes ? `<div class="alert alert-warning"><i class="fas fa-lock mr-1" aria-hidden="true"></i>${escapar(mes)}</div>` : ""}
        <div class="row">
            ${campo("rf_data_saida", "Data de saída/entrada", `<input type="date" id="rf_data_saida" class="form-control" value="${escapar(d.data_saida || "")}" ${tSaida}>`, "col-6 col-md-3")}
            ${campo("rf_data_emissao", "Data de emissão", `<input type="date" id="rf_data_emissao" class="form-control" value="${escapar(d.data_emissao || "")}" ${tEmissao}>`, "col-6 col-md-3")}
            ${campo("rf_centro_custo", "Plano financeiro (código)", entrada("rf_centro_custo", d.centro_custo || "", `inputmode="numeric" ${tFinanceiro}`) + (d.centro_custo_nome ? `<div class="ajuda">${escapar(d.centro_custo_nome)}</div>` : ""), "col-6 col-md-3")}
            ${campo("rf_depart", "Centro de custo (código)", entrada("rf_depart", d.depart || "", `inputmode="numeric" ${tFinanceiro}`) + (d.depart_nome ? `<div class="ajuda">${escapar(d.depart_nome)}</div>` : ""), "col-6 col-md-3")}
            ${campo("rf_observacoes", "Observações", `<textarea id="rf_observacoes" class="form-control" rows="3" ${tObs}>${escapar(d.observacoes)}</textarea>`, "col-12")}
            ${[1, 2, 3, 4, 5].map((i) => campo(`rf_dados${i}`, `Dados adicionais ${i}`, entrada(`rf_dados${i}`, d[`dados${i}`], `maxlength="300" ${tDemais}`), "col-12 col-md-6")).join("")}
            ${campo("rf_quantidade_volumes", "Volumes", entrada("rf_quantidade_volumes", d.quantidade_volumes || "", `inputmode="decimal" ${tDemais}`), "col-4 col-md-3")}
            ${campo("rf_peso_bruto", "Peso bruto (kg)", entrada("rf_peso_bruto", d.peso_bruto || "", `inputmode="decimal" ${tDemais}`), "col-4 col-md-3")}
            ${campo("rf_peso_liquido", "Peso líquido (kg)", entrada("rf_peso_liquido", d.peso_liquido || "", `inputmode="decimal" ${tDemais}`), "col-4 col-md-3")}
            ${campo("rf_projeto", "Projeto (código)", entrada("rf_projeto", d.projeto || "", `inputmode="numeric" ${tFinanceiro}`), "col-6 col-md-3")}
        </div>
        <h6 class="mt-1">Endereço de entrega</h6>
        <div class="row">
            ${campo("rf_cep", "CEP", entrada("rf_cep", d.cep, `maxlength="9" ${tEnd}`), "col-6 col-md-3")}
            ${campo("rf_endereco", "Endereço", entrada("rf_endereco", d.endereco, `maxlength="100" ${tEnd}`), "col-12 col-md-6")}
            ${campo("rf_numero", "Número", entrada("rf_numero", d.numero, `maxlength="100" ${tEnd}`), "col-6 col-md-3")}
            ${campo("rf_complemento", "Complemento", entrada("rf_complemento", d.complemento, `maxlength="255" ${tEnd}`), "col-12 col-md-4")}
            ${campo("rf_bairro", "Bairro", entrada("rf_bairro", d.bairro, `maxlength="100" ${tEnd}`), "col-12 col-md-4")}
            ${campo("rf_cidade", "Cidade", entrada("rf_cidade", d.cidade, `maxlength="100" ${tEnd}`), "col-8 col-md-3")}
            ${campo("rf_estado", "UF", entrada("rf_estado", d.estado, `maxlength="2" ${tEnd}`), "col-4 col-md-1")}
        </div>
        ${t.endereco_motivo ? `<p class="ajuda mt-0">${escapar(t.endereco_motivo)}</p>` : ""}
        <p class="ajuda mb-0">Empresa, transação, série e número continuam sendo alterados pelo SAX desktop. Mudar a data de saída/entrada move também as datas dos movimentos de estoque e da comissão; a data de emissão vira a data de lançamento das parcelas.</p>`);
    $m.find(".modal-footer").prepend(botaoSalvar("rf_salvar_dados"));
    $m.find("input:disabled, textarea:disabled").closest(".form-group").find("label").append(' <i class="fas fa-lock text-muted" aria-hidden="true"></i>');

    $m.on("click", "#rf_salvar_dados", async function () {
        const corpo = {};
        const mapa = { data_saida: "rf_data_saida", data_emissao: "rf_data_emissao", observacoes: "rf_observacoes", centro_custo: "rf_centro_custo", depart: "rf_depart",
            quantidade_volumes: "rf_quantidade_volumes", peso_bruto: "rf_peso_bruto", peso_liquido: "rf_peso_liquido", projeto: "rf_projeto",
            cep: "rf_cep", endereco: "rf_endereco", numero: "rf_numero", complemento: "rf_complemento", bairro: "rf_bairro", cidade: "rf_cidade", estado: "rf_estado",
            dados1: "rf_dados1", dados2: "rf_dados2", dados3: "rf_dados3", dados4: "rf_dados4", dados5: "rf_dados5" };
        // Só os campos liberados e alterados vão para a API
        Object.entries(mapa).forEach(([k, id]) => {
            const $c = $m.find(`#${id}`);
            if ($c.is(":disabled")) return;
            const atual = valor($m, id);
            const antes = String(d[k] ?? "").trim();
            const igual = ["centro_custo", "depart", "quantidade_volumes", "peso_bruto", "peso_liquido", "projeto"].includes(k)
                ? Number(String(atual || 0).replace(",", ".")) === Number(antes || 0) : atual === antes;
            if (!igual) corpo[k] = atual;
        });
        if (!Object.keys(corpo).length) return toastr["info"]("Nenhum dado foi alterado.");
        const r = await gravar($(this), "PUT", url(codigo, "/dados"), corpo, "Não foi possível gravar os dados");
        if (!r) return;
        $m.modal("hide");
        toastr["success"](r.mensagem || "Dados alterados.");
        if (aoMudar) aoMudar();
    });
}

/* ------------------------------------------------------------------ rastreamento, avaliação e chave */

export async function abrirRastreamento(codigo, titulo, aoMudar) {
    const $m = janela("Código de rastreamento", titulo, "");
    const r = await api_requisicao("GET", url(codigo, "/rastreamento"));
    if (!r.ok) return falhou($m, r);
    const x = r.dados.rastreamento || {};
    const trava = r.dados.pode_alterar ? "" : `disabled title="${escapar(avisoPerm(r.dados.permissao))}"`;
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="rf_cod_rastreio" class="obrigatorio">Código de rastreamento</label>${entrada("rf_cod_rastreio", x.cod_rastreio, `maxlength="20" ${trava}`)}</div>
        <div class="row">
            ${campo("rf_data_coleta", "Coleta", `<input type="datetime-local" id="rf_data_coleta" class="form-control" value="${escapar(x.data_coleta || "")}" ${trava}>`, "col-12 col-sm-4")}
            ${campo("rf_data_previsao", "Previsão de entrega", `<input type="datetime-local" id="rf_data_previsao" class="form-control" value="${escapar(x.data_previsao || "")}" ${trava}>`, "col-12 col-sm-4")}
            ${campo("rf_data_entrega", "Entrega", `<input type="datetime-local" id="rf_data_entrega" class="form-control" value="${escapar(x.data_entrega || "")}" ${trava}>`, "col-12 col-sm-4")}
        </div>
        <div class="form-group mb-0"><label for="rf_obs_rastreio">Observações</label><textarea id="rf_obs_rastreio" class="form-control" rows="2" ${trava}>${escapar(x.observacoes || "")}</textarea></div>
        <p class="ajuda mt-2 mb-0">O código da etiqueta dos Correios entra aqui sozinho quando a etiqueta é gerada. As integrações com a Skyhub e a Intelipost continuam no SAX desktop.</p>`);
    if (!r.dados.pode_alterar) {
        $m.find(".modal-body").prepend(`<div class="alert alert-light border small">Só consulta: para gravar é preciso a permissão ${escapar(r.dados.permissao.codigo)} (${escapar(r.dados.permissao.nome)}).</div>`);
        return;
    }
    $m.find(".modal-footer").prepend(botaoSalvar("rf_salvar_rastreio"));
    $m.on("shown.bs.modal", () => $m.find("#rf_cod_rastreio").trigger("focus"));
    $m.on("click", "#rf_salvar_rastreio", async function () {
        if (!valor($m, "rf_cod_rastreio")) {
            toastr["warning"]("Informe o código de rastreamento.");
            return $m.find("#rf_cod_rastreio").trigger("focus");
        }
        const res = await gravar($(this), "PUT", url(codigo, "/rastreamento"), {
            cod_rastreio: valor($m, "rf_cod_rastreio"), data_coleta: valor($m, "rf_data_coleta"), data_previsao: valor($m, "rf_data_previsao"),
            data_entrega: valor($m, "rf_data_entrega"), observacoes: valor($m, "rf_obs_rastreio"),
        }, "Não foi possível gravar o rastreamento");
        if (!res) return;
        $m.modal("hide");
        toastr["success"](res.mensagem || "Rastreamento gravado.");
        if (aoMudar) aoMudar();
    });
}

export async function abrirAvaliacao(codigo, titulo) {
    const $m = janela("Avaliação da nota", titulo, "");
    const r = await api_requisicao("GET", url(codigo, "/avaliacao"));
    if (!r.ok) return falhou($m, r);
    const trava = r.dados.pode_alterar ? "" : `disabled title="${escapar(avisoPerm(r.dados.permissao))}"`;
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="rf_avaliacao">Avaliação (%)</label>
            <div class="input-group" style="max-width: 10rem"><input type="number" id="rf_avaliacao" class="form-control" min="0" max="100" step="1" value="${r.dados.avaliacao ?? ""}" ${trava}><div class="input-group-append"><span class="input-group-text">%</span></div></div>
            <div class="ajuda">Como foi o recebimento desta nota, de 0 a 100% (no desktop: "Condição de recebimento").</div></div>
        <div class="form-group mb-0"><label for="rf_obs_avaliacao">Observação</label><textarea id="rf_obs_avaliacao" class="form-control" rows="3" maxlength="1024" ${trava}>${escapar(r.dados.obs_avaliacao || "")}</textarea></div>`);
    if (!r.dados.pode_alterar) return;
    $m.find(".modal-footer").prepend(botaoSalvar("rf_salvar_avaliacao"));
    $m.on("click", "#rf_salvar_avaliacao", async function () {
        const res = await gravar($(this), "PUT", url(codigo, "/avaliacao"), { avaliacao: valor($m, "rf_avaliacao"), obs_avaliacao: valor($m, "rf_obs_avaliacao") }, "Não foi possível gravar a avaliação");
        if (!res) return;
        $m.modal("hide");
        toastr["success"](res.mensagem || "Avaliação gravada.");
    });
}

export async function abrirChave(codigo, titulo, chaveAtual, aoMudar) {
    if (negado("chave")) return;
    const { value, isConfirmed } = await Swal.fire({
        title: "Chave da NF-e", input: "text", inputValue: chaveAtual || "", inputAttributes: { maxlength: 54, inputmode: "numeric", autocomplete: "off" },
        html: `<p class="small text-muted mb-0">${escapar(titulo)} · 44 dígitos (pode colar com espaços). Só para nota sem NF-e transmitida pelo Maestria ERP, como as notas de terceiros lançadas na entrada.</p>`,
        showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (String(v || "").replace(/\D/g, "").length === 44 ? undefined : "A chave tem 44 dígitos."),
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("PUT", url(codigo, "/chave"), { chave_nfe: value });
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a chave");
    toastr["success"](r.mensagem || "Chave gravada.");
    if (aoMudar) aoMudar();
}

/* ------------------------------------------------------------------ CFOP e custo do item */

/** item: { item, tipo: "P"|"S", descricao, cfop, custo }; sugestoes: CFOPs que já estão na nota. */
export async function alterarCfopItem(codigo, item, sugestoes, aoMudar) {
    if (negado(item.tipo === "S" ? "cfop-servico" : "cfop-produto")) return;
    const lista = [...new Set((sugestoes || []).filter(Boolean))];
    const { value, isConfirmed } = await Swal.fire({
        title: `CFOP do ${item.tipo === "S" ? "serviço" : "item"} ${escapar(item.item)}`,
        html: `<p class="small text-muted">${escapar(item.descricao || "")} · CFOP atual: <b>${escapar(item.cfop || "—")}</b></p>
            <input id="rf_cfop" class="swal2-input" list="rf_cfops" placeholder="Ex.: 5.102" maxlength="5" value="${escapar(item.cfop || "")}" style="max-width: 10rem">
            <datalist id="rf_cfops">${lista.map((c) => `<option value="${escapar(c)}">`).join("")}</datalist>
            <label class="d-flex align-items-center justify-content-center small mt-2" style="gap:.4rem"><input type="checkbox" id="rf_similares">
            ${item.tipo === "S" ? "Aplicar a todos os serviços da nota" : "Aplicar aos itens semelhantes (mesmo grupo de substituição tributária)"}</label>`,
        showCancelButton: true, confirmButtonText: "Alterar", cancelButtonText: "Cancelar",
        focusConfirm: false,
        preConfirm: () => {
            const cfop = String(document.getElementById("rf_cfop").value || "").trim();
            if (!/^\d\.?\d{3}$/.test(cfop)) { Swal.showValidationMessage("Informe o CFOP com 4 dígitos (ex.: 5.102)."); return false; }
            return { cfop, similares: document.getElementById("rf_similares").checked };
        },
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("PUT", url(codigo, `/itens/${item.item}/cfop`), { tipo: item.tipo, cfop: value.cfop, similares: value.similares });
    if (!r.ok) return avisarErroApi(r, "Não foi possível alterar o CFOP");
    toastr["success"](r.mensagem || "CFOP alterado.");
    if (aoMudar) aoMudar();
}

export async function alterarCustoItem(codigo, item, aoMudar) {
    if (negado("custo")) return;
    const { value, isConfirmed } = await Swal.fire({
        title: `Custo do ${item.tipo === "S" ? "serviço" : "item"} ${escapar(item.item)}`,
        html: `<p class="small text-muted mb-0">${escapar(item.descricao || "")}${item.tipo === "S" ? "" : `${item.unidade ? ` · por ${escapar(item.unidade)}` : ""}`}. Grava o custo médio e o último custo do item nesta nota (não muda o cadastro do produto nem a comissão).</p>`,
        input: "text", inputValue: item.custo !== undefined && item.custo !== null ? String(Number(item.custo).toFixed(4)).replace(".", ",") : "",
        inputAttributes: { inputmode: "decimal" }, showCancelButton: true, confirmButtonText: "Alterar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (Number.isFinite(Number(String(v || "").replace(/\./g, "").replace(",", "."))) && String(v).trim() !== "" ? undefined : "Informe o custo."),
    });
    if (!isConfirmed) return;
    const custo = Number(String(value).replace(/\./g, "").replace(",", "."));
    const r = await api_requisicao("PUT", url(codigo, `/itens/${item.item}/custo`), { tipo: item.tipo, custo });
    if (!r.ok) return avisarErroApi(r, "Não foi possível alterar o custo");
    toastr["success"](r.mensagem || "Custo alterado.");
    if (aoMudar) aoMudar();
}

/* ------------------------------------------------------------------ destino das parcelas agrupadas */

export async function abrirDestino(codigo, agrupamento, titulo) {
    const $m = janela("Destino das parcelas agrupadas", `${titulo} · agrupamento ${escapar(agrupamento)}`, "modal-lg");
    const r = await api_requisicao("GET", url(codigo, `/destino/${encodeURIComponent(agrupamento)}`));
    if (!r.ok) return falhou($m, r);
    const d = r.dados;
    const linha = (x) => `<tr><td>${escapar(x.parcela)}</td><td class="grid-numero">${escapar(x.documento || "")}</td><td class="text-nowrap">${dataBr(x.vencimento)}</td>
        <td class="text-right grid-numero">${moeda(x.valor)}</td><td class="text-right grid-numero">${x.valor_pago ? moeda(x.valor_pago) : ""}${x.data_pagamento ? `<div class="grid-subtitulo">${dataBr(x.data_pagamento)}</div>` : ""}</td></tr>`;
    $m.find(".modal-body").html(`
        <h6>Títulos gerados pelo agrupamento</h6>
        ${tabela([["Parcela"], ["Documento"], ["Vencimento"], ["Valor", 1], ["Pago", 1]], d.titulos.map(linha), "O agrupamento não gerou títulos.")}
        <h6 class="mt-3">Parcelas que entraram no agrupamento</h6>
        ${tabela([["Parcela"], ["Documento"], ["Vencimento"], ["Valor", 1], ["Pago", 1]], d.origem.map((x) => linha({ ...x, vencimento: "" })), "—")}`);
}

/* ------------------------------------------------------------------ transmissão em lote */

/** Transmite as notas marcadas uma a uma (o mesmo serviço da transmissão individual) e mostra o resultado de cada uma. */
export async function transmitirLote(ids, aoTerminar) {
    if (negado("transmitir-lote")) return;
    if (!ids.length) return toastr["info"]("Marque na grid as notas a transmitir.");
    const { isConfirmed, value } = await Swal.fire({
        icon: "question", title: `Transmitir ${ids.length} ${ids.length === 1 ? "nota" : "notas"}?`,
        html: '<p class="small text-muted">Cada nota é transmitida pela vez, pelo mesmo serviço da transmissão individual. Notas já autorizadas ou canceladas são recusadas pelo serviço.</p><label class="small d-flex align-items-center justify-content-center" style="gap:.4rem"><input type="checkbox" id="rf_lote_email"> Enviar por e-mail ao destinatário depois de autorizar</label>',
        showCancelButton: true, confirmButtonText: "Transmitir", cancelButtonText: "Cancelar",
        preConfirm: () => ({ email: document.getElementById("rf_lote_email").checked }),
    });
    if (!isConfirmed) return;
    const $m = janela("Transmissão em lote", `${ids.length} ${ids.length === 1 ? "nota" : "notas"}`, "modal-lg");
    $m.find(".modal-body").html('<div class="tela-resumo mb-2" id="rf_lote_resumo"></div><div id="rf_lote_lista"></div>');
    const resultados = [];
    const desenhar = () => {
        const ok = resultados.filter((x) => x.ok).length;
        $m.find("#rf_lote_resumo").text(`${resultados.length} de ${ids.length} · ${ok} transmitida${ok === 1 ? "" : "s"} · ${resultados.length - ok} com erro`);
        $m.find("#rf_lote_lista").html(tabela([["Nota"], ["Resultado"]], resultados.map((x) => `<tr><td class="grid-numero">${escapar(x.id)}</td>
            <td>${x.ok ? '<span class="badge badge-success">Transmitida</span>' : '<span class="badge badge-danger">Erro</span>'} <span class="small">${x.mensagem}</span></td></tr>`), ""));
    };
    for (const id of ids) {
        const r = await api_requisicao("POST", "/faturamentos/transmitir", { nota_fiscal_id: id, xml: false, pdf: false, email: !!value.email });
        const dados = (r && r.dados) || {};
        if (!r.ok && r.status === 403) {
            resultados.push({ id, ok: false, mensagem: r.mensagem || "Sem permissão." });
            desenhar();
            break;
        }
        resultados.push({ id, ok: r.ok && !dados.erro, mensagem: escapar(r.ok ? (dados.mensagem || (dados.situacao === "A" ? `Autorizada${dados.numero ? " (nº " + dados.numero + ")" : ""}` : "")) : (r.mensagem || "Falha na comunicação.")) });
        desenhar();
    }
    if (aoTerminar) aoTerminar();
}

/*
 * Cancelar o faturamento de saída (033.03 - Cancelar (Saída)), pelo serviço único da API (POST /faturamentos/:id/cancelar,
 * o mesmo do Cancelar da ordem de faturamento): a nota eletrônica autorizada é cancelada no órgão pelo SysNF e, no Maestria ERP,
 * o estoque volta, os títulos em aberto saem e o pedido é recalculado; a nota fica cancelada com a justificativa.
 * A prévia (GET) diz antes o que acontece ou por que a nota não pode ser cancelada.
 */
const ORGAO = {
    sysnf: "A nota é cancelada no órgão pelo SysNF e depois no Maestria ERP.",
    nenhuma: "A série não tem documento eletrônico: o cancelamento é só no Maestria ERP.",
    ja_cancelada: "O documento já está cancelado no órgão: falta só cancelar no Maestria ERP.",
};

export async function cancelarFaturamento(codigo, aoMudar = () => {}) {
    if (negado("cancelar")) return false;
    Swal.fire({ title: "Conferindo a nota…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const p = await api_requisicao("GET", url(codigo, "/cancelar"));
    if (!p.ok) { avisarErroApi(p, "Não foi possível conferir a nota"); return false; }
    const d = p.dados;
    if (d.ignorada) { await Swal.fire({ icon: "info", title: "Faturamento já cancelado", text: `O faturamento ${d.documento} já está cancelado.` }); return false; }
    if (!d.cancela) {
        await Swal.fire({
            icon: "warning", title: "Não pode ser cancelado pelo Maestria ERP", width: "40rem",
            html: `<p class="text-left small mb-1">O faturamento ${escapar(d.documento)} não pode ser cancelado agora:</p>
                <ul class="text-left small pl-3">${d.motivos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>`,
            confirmButtonText: "Entendi",
        });
        return false;
    }
    const r = await Swal.fire({
        icon: "warning", title: `Cancelar o faturamento ${escapar(d.documento)}?`, input: "textarea", width: "40rem",
        html: `<p class="text-left small mb-1">${escapar(ORGAO[d.orgao] || "")} O estoque volta, os títulos em aberto da nota saem (o título recebido e o da parcela do contrato só são desligados) e o pedido é recalculado. Não pode ser desfeito.</p>`,
        inputLabel: `Justificativa (${d.justificativa.minimo} a ${d.justificativa.maximo} caracteres)`, inputAttributes: { maxlength: d.justificativa.maximo, rows: 3 },
        showCancelButton: true, confirmButtonText: "Cancelar o faturamento", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        inputValidator: (v) => (String(v || "").trim().length < d.justificativa.minimo ? `Escreva pelo menos ${d.justificativa.minimo} caracteres.` : null),
    });
    if (!r.isConfirmed) return false;
    Swal.fire({ title: "Cancelando…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const c = await api_requisicao("POST", url(codigo, "/cancelar"), { justificativa: String(r.value).trim() });
    if (!c.ok) {
        const motivos = c.dados && Array.isArray(c.dados.motivos) ? c.dados.motivos : [];
        if (c.status === 409 && motivos.length) {
            await Swal.fire({ icon: "warning", title: "Não foi cancelado", html: `<ul class="text-left small pl-3">${motivos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>` });
        } else avisarErroApi(c, "Não foi possível cancelar o faturamento");
        if (c.dados && c.dados.cancelada_no_orgao) aoMudar();
        return false;
    }
    Swal.close();
    toastr.success(c.dados.message || "Faturamento cancelado.");
    aoMudar();
    return true;
}
