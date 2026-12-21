import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Parâmetros e Configurações > Integrações > MaestriaTech Marketplace (hub Plug4Market) — página única no padrão de formulário
 * (molde: Magento 2). Empresas: as liberadas ao usuário com a MaestriaTech Marketplace ativada na Loja de integrações
 * (GET /integracoes/ativas). Grava em PUT /integracao/plug4market/empresa/:id (1014.03), testa em POST
 * /integracao/plug4market/testar (1014.06), listas em GET .../opcoes, log em GET .../log; canais de venda (489) em
 * /integracao/plug4market/canais (gravados na hora). A senha nunca volta da API: em branco, mantém a atual.
 * Fila de envio (etapa 3): GET .../fila; "Enviar agora" e "Reenviar" (433.74), "Excluir" (433.76); "Sincronizar agora"
 * (POST .../sincronizar, 433.74; os pedidos só com a 433.75) faz a rodada da rotina: pedidos antes do estoque.
 * Etapa 6c: "Buscar canais dos anúncios" (POST .../empresa/:id/canais/buscar, 1014.03/315.03/433.74): canais em que cada SKU
 * já está à venda na loja, gravados nos anúncios da empresa (acima de 20 anúncios, em segundo plano com aviso no sino).
 */

let empresa = null;
let atual = null;
let alterado = false;
let logOffset = 0;
let filaOffset = 0;
let opcoes = { empresas: [], setores: [], tabelas_preco: [], tipos_recebimento: [], formas_pagamento: [], status: [], caracteristicas: [], canais: [], transacoes: [], series: [], planos_financeiros: [], parcelas_formula: [] };
let canaisCadastro = [];
const FLAGS = ["integracao_automatica", "integrar_preco", "integrar_estoque", "integra_estoque_sincronizar_ped", "sincronizar_pedidos", "sincronizar_orcamentos",
    "sincronizar_pedidos_integrados", "sincronizar_cancelados", "separar_produtos_pedido", "atualiza_pedido_enviado_faturar", "integra_transportadora_estado",
    "atualizar_pedido_ocorren", "imprimir_etiqueta_ao_faturar", "recuperar_etiqueta_ao_faturar", "sincronizar_fulfillment", "aviso_faturamento_fulfillment",
    "integrar_pedidos_estoca", "faturar_pedidos_estoca", "validar_estoque_estoca"];
const SELECTS = ["sku_produto", "campo_descricao_produto", "sincronizar_estoque", "sincronizar_pedidos_orcamentos", "modalidade_frete_pedido", "endereco_pedido"];
const CODIGOS = ["tabela_preco_produto_id", "caracteristica_largura_id", "caracteristica_altura_id", "caracteristica_comprimento_id", "setor_estoque_pedido_id",
    "tipo_recebimento_pedido_id", "forma_pagamento_pedido_id", "tabela_preco_pedido_id", "status_pedido_id", "status_pedido_fulfillment_id", "empresa_parametro_estoca_id"];
const FATURAR = [["FATURAR", "Somente faturar"], ["FATURAR_TRANSMITIR", "Faturar e transmitir a NF-e"], ["FATURAR_RECEBER", "Faturar e receber a NF-e"]];

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const base = () => window.base_url || "";
const p2 = (n) => String(n).padStart(2, "0");
const dataHoraBr = (v) => { if (!v) return ""; const d = new Date(String(v).replace(" ", "T")); return Number.isNaN(d.getTime()) ? "" : `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const bloqueado = (sel) => $(sel).is("[data-sem-permissao]");
const aviso = (acao) => document.querySelector(".tela")?.getAttribute(`data-aviso-${acao}`) || "";
const semPermissao = (acao) => { const a = aviso(acao); if (a) Swal.fire({ icon: "warning", title: "Acesso Negado", html: a }); return !!a; };
const opcao = (lista, valor, texto, vazio) => `<option value="">${escapar(vazio)}</option>` + lista.map((x) => `<option value="${x.codigo}" ${Number(valor) === Number(x.codigo) ? "selected" : ""}>${escapar(texto(x))}</option>`).join("");
const nomeCod = (x) => `${x.codigo} - ${x.nome || ""}`;

function estado(c) {
    let selo;
    if (!c.configurado) selo = '<span class="badge badge-secondary">Não configurada</span>';
    else if (c.ativo !== "S") selo = '<span class="badge badge-secondary">Desligada</span>';
    else if (!c.acesso_completo) selo = '<span class="badge badge-warning">Ligada, falta o acesso</span>';
    else if (c.processado_por !== "WEB") selo = '<span class="badge badge-info">Ligada, pelo SAX desktop</span>';
    else selo = '<span class="badge badge-success"><i class="fas fa-check mr-1"></i>Ligada, pelo Maestria ERP</span>';
    $("#xm_estado").html(selo);
}

function avisoTrava() {
    const web = $("input[name=xm_processado]:checked").val() === "WEB";
    $("#xm_aviso_trava").toggleClass("alert-info", !web).toggleClass("alert-warning", web).html(web
        ? '<i class="fas fa-exclamation-triangle mr-1"></i><b>A integração desta empresa passa a ser feita pelo Maestria ERP.</b> O SAX desktop deixa de processar esta empresa — nunca os dois ao mesmo tempo, para o mesmo pedido não entrar duas vezes nem o estoque ser enviado em dobro. Pelo Maestria ERP: a importação dos pedidos dos canais, o envio do catálogo (cadastro dos produtos, anúncios e fotos), do estoque e do preço e o retorno dos pedidos aos canais (confirmação, nota com a etiqueta, rastreio e entrega). Continua no SAX desktop o fulfillment (Estoca).'
        : '<i class="fas fa-info-circle mr-1"></i>O SAX desktop continua fazendo a integração desta empresa (pedidos, estoque, preço, situação, anúncios e fotos). O Maestria ERP só guarda a configuração e testa a conexão.');
}

function textoToken(t) {
    if (!t) return "";
    const um = (x, nome) => (x && x.possui ? `${nome}: ${x.vencido ? "vencido" : "válido"}${x.validade ? ` até ${dataHoraBr(x.validade)}` : ""}` : "");
    return [um(t.memoria || t.web, "Token do Maestria ERP"), um(t.desktop, "Token do SAX desktop")].filter(Boolean).join(" · ") || "Nenhum token obtido ainda.";
}

function montarListas() {
    $("#xm_tabela_preco_produto_id, #xm_tabela_preco_pedido_id").each(function () { $(this).html(opcao(opcoes.tabelas_preco, null, nomeCod, "Nenhuma")); });
    for (const m of ["largura", "altura", "comprimento"]) $(`#xm_caracteristica_${m}_id`).html(opcao(opcoes.caracteristicas, null, nomeCod, "Não envia"));
    const setoresEmp = opcoes.setores.filter((s) => !s.empresa || Number(s.empresa) === Number(empresa));
    $("#xm_setor_estoque_pedido_id").html(opcao(setoresEmp, null, nomeCod, "Escolha"));
    $("#xm_setores_estoque").html(setoresEmp.length ? setoresEmp.map((s) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input xm-setor" id="xm_setor_${s.codigo}" value="${s.codigo}"><label class="custom-control-label" for="xm_setor_${s.codigo}">${escapar(nomeCod(s))}</label></div>`).join("")
        : '<span class="text-muted small">Nenhum setor de estoque ativo desta empresa.</span>');
    $("#xm_formula").html(opcoes.parcelas_formula.map((p) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input xm-parcela" id="xm_parcela_${p.chave}" value="${p.chave}"><label class="custom-control-label" for="xm_parcela_${p.chave}">${escapar(p.rotulo)}</label></div>`).join(""));
    $("#xm_tipo_recebimento_pedido_id").html(opcao(opcoes.tipos_recebimento, null, nomeCod, "Escolha"));
    $("#xm_forma_pagamento_pedido_id").html(opcao(opcoes.formas_pagamento, null, nomeCod, "Pelo tipo de recebimento"));
    $("#xm_status_pedido_id, #xm_status_pedido_fulfillment_id").each(function () { $(this).html(opcao(opcoes.status, null, nomeCod, "Nenhum")); });
    $("#xm_empresa_parametro_estoca_id").html(opcao(opcoes.empresas, null, nomeCod, "Nenhuma"));
}

// ------------------------------------------------------------------------------- vendedores por canal

function linhaVendedor(v = {}) {
    const canais = canaisCadastro.filter((c) => c.ativo === "S" || String(c.canal_venda_id) === String(v.canal));
    const opCanal = `<option value="">Escolha</option>` + canais.map((c) => `<option value="${c.canal_venda_id}" ${String(c.canal_venda_id) === String(v.canal) ? "selected" : ""}>${escapar(`${c.canal_venda_id} - ${c.descricao}`)}</option>`).join("")
        + (v.canal && !canais.some((c) => String(c.canal_venda_id) === String(v.canal)) ? `<option value="${escapar(v.canal)}" selected>${escapar(v.canal)} (sem cadastro)</option>` : "");
    return `<tr>
        <td><select class="form-control form-control-sm v-canal" aria-label="Canal">${opCanal}</select></td>
        <td><div class="input-group input-group-sm"><input type="hidden" class="v-vendedor" value="${v.vendedor_id || ""}"><input type="text" class="form-control v-vendedor-texto" readonly value="${escapar(v.vendedor_id ? `${v.vendedor_id} - ${v.vendedor_nome || ""}` : "")}" placeholder="Escolha" aria-label="Vendedor">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary btn-v-vendedor" aria-label="Buscar vendedor"><i class="fas fa-search"></i></button></div></div></td>
        <td><select class="form-control form-control-sm v-tipo" aria-label="Tipo de recebimento">${opcao(opcoes.tipos_recebimento, v.tipo_recebimento_id, nomeCod, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm v-forma" aria-label="Forma de pagamento">${opcao(opcoes.formas_pagamento, v.forma_pagamento_id, nomeCod, "Pelo tipo de recebimento")}</select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-v-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const vendedorVazio = () => '<tr class="vazio"><td colspan="5" class="text-muted">Nenhum canal ligado a vendedor: os pedidos usam o vendedor e o tipo de recebimento padrão.</td></tr>';

// ---------------------------------------------------------------------------------------- canais (489)

function desenharCanais(usados) {
    const marcados = new Set((usados || []).map(Number));
    $("#xm_canais").html(canaisCadastro.length ? canaisCadastro.map((c) => `<tr data-id="${c.id}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input xm-canal" id="xm_canal_${c.id}" value="${c.id}" ${marcados.has(Number(c.id)) ? "checked" : ""}><label class="custom-control-label" for="xm_canal_${c.id}"><span class="sr-only">Usar</span></label></div></td>
        <td><span class="grid-titulo">${escapar(c.descricao)}</span><div class="grid-subtitulo">código no marketplace <span class="grid-numero">${c.canal_venda_id}</span></div></td>
        <td class="d-none d-md-table-cell">${escapar({ NENHUM: "—", CLASSICO: "Clássico", PREMIUM: "Premium" }[c.tipo_listagem] || "—")}</td>
        <td class="d-none d-md-table-cell">${escapar(c.tabela_preco_nome || "—")}</td>
        <td>${c.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'}</td>
        <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-light border btn-canal-editar" title="Alterar" aria-label="Alterar"><i class="fas fa-pen"></i></button>
            <button type="button" class="btn btn-sm btn-light border btn-canal-excluir" title="Excluir" aria-label="Excluir"><i class="fas fa-trash"></i></button></td></tr>`).join("")
        : '<tr><td colspan="6" class="text-muted">Nenhum canal cadastrado.</td></tr>');
    montarBuscaCanais();
}

/** Canal e tabela do "Buscar canais dos anúncios" (etapa 6c), mantendo o que já estava escolhido. */
function montarBuscaCanais() {
    const canal = $("#xm_busca_canal").val() || "";
    $("#xm_busca_canal").html('<option value="">Todos os canais</option>' + canaisCadastro.filter((c) => c.ativo !== "N")
        .map((c) => `<option value="${c.id}">${escapar(c.descricao)}${c.tipo_listagem && c.tipo_listagem !== "NENHUM" ? ` (${c.tipo_listagem === "CLASSICO" ? "Clássico" : "Premium"})` : ""}</option>`).join("")).val(canal);
    if (!$("#xm_busca_canal").val()) $("#xm_busca_canal").val("");
    const tabela = $("#xm_busca_tabela").val() || $("#xm_tabela_preco_produto_id").val() || "";
    $("#xm_busca_tabela").html(opcao(opcoes.tabelas_preco, tabela, nomeCod, "Escolha…"));
}

async function buscarCanaisAnuncios() {
    const tabela = Number($("#xm_busca_tabela").val()) || 0;
    if (!tabela) {
        await Swal.fire({ icon: "info", title: "Escolha a tabela de preços", text: "Os canais incluídos nos anúncios recebem a tabela de preços escolhida." });
        $("#xm_busca_tabela").trigger("focus");
        return;
    }
    const canal = canaisCadastro.find((c) => String(c.id) === String($("#xm_busca_canal").val()));
    const ok = await Swal.fire({
        icon: "question", title: "Buscar os canais dos anúncios?", showCancelButton: true, confirmButtonText: "Buscar", cancelButtonText: "Voltar",
        html: `Os anúncios de produtos e padronizados da empresa ${escapar(empresa)} com SKU serão consultados na MaestriaTech Marketplace e receberão ${canal ? `o canal <b>${escapar(canal.descricao)}</b>` : "os canais"} em que já estão à venda. Nenhum canal é tirado.`,
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btn_xm_buscar_canais").prop("disabled", true);
    const r = await api_requisicao("POST", `/integracao/plug4market/empresa/${empresa}/canais/buscar`, { tabela_preco_id: tabela, canal_id: canal ? Number(canal.id) : null });
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os canais");
    const x = r.dados;
    const lista = (titulo, itens, max = 10) => (itens && itens.length ? `<p class="text-left small mb-1 mt-2"><b>${titulo} (${itens.length})</b></p><ul class="text-left small mb-0">${itens.slice(0, max).map((i) => `<li>${escapar(i)}</li>`).join("")}${itens.length > max ? "<li>…</li>" : ""}</ul>` : "");
    if (x.segundo_plano) return Swal.fire({ icon: "info", title: "Buscando os canais", text: x.message });
    const resumo = !x.total ? escapar(x.message)
        : `${x.consultados} anúncio(s) consultado(s). ${x.anuncios_alterados ? `${x.anuncios_alterados} anúncio(s) atualizado(s): ${x.canais_incluidos} canal(is) incluído(s) e ${x.anuncios_ml} anúncio(s) do Mercado Livre ligado(s).` : "Os anúncios e canais estão atualizados. Nenhuma alteração foi feita."}`;
    Swal.fire({
        icon: (x.erros || []).length || (x.avisos || []).length ? "warning" : "success", title: "Canais dos anúncios",
        html: `${resumo}${lista("SKU não encontrado na MaestriaTech Marketplace", x.nao_encontrados, 20)}${lista("Erros", x.erros)}${lista("Atenção", x.avisos)}`,
    });
}

async function carregarCanais() {
    const r = await api_requisicao("GET", "/integracao/plug4market/canais");
    canaisCadastro = r.ok ? (r.dados.data || []) : [];
    if (!r.ok) $("#xm_canais").html(`<tr><td colspan="6" class="text-muted">${escapar(r.mensagem || "Sem acesso aos canais de venda.")}</td></tr>`);
}

async function formularioCanal(c = null) {
    if (semPermissao(c ? "canal-alterar" : "canal-novo")) return;
    const tabelas = opcao(opcoes.tabelas_preco, c && c.tabela_preco_id, nomeCod, "A do produto");
    const r = await Swal.fire({
        title: c ? "Alterar canal de venda" : "Novo canal de venda", showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar", focusConfirm: false,
        html: `<div class="text-left">
            <div class="form-group"><label for="cv_codigo" class="obrigatorio">Código do canal no marketplace</label><input id="cv_codigo" type="number" min="1" class="form-control" value="${c ? c.canal_venda_id : ""}"></div>
            <div class="form-group"><label for="cv_descricao" class="obrigatorio">Descrição</label><input id="cv_descricao" class="form-control" maxlength="255" value="${escapar(c ? c.descricao : "")}"></div>
            <div class="form-group"><label for="cv_tipo">Tipo de anúncio</label><select id="cv_tipo" class="form-control">${[["NENHUM", "Nenhum"], ["CLASSICO", "Clássico"], ["PREMIUM", "Premium"]].map(([v, t]) => `<option value="${v}" ${c && c.tipo_listagem === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
            <div class="form-group"><label for="cv_tabela">Tabela de preços do canal</label><select id="cv_tabela" class="form-control">${tabelas}</select></div>
            <div class="custom-control custom-switch mb-2"><input type="checkbox" class="custom-control-input" id="cv_frete" ${!c || c.importar_valor_frete !== "N" ? "checked" : ""}><label class="custom-control-label" for="cv_frete">Importar o valor do frete dos pedidos</label></div>
            <div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="cv_ativo" ${!c || c.ativo !== "N" ? "checked" : ""}><label class="custom-control-label" for="cv_ativo">Ativo</label></div></div>`,
        didOpen: () => $("#cv_codigo").trigger("focus"),
        preConfirm: async () => {
            const corpo = {
                canal_venda_id: $("#cv_codigo").val(), descricao: $("#cv_descricao").val().trim(), tipo_listagem: $("#cv_tipo").val(), tabela_preco_id: $("#cv_tabela").val() || null,
                importar_valor_frete: $("#cv_frete").is(":checked") ? "S" : "N", ativo: $("#cv_ativo").is(":checked") ? "S" : "N",
            };
            const faltam = [!(Number(corpo.canal_venda_id) > 0) && "o código do canal", !corpo.descricao && "a descrição"].filter(Boolean);
            if (faltam.length) { Swal.showValidationMessage(`Informe ${faltam.join(" e ")}.`); return false; }
            const resp = await api_requisicao(c ? "PUT" : "POST", c ? `/integracao/plug4market/canais/${c.id}` : "/integracao/plug4market/canais", corpo);
            if (!resp.ok) { Swal.showValidationMessage(resp.mensagem || "Não foi possível salvar o canal."); return false; }
            return resp;
        },
    });
    if (!r.isConfirmed) return;
    const usados = canaisMarcados();
    await carregarCanais();
    desenharCanais(usados);
    toastr.success(r.value.dados.message);
}

async function excluirCanal(c) {
    if (semPermissao("canal-excluir")) return;
    const ok = await Swal.fire({ icon: "warning", title: `Excluir o canal "${c.descricao}"?`, text: "O canal sai do cadastro de todas as empresas.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/integracao/plug4market/canais/${c.id}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível excluir o canal");
    const usados = canaisMarcados().filter((id) => id !== Number(c.id));
    await carregarCanais();
    desenharCanais(usados);
    toastr.success(r.dados.message);
}
const canaisMarcados = () => $(".xm-canal:checked").map(function () { return Number($(this).val()); }).get();

// ------------------------------------------------------------------------------- faturamento por canal

function linhaFaturamento(f = {}) {
    const emp = f.empresa_id || empresa;
    const transacoes = opcoes.transacoes.filter((t) => Number(t.empresa) === Number(emp));
    const series = opcoes.series.filter((s) => Number(s.empresa) === Number(emp));
    return `<tr>
        <td><select class="form-control form-control-sm f-canal" aria-label="Canal">${opcao(canaisCadastro.map((c) => ({ codigo: c.id, nome: c.descricao })), f.canal_id, (c) => c.nome, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm f-empresa" aria-label="Empresa">${opcao(opcoes.empresas, emp, nomeCod, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm f-transacao" aria-label="Transação">${opcao(transacoes, f.transacao_id, nomeCod, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm f-serie" aria-label="Série">${opcao(series, f.serie_id, (s) => `${s.codigo} - ${s.nome || s.serie || ""}`, "Escolha")}</select></td>
        <td><select class="form-control form-control-sm f-plano" aria-label="Plano financeiro">${opcao(opcoes.planos_financeiros, f.plano_financeiro_id, nomeCod, "Nenhum")}</select></td>
        <td><select class="form-control form-control-sm f-faturar" aria-label="Faturar">${FATURAR.map(([v, t]) => `<option value="${v}" ${f.faturar === v ? "selected" : ""}>${t}</option>`).join("")}</select></td>
        <td><select class="form-control form-control-sm f-fulfillment" aria-label="Fulfillment"><option value="N">Não</option><option value="S" ${f.fulfillment === "S" ? "selected" : ""}>Sim</option></select></td>
        <td><select class="form-control form-control-sm f-buscar-cnpj" aria-label="Só a empresa do CNPJ emitente da nota" title="Sim: a linha vale só quando a empresa dela é a do CNPJ emitente da nota que o marketplace mandou"><option value="N">Não</option><option value="S" ${f.buscar_cnpj === "S" ? "selected" : ""}>Sim</option></select></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-f-remover" title="Remover" aria-label="Remover"><i class="fas fa-trash"></i></button></td></tr>`;
}
const faturamentoVazio = () => '<tr class="vazio"><td colspan="9" class="text-muted">Nenhuma regra de faturamento por canal.</td></tr>';

// ---------------------------------------------------------------------------------------------- tela

function preencher(c) {
    atual = c;
    $("#xm_ativo").prop("checked", c.ativo === "S");
    $(`input[name=xm_processado][value=${c.processado_por === "WEB" ? "WEB" : "DESKTOP"}]`).prop("checked", true);
    $("#xm_url").val(c.url || "");
    $("#xm_usuario").val(c.usuario || "");
    $("#xm_senha").val("").attr("placeholder", c.possui_senha ? (c.credenciais_do_desktop ? "•••••• a do SAX desktop" : "•••••• configurada") : "Não configurada");
    $("#xm_token").text(textoToken(c.token));
    for (const k of FLAGS) $(`#xm_${k}`).prop("checked", c[k] === "S");
    for (const k of SELECTS) $(`#xm_${k}`).val(c[k]);
    for (const k of CODIGOS) {
        if (c[k] && !$(`#xm_${k} option[value="${c[k]}"]`).length) $(`#xm_${k}`).append(`<option value="${c[k]}">${c[k]} (inativo)</option>`);
        $(`#xm_${k}`).val(c[k] ? String(c[k]) : "");
    }
    $("#xm_fator_peso").val(c.fator_peso ? String(c.fator_peso).replace(".", ",") : "");
    $("#xm_seller_id_mercado_livre").val(c.seller_id_mercado_livre || "");
    $("#xm_data_integracao_cancelados").val(c.data_integracao_cancelados ? c.data_integracao_cancelados.slice(0, 16).replace(" ", "T") : "");
    $("#xm_ultima_integracao").text(c.data_ultima_integracao_pedido ? dataHoraBr(c.data_ultima_integracao_pedido) : "nenhuma");
    $("#xm_vendedor_padrao_id").val(c.vendedor_padrao_id || "");
    $("#xm_vendedor_texto").val(c.vendedor_padrao_id ? `${c.vendedor_padrao_id} - ${c.vendedor_padrao_nome || ""}` : "");
    $("#xm_transportador_padrao_id").val(c.transportador_padrao_id || "");
    $("#xm_transportador_texto").val(c.transportador_padrao_id ? `${c.transportador_padrao_id} - ${c.transportador_padrao_nome || ""}` : "");
    $(".xm-parcela").prop("checked", false);
    (c.formula_parcelas || []).forEach((p) => $(`#xm_parcela_${p}`).prop("checked", true));
    $(".xm-setor").prop("checked", false);
    (c.setores_estoque || []).forEach((s) => {
        if (!$(`#xm_setor_${s.setor}`).length) $("#xm_setores_estoque").append(`<div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input xm-setor" id="xm_setor_${s.setor}" value="${s.setor}"><label class="custom-control-label" for="xm_setor_${s.setor}">${escapar(`${s.setor} - ${s.nome || "inativo"}`)}</label></div>`);
        $(`#xm_setor_${s.setor}`).prop("checked", true);
    });
    $(`input[name=xm_fotos][value=${c.fotos_origem === "URL" ? "URL" : "FTP"}]`).prop("checked", true);
    $("#xm_ftp").html([["Servidor FTP", c.ftp_servidor], ["Usuário do FTP", c.ftp_usuario], ["Senha do FTP", c.ftp_possui_senha ? "configurada no SAX desktop" : ""], ["Endereço das imagens", c.ftp_url_imagens]]
        .map(([r, v]) => `<dt class="col-sm-4">${r}</dt><dd class="col-sm-8">${escapar(v || "—")}</dd>`).join(""));
    $("#xm_vendedores").html((c.vendedores || []).map(linhaVendedor).join("") || vendedorVazio());
    desenharCanais(c.canais);
    $("#xm_faturamento").html((c.faturamento || []).map(linhaFaturamento).join("") || faturamentoVazio());
    $("#xm_bloco_formula").toggleClass("d-none", c.sincronizar_estoque !== "ESTOQUE_CUSTOMIZADO");
    const amb = c.ambiente || {};
    const avisos = [];
    if (!amb.chamadas_liberadas) avisos.push("As chamadas à MaestriaTech Marketplace estão desligadas neste servidor da API (liberação feita pelo suporte da MaestriaTech).");
    if (amb.cifra_configurada === false) avisos.push("A chave de criptografia das integrações não está configurada no servidor: a senha não pode ser gravada. Fale com o suporte da MaestriaTech.");
    if (c.erro_credenciais) avisos.push(c.erro_credenciais);
    $("#xm_ambiente").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const cont = c.contagens || {};
    $("#xm_contagens [data-cont]").each(function () { const v = cont[$(this).data("cont")]; $(this).text(v === undefined || v === null ? "–" : Number(v).toLocaleString("pt-BR")); });
    estado(c);
    avisoTrava();
    alterado = false;
}

function dadosTela() {
    const n = (sel) => ($(sel).val() ? Number($(sel).val()) : null);
    const d = {
        ativo: $("#xm_ativo").is(":checked") ? "S" : "N", processado_por: $("input[name=xm_processado]:checked").val() || "DESKTOP",
        url: $("#xm_url").val().trim(), usuario: $("#xm_usuario").val().trim(), fotos_origem: $("input[name=xm_fotos]:checked").val() || "FTP",
        fator_peso: $("#xm_fator_peso").val().trim() || null, seller_id_mercado_livre: $("#xm_seller_id_mercado_livre").val().trim(),
        data_integracao_cancelados: $("#xm_data_integracao_cancelados").val() ? $("#xm_data_integracao_cancelados").val().replace("T", " ") : null,
        vendedor_padrao_id: n("#xm_vendedor_padrao_id"), transportador_padrao_id: n("#xm_transportador_padrao_id"),
        formula_parcelas: $(".xm-parcela:checked").map(function () { return $(this).val(); }).get(),
        setores_estoque: $(".xm-setor:checked").map(function () { return Number($(this).val()); }).get(),
        canais: canaisMarcados(),
        vendedores: $("#xm_vendedores tr").not(".vazio").map(function () {
            const t = $(this);
            return { canal: t.find(".v-canal").val(), vendedor_id: Number(t.find(".v-vendedor").val()) || null, tipo_recebimento_id: Number(t.find(".v-tipo").val()) || null, forma_pagamento_id: Number(t.find(".v-forma").val()) || null };
        }).get(),
        faturamento: $("#xm_faturamento tr").not(".vazio").map(function () {
            const t = $(this);
            return {
                canal_id: Number(t.find(".f-canal").val()) || null, empresa_id: Number(t.find(".f-empresa").val()) || null, transacao_id: Number(t.find(".f-transacao").val()) || null,
                serie_id: Number(t.find(".f-serie").val()) || null, plano_financeiro_id: Number(t.find(".f-plano").val()) || null, faturar: t.find(".f-faturar").val(), fulfillment: t.find(".f-fulfillment").val(), buscar_cnpj: t.find(".f-buscar-cnpj").val(),
            };
        }).get(),
    };
    for (const k of FLAGS) d[k] = $(`#xm_${k}`).is(":checked") ? "S" : "N";
    for (const k of SELECTS) d[k] = $(`#xm_${k}`).val();
    for (const k of CODIGOS) d[k] = n(`#xm_${k}`);
    const senha = $("#xm_senha").val();
    if (senha) d.senha = senha;
    return d;
}

function validar(d) {
    const p = [];
    if (d.url && !/^https?:\/\/\S+/i.test(d.url)) p.push(["xm_url", "Endereço da MaestriaTech Marketplace: comece com https://"]);
    if (d.ativo === "S") {
        if (!d.url) p.push(["xm_url", "Para ligar, informe o endereço da MaestriaTech Marketplace"]);
        if (!d.usuario) p.push(["xm_usuario", "Para ligar, informe o usuário"]);
        if (!d.senha && !(atual && atual.possui_senha)) p.push(["xm_senha", "Para ligar, informe a senha"]);
    }
    if (d.fator_peso && !(Number(String(d.fator_peso).replace(",", ".")) > 0)) p.push(["xm_fator_peso", "Fator de multiplicação do peso: informe um número maior que zero"]);
    if (d.sincronizar_estoque === "ESTOQUE_CUSTOMIZADO" && !d.formula_parcelas.length) p.push(["xm_formula", "Com o estoque customizado, marque ao menos uma parcela da fórmula"]);
    if (d.ativo === "S" && d.processado_por === "WEB") {
        if ((d.sincronizar_pedidos === "S" || d.sincronizar_orcamentos === "S") && !d.tipo_recebimento_pedido_id) p.push(["xm_tipo_recebimento_pedido_id", "Para importar os pedidos pelo Maestria ERP, escolha o tipo de recebimento padrão"]);
        if (d.integrar_estoque === "S" && !d.setores_estoque.length) p.push(["xm_setores_estoque", "Para enviar o estoque pelo Maestria ERP, marque ao menos um setor de estoque"]);
    }
    const vistos = new Set();
    d.vendedores.forEach((v, i) => {
        const r = `Vendedores por canal, linha ${i + 1}`;
        if (!v.canal) p.push(["xm_vendedores", `${r}: escolha o canal`]);
        else if (vistos.has(v.canal)) p.push(["xm_vendedores", `${r}: o canal aparece duas vezes`]);
        vistos.add(v.canal);
        if (!v.vendedor_id) p.push(["xm_vendedores", `${r}: escolha o vendedor`]);
        if (!v.tipo_recebimento_id) p.push(["xm_vendedores", `${r}: escolha o tipo de recebimento`]);
    });
    d.faturamento.forEach((f, i) => {
        const r = `Faturamento por canal, linha ${i + 1}`;
        if (!f.canal_id) p.push(["xm_faturamento", `${r}: escolha o canal`]);
        if (!f.empresa_id) p.push(["xm_faturamento", `${r}: escolha a empresa`]);
        if (!f.transacao_id) p.push(["xm_faturamento", `${r}: escolha a transação`]);
        if (!f.serie_id) p.push(["xm_faturamento", `${r}: escolha a série`]);
    });
    $("#form_xm .is-invalid").removeClass("is-invalid");
    if (!p.length) return true;
    p.forEach(([id]) => $("#" + id).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a integração", html: `<ul class="text-left mb-0">${p.map(([, m]) => `<li>${escapar(m)}</li>`).join("")}</ul>` })
        .then(() => { const alvo = $("#" + p[0][0]); alvo.closest(".collapse").collapse("show"); alvo.trigger("focus"); });
    return false;
}

function mostrarResultado(tipo, html) {
    $("#xm_resultado_teste").removeClass("d-none alert-success alert-warning alert-danger").addClass(`alert-${tipo}`).html(html);
}

async function testar() {
    const d = dadosTela();
    $("#btn_xm_testar, #btn_xm_testar_conexao").prop("disabled", true);
    mostrarResultado("warning", '<i class="fas fa-spinner fa-spin mr-1"></i> Testando o acesso à MaestriaTech Marketplace...');
    const r = await api_requisicao("POST", "/integracao/plug4market/testar", { empresa_id: empresa, url: d.url, usuario: d.usuario, senha: d.senha });
    $("#btn_xm_testar, #btn_xm_testar_conexao").prop("disabled", false);
    if (!r.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${r.dados && r.dados.message ? r.dados.message : "Não foi possível testar."}`);
    const t = r.dados;
    if (!t.ok) return mostrarResultado("danger", `<i class="fas fa-times-circle mr-1"></i> ${escapar(t.motivo)}`);
    const origem = { login: "acesso feito com o usuário e a senha", refresh: "acesso renovado", memoria: "acesso já obtido", gravado: "acesso já obtido" }[t.token && t.token.origem] || "acesso aceito";
    mostrarResultado(t.avisos && t.avisos.length ? "warning" : "success", `<i class="fas fa-check-circle mr-1"></i> <b>Conectado</b> (${origem}). A loja desta empresa respondeu: ${Number(t.pedidos_na_pagina || 0)} pedido(s) criado(s) na primeira página.`
        + (t.avisos || []).map((a) => `<br><small>${escapar(a)}</small>`).join("")
        + (alterado ? '<br><small>O teste usou os dados da tela. Clique em <b>Salvar</b> para gravá-los.</small>' : ""));
    if ($("#secao_log").hasClass("show")) carregarLog(true);
}

async function carregar() {
    const c = await api_requisicao("GET", `/integracao/plug4market/empresa/${empresa}`);
    if (!c.ok) return avisarErroApi(c, "Não foi possível carregar a integração");
    preencher(c.dados);
}

async function salvar() {
    if (bloqueado("#btn_xm_salvar")) return;
    const d = dadosTela();
    if (!validar(d)) return;
    const mudouTrava = atual && atual.processado_por !== d.processado_por;
    if (mudouTrava) {
        const c = await Swal.fire({
            icon: "warning", title: d.processado_por === "WEB" ? "Passar a integração para o Maestria ERP?" : "Voltar a integração para o SAX desktop?", showCancelButton: true,
            confirmButtonText: "Sim, passar", cancelButtonText: "Voltar",
            text: d.processado_por === "WEB" ? "O SAX desktop deixa de processar esta empresa. Nunca os dois ao mesmo tempo." : "O SAX desktop volta a processar esta empresa e o Maestria ERP para.",
        });
        if (!c.isConfirmed) return;
    }
    const $b = $("#btn_xm_salvar").prop("disabled", true);
    const r = await api_requisicao("PUT", `/integracao/plug4market/empresa/${empresa}`, d);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, "Não foi possível salvar a integração");
    toastr.success(r.dados.message);
    await carregar();
}

async function carregarLog(doInicio) {
    if (doInicio) { logOffset = 0; $("#xm_log").empty(); }
    const r = await api_requisicao("GET", `/integracao/plug4market/empresa/${empresa}/log?offset=${logOffset}&limit=25${$("#xm_log_erros").is(":checked") ? "&erros=1" : ""}`);
    if (!r.ok) return $("#xm_log").html('<tr><td colspan="4" class="text-muted">Sem acesso ao log.</td></tr>');
    const lista = r.dados.data || [];
    $("#xm_log").append(lista.map((l) => `<tr>
        <td class="text-nowrap">${dataHoraBr(l.data)}</td>
        <td><span class="grid-numero">${escapar(l.metodo)} ${escapar(l.rota)}</span>${l.origem ? `<div class="grid-subtitulo">${escapar(l.origem)}${l.tentativa > 1 ? ` · tentativa ${l.tentativa}` : ""}</div>` : ""}</td>
        <td>${l.erro ? `<span class="badge badge-danger">${l.status || "sem resposta"}</span> <span class="small">${escapar(l.resumo || "")}</span>` : `<span class="badge badge-success">${l.status}</span>`}</td>
        <td class="text-right text-nowrap">${(Number(l.duracao_ms) / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s</td></tr>`).join(""));
    if (!$("#xm_log tr").length) $("#xm_log").html('<tr><td colspan="4" class="text-muted">Nenhuma chamada registrada.</td></tr>');
    logOffset += lista.length;
    $("#xm_log_total").text(`${Number(r.dados.total).toLocaleString("pt-BR")} chamada(s)`);
    $("#btn_xm_log_mais").toggleClass("d-none", logOffset >= Number(r.dados.total));
}

// ------------------------------------------------------------------------------------------------ fila

const SELO_FILA = { aguardando: "badge-info", com_erro: "badge-warning", esgotada: "badge-danger", catalogo: "badge-secondary" };
const marcadosFila = () => $(".xm-fila-item:checked").map(function () { return Number($(this).val()); }).get();
function atualizarBotoesFila() {
    const n = marcadosFila().length;
    if (!bloqueado("#btn_fila_reenviar")) $("#btn_fila_reenviar").prop("disabled", !n).html(`<i class="fas fa-redo mr-1"></i> Reenviar${n ? ` (${n})` : ""}`);
    if (!bloqueado("#btn_fila_excluir")) $("#btn_fila_excluir").prop("disabled", !n).html(`<i class="fas fa-trash mr-1"></i> Excluir${n ? ` (${n})` : ""}`);
}

async function carregarFila(doInicio) {
    if (doInicio) { filaOffset = 0; $("#xm_fila").empty(); $("#xm_fila_todos").prop("checked", false); }
    const situacao = $("#xm_fila_situacao").val();
    const r = await api_requisicao("GET", `/integracao/plug4market/empresa/${empresa}/fila?offset=${filaOffset}&limit=50${situacao ? `&situacao=${encodeURIComponent(situacao)}` : ""}`);
    if (!r.ok) return $("#xm_fila").html('<tr><td colspan="5" class="text-muted">Sem acesso à fila.</td></tr>');
    const lista = r.dados.data || [];
    // No celular só ficam a caixa e "O que": a situação, o resultado e as datas descem para dentro dela
    const selo = (l, quebra = "") => `<span class="badge ${quebra}${SELO_FILA[l.situacao] || "badge-secondary"}">${escapar(l.situacao_nome)}</span>`;
    const datas = (l) => `${dataHoraBr(l.data_cadastro)}${l.data_integracao ? ` · tentado ${dataHoraBr(l.data_integracao)}` : ""}`;
    $("#xm_fila").append(lista.map((l) => `<tr>
        <td><input type="checkbox" class="xm-fila-item" value="${l.id}" aria-label="Marcar"></td>
        <td class="text-wrap"><span class="grid-titulo">${escapar(l.objeto_nome)}</span><div class="grid-subtitulo">${escapar(l.descricao || "")}<span class="grid-numero"> · ${l.id_objeto}</span></div>
            <div class="d-md-none mt-1">${selo(l, "text-wrap text-left ")}${l.tentativas ? ` <small class="text-muted">${l.tentativas} tentativa(s)</small>` : ""}
            ${l.resultado ? `<div class="small text-break mt-1">${escapar(l.resultado)}</div>` : ""}<div class="grid-subtitulo">Desde ${datas(l)}</div></div></td>
        <td class="d-none d-md-table-cell">${selo(l)}${l.tentativas ? `<div class="grid-subtitulo">${l.tentativas} tentativa(s)</div>` : ""}</td>
        <td class="d-none d-md-table-cell small text-wrap text-break" style="min-width:220px">${escapar(l.resultado || "—")}</td>
        <td class="d-none d-md-table-cell text-right text-nowrap small">${dataHoraBr(l.data_cadastro)}${l.data_integracao ? `<div class="grid-subtitulo">tentado ${dataHoraBr(l.data_integracao)}</div>` : ""}</td></tr>`).join(""));
    if (!$("#xm_fila tr").length) $("#xm_fila").html('<tr><td colspan="5" class="text-muted">Nada na fila: o marketplace está em dia.</td></tr>');
    filaOffset += lista.length;
    const c = r.dados.contagem || {};
    $("#xm_fila_resumo").text(`${Number(c.total || 0).toLocaleString("pt-BR")} na fila · ${c.com_erro || 0} com erro · ${c.esgotada || 0} aguardando você${c.catalogo ? ` · ${c.catalogo} só pelo SAX desktop` : ""}`);
    $("#btn_fila_mais").toggleClass("d-none", filaOffset >= Number(r.dados.total));
    atualizarBotoesFila();
}

async function acaoFila(botao, metodo, rota, corpo, titulo) {
    if (bloqueado(botao)) return;
    const $b = $(botao).prop("disabled", true);
    const r = await api_requisicao(metodo, `/integracao/plug4market/empresa/${empresa}${rota}`, corpo);
    $b.prop("disabled", false);
    if (!r.ok) return avisarErroApi(r, titulo);
    const itens = ((r.dados.fila && r.dados.fila.itens) || r.dados.itens || []).filter((i) => !i.ok);
    Swal.fire({
        icon: itens.length ? "warning" : "success", title: titulo.replace("Não foi possível ", "").replace(/^./, (x) => x.toUpperCase()),
        html: `${escapar(r.dados.message)}${itens.length ? `<ul class="text-left small mt-2">${itens.slice(0, 8).map((i) => `<li>${escapar(i.mensagem)}</li>`).join("")}</ul>` : ""}`,
    });
    carregarFila(true);
    atualizarBotoesFila();
}

function semEmpresa(titulo, texto) {
    $("#form_xm").addClass("d-none");
    $("#sem_empresa_titulo").text(titulo);
    $("#sem_empresa_texto").text(texto);
    $("#xm_sem_empresa").removeClass("d-none");
}

async function iniciar() {
    const pedida = $("#empresa_inicial").val();
    const r = await api_requisicao("GET", "/integracoes/ativas");
    if (!r.ok) {
        semEmpresa("Não foi possível carregar", "Não foi possível consultar as empresas com a MaestriaTech Marketplace ativada. Tente novamente em instantes.");
        return avisarErroApi(r, "Não foi possível carregar");
    }
    const item = (r.dados.data || []).find((i) => i.chave === "plug4market");
    const empresas = item ? item.empresas : [];
    if (!empresas.length) return semEmpresa("A MaestriaTech Marketplace não está ativada", "Nenhuma empresa liberada para você tem a MaestriaTech Marketplace ativada. Ative-a na Loja de integrações para configurá-la aqui.");
    const escolhida = empresas.find((e) => String(e.codigo) === String(pedida)) || (pedida ? null : empresas[0]);
    if (!escolhida) {
        $("#sem_empresa_loja").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(pedida)}`);
        return semEmpresa("A MaestriaTech Marketplace não está ativada para esta empresa", `A empresa ${pedida} não tem a MaestriaTech Marketplace ativada ou não está liberada para você.`);
    }
    empresa = escolhida.codigo;
    $("#xm_empresa").html(empresas.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join("")).val(String(empresa))
        .prop("disabled", empresas.length < 2)
        .on("change", function () { location.href = `${base()}/param/integracoes/xkey-marketplace/${encodeURIComponent($(this).val())}`; });
    $("#btn_voltar").attr("href", `${base()}/param/integracoes/loja/${encodeURIComponent(empresa)}`);
    try { history.replaceState(null, "", `${base()}/param/integracoes/xkey-marketplace/${empresa}`); } catch (e) { /* outra origem */ }
    $("#form_xm").removeClass("d-none");

    $("#form_xm").on("input change", ".campo-xm, .xm-setor, .xm-parcela, .xm-canal, #xm_vendedores select, #xm_faturamento select", () => { alterado = true; });
    $("input[name=xm_processado]").on("change", avisoTrava);
    $("#xm_sincronizar_estoque").on("change", function () { $("#xm_bloco_formula").toggleClass("d-none", $(this).val() !== "ESTOQUE_CUSTOMIZADO"); });
    $("#btn_xm_vendedor").on("click", () => buscarColaborador({
        titulo: "Vendedor padrão dos pedidos do marketplace",
        aoSelecionar: (c) => { $("#xm_vendedor_padrao_id").val(c.codigo); $("#xm_vendedor_texto").val(textoColaborador(c)); alterado = true; },
        aoLimpar: () => { $("#xm_vendedor_padrao_id, #xm_vendedor_texto").val(""); alterado = true; }, temValor: () => !!$("#xm_vendedor_padrao_id").val(),
    }));
    $("#btn_xm_transportador").on("click", () => buscarFornecedor({
        titulo: "Transportadora padrão",
        aoSelecionar: (f) => { $("#xm_transportador_padrao_id").val(f.codigo); $("#xm_transportador_texto").val(textoFornecedor(f)); alterado = true; },
        aoLimpar: () => { $("#xm_transportador_padrao_id, #xm_transportador_texto").val(""); alterado = true; }, temValor: () => !!$("#xm_transportador_padrao_id").val(),
    }));
    $("#btn_xm_testar, #btn_xm_testar_conexao").on("click", function () { if (!bloqueado(this)) testar(); });
    $("#btn_xm_salvar").on("click", salvar);
    $("#btn_xm_vendedor_novo").on("click", function () { if (bloqueado(this)) return; $("#xm_vendedores tr.vazio").remove(); $("#xm_vendedores").append(linhaVendedor()); alterado = true; });
    $("#xm_vendedores").on("click", ".btn-v-remover", function () { $(this).closest("tr").remove(); if (!$("#xm_vendedores tr").length) $("#xm_vendedores").html(vendedorVazio()); alterado = true; })
        .on("click", ".btn-v-vendedor", function () {
            const tr = $(this).closest("tr");
            buscarColaborador({
                titulo: "Vendedor do canal",
                aoSelecionar: (c) => { tr.find(".v-vendedor").val(c.codigo); tr.find(".v-vendedor-texto").val(textoColaborador(c)); alterado = true; },
                aoLimpar: () => { tr.find(".v-vendedor, .v-vendedor-texto").val(""); alterado = true; }, temValor: () => !!tr.find(".v-vendedor").val(),
            });
        });
    $("#btn_xm_faturamento_novo").on("click", function () { if (bloqueado(this)) return; $("#xm_faturamento tr.vazio").remove(); $("#xm_faturamento").append(linhaFaturamento()); alterado = true; });
    $("#xm_faturamento").on("click", ".btn-f-remover", function () { $(this).closest("tr").remove(); if (!$("#xm_faturamento tr").length) $("#xm_faturamento").html(faturamentoVazio()); alterado = true; })
        .on("change", ".f-empresa", function () {
            const tr = $(this).closest("tr");
            tr.replaceWith(linhaFaturamento({ canal_id: Number(tr.find(".f-canal").val()), empresa_id: Number($(this).val()), plano_financeiro_id: Number(tr.find(".f-plano").val()), faturar: tr.find(".f-faturar").val(), fulfillment: tr.find(".f-fulfillment").val(), buscar_cnpj: tr.find(".f-buscar-cnpj").val() }));
        });
    $("#btn_xm_canal_novo").on("click", () => formularioCanal());
    $("#btn_xm_buscar_canais").on("click", buscarCanaisAnuncios);
    $("#xm_canais").on("click", ".btn-canal-editar", function () { formularioCanal(canaisCadastro.find((c) => String(c.id) === String($(this).closest("tr").data("id")))); })
        .on("click", ".btn-canal-excluir", function () { excluirCanal(canaisCadastro.find((c) => String(c.id) === String($(this).closest("tr").data("id")))); });
    $("#xm_log_erros").on("change", () => carregarLog(true));
    $("#btn_xm_log_mais").on("click", () => carregarLog(false));
    $("#secao_log").one("show.bs.collapse", () => carregarLog(true));
    $("#xm_fila_situacao").on("change", () => carregarFila(true));
    $("#btn_fila_mais").on("click", () => carregarFila(false));
    $("#xm_fila").on("change", ".xm-fila-item", atualizarBotoesFila);
    $("#xm_fila_todos").on("change", function () { $(".xm-fila-item").prop("checked", $(this).is(":checked")); atualizarBotoesFila(); });
    $("#btn_fila_enviar").on("click", () => acaoFila("#btn_fila_enviar", "POST", "/fila/enviar", {}, "Não foi possível enviar a fila"));
    $("#btn_fila_reenviar").on("click", () => acaoFila("#btn_fila_reenviar", "POST", "/fila/reenviar", { ids: marcadosFila() }, "Não foi possível reenviar"));
    $("#btn_fila_excluir").on("click", async () => {
        if (bloqueado("#btn_fila_excluir")) return;
        const ids = marcadosFila();
        const c = await Swal.fire({ icon: "warning", title: `Excluir ${ids.length} pendência(s)?`, text: "O que foi excluído não é enviado ao marketplace. Confirmação, nota, rastreio e entrega excluídos não voltam para a fila.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar" });
        if (c.isConfirmed) acaoFila("#btn_fila_excluir", "DELETE", "/fila", { ids }, "Não foi possível excluir");
    });
    $("#btn_xm_sincronizar").on("click", async () => {
        if (bloqueado("#btn_xm_sincronizar")) return;
        const c = await Swal.fire({ icon: "question", title: "Sincronizar agora?", text: "O Maestria ERP lê os pedidos novos do marketplace e depois envia o estoque, o preço e a situação dos pedidos.", showCancelButton: true, confirmButtonText: "Sincronizar", cancelButtonText: "Voltar" });
        if (!c.isConfirmed) return;
        $("#btn_xm_sincronizar").html('<i class="fas fa-spinner fa-spin mr-1"></i> Sincronizando...');
        await acaoFila("#btn_xm_sincronizar", "POST", "/sincronizar", {}, "Não foi possível sincronizar");
        $("#btn_xm_sincronizar").html('<i class="fas fa-sync-alt mr-1"></i> Sincronizar agora');
    });
    window.addEventListener("beforeunload", (e) => { if (alterado) { e.preventDefault(); e.returnValue = ""; } });

    const o = await api_requisicao("GET", `/integracao/plug4market/empresa/${empresa}/opcoes`);
    if (o.ok) opcoes = { ...opcoes, ...o.dados };
    await carregarCanais();
    montarListas();
    await carregar();
    carregarFila(true);
    iniciarHistorico({ tabela: "integracao_plug4market", registroId: empresa });
}

$(iniciar);
