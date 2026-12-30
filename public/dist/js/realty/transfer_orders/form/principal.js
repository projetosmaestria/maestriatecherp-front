import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { escapar, dataBr, moeda } from "../../../helpers/acoes_registro.js";
import { SITUACOES } from "../utils/listagem.js";
import { TIPOS, CHAVES, tabelaItens, calcularTotais, itensMenu, ligarAcoesOrdem, configurarAcoes } from "../utils/acoes.js";

/*
 * Cadastro da ordem de faturamento de repasse (criar, editar e visualizar), como u_cadastroOrdensContratoAdm.pas:
 *   - empresa, mês de referência (na inclusão sugere o próximo mês; ao mudar, preenche o período do mês e a descrição
 *     "Mês/AAAA"), descrição e o que repassar (nove opções, com as exclusões do desktop) e contratos inativos;
 *   - filtro: período (vencimento do título), proprietários (busca de fornecedor compartilhada) e, só para o
 *     faturamento de loja, a ordem de aluguel;
 *   - "Filtrar" (POST /ordem_repasse/filtrar, não grava nada): traz os itens não repassados e livres; cada item pode
 *     ser tirado da ordem; o percentual da taxa do repasse de extras pode ser mudado; mudar empresa, período,
 *     proprietários, ordem de aluguel, contratos inativos ou marcar uma opção depois de filtrar obriga a filtrar de novo;
 *   - dados para o contas a pagar: data de lançamento, vencimento (não antes do lançamento), tipo de pagamento, conta
 *     financeira e centro de custo;
 *   - em aberto e em prévia pode ser alterada (em prévia, mudar os itens apaga a prévia — a API avisa); faturada ou
 *     cancelada abre só para consultar. Na visualização, o "Mais ações" tem a prévia, o faturamento, a NFS-e, os
 *     relatórios, os ajustes e os estornos (utils/acoes.js).
 * A API confere tudo de novo (422 com a lista dos problemas, 409 para ordem faturada ou item que outro usuário gravou).
 */

const NOMES_MES = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const OPCAO = Object.fromEntries(CHAVES.map((c) => [c, `#${TIPOS[c].opcao}`]));

let modo = "create";
let alterado = false;
let registro = null;
let opcoes = { empresas: [], tipos: [] };
let proprietarios = [];
let itens = Object.fromEntries(CHAVES.map((c) => [c, []]));
// Filtro já aplicado: assinatura (empresa, período, proprietários, ordem de aluguel, inativos) e as opções marcadas
let filtroAplicado = null;
let tiposFiltrados = new Set();
let descricaoAutomatica = "";

const urlBase = () => window.base_url || "";
const leitura = () => modo === "view";
const marcarAlterado = () => { if (!leitura()) alterado = true; };
const lista = (d) => (Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []));
const marcado = (tipo) => $(OPCAO[tipo]).is(":checked");
const hoje = () => new Date().toLocaleDateString("sv-SE");

function diaDoMes(mes, ultimo) {
    if (!/^\d{4}-\d{2}$/.test(mes || "")) return "";
    if (!ultimo) return `${mes}-01`;
    const [ano, m] = mes.split("-").map(Number);
    return `${mes}-${String(new Date(ano, m, 0).getDate()).padStart(2, "0")}`;
}

/** Próximo mês ("AAAA-MM"), como o desktop sugere na inclusão. */
function proximoMes() {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const descricaoDoMes = (mes) => { const [ano, m] = String(mes || "").split("-").map(Number); return ano && m ? `${NOMES_MES[m]}/${ano}` : ""; };

function assinaturaFiltro() {
    return JSON.stringify([
        $("#filial").val() || "", $("#data_pgto_inicial").val() || "", $("#data_pgto_final").val() || "",
        marcado("faturloja") ? (Number($("#ordem_locacao").val()) || 0) : 0, $("#considerar_contratos_inativos").is(":checked"),
        proprietarios.map((p) => Number(p.proprietario)).sort((a, b) => a - b),
    ]);
}

/** Precisa filtrar de novo: mudou empresa/período/proprietários/ordem/inativos, ou marcou uma opção fora do filtro. */
function precisaFiltrar() {
    if (filtroAplicado === null) return true;
    if (filtroAplicado !== assinaturaFiltro()) return true;
    return CHAVES.some((t) => marcado(t) && !tiposFiltrados.has(t));
}

function desenharAlertaFiltro() {
    if (leitura()) return;
    const mostrar = filtroAplicado !== null && precisaFiltrar();
    $("#alerta_filtro").toggleClass("d-none", !mostrar)
        .html(mostrar ? '<i class="fas fa-exclamation-triangle mr-1"></i>A empresa, o período, os proprietários ou as opções mudaram depois do filtro: use "Filtrar" de novo antes de salvar.' : "");
}

/* ---------- Opções que se excluem (OnClick das caixas do desktop) ---------- */

const EXCLUI = {
    garantidos: ["decimos", "recebidos"],
    decimos: ["garantidos", "repasse_extras", "faturloja", "luvas"],
    extras: ["decimos"],
    recebidos: ["garantidos"],
    repasse_extras: ["decimos"],
    faturloja: ["recebidos", "decimos", "decimo_todos"],
    decimo_todos: CHAVES.filter((c) => c !== "decimo_todos"),
    luvas: CHAVES.filter((c) => !["luvas", "cancelados"].includes(c)),
};

/** Habilita/desabilita como o desktop: 13º de todos e Res Sperata vão sozinhos; faturamento de loja tira os recebidos. */
function aplicarBloqueios() {
    if (leitura()) return;
    const desabilitar = new Set();
    if (marcado("decimo_todos")) CHAVES.filter((c) => c !== "decimo_todos").forEach((c) => desabilitar.add(c));
    if (marcado("luvas")) CHAVES.filter((c) => !["luvas", "cancelados"].includes(c)).forEach((c) => desabilitar.add(c));
    if (marcado("faturloja")) desabilitar.add("recebidos");
    CHAVES.forEach((c) => $(OPCAO[c]).prop("disabled", desabilitar.has(c)));
    $("#considerar_contratos_inativos").prop("disabled", marcado("decimo_todos"));
    $("#btn_buscar_ordem_locacao").prop("disabled", !marcado("faturloja"));
    $("#ordem_locacao_texto").prop("disabled", !marcado("faturloja"));
}

function aoMarcarOpcao(tipo) {
    if (marcado(tipo)) (EXCLUI[tipo] || []).forEach((c) => $(OPCAO[c]).prop("checked", false));
    if (tipo === "decimo_todos" && marcado(tipo)) $("#considerar_contratos_inativos").prop("checked", false);
    aplicarBloqueios();
    desenharItens();
    desenharAlertaFiltro();
}

/* ---------- Opções da tela ---------- */

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/ordem_repasse/opcoes");
    const d = r.ok && r.dados ? r.dados : {};
    opcoes = {
        filial_inicial: Number(d.filial_inicial) || 0,
        empresas: Array.isArray(d.empresas) ? d.empresas : [],
        tipos: Array.isArray(d.tipos_recebimento) ? d.tipos_recebimento : [],
        opcao_inicial: d.opcao_inicial || "considerar_titulos",
    };
    opcoes.empresas.forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    opcoes.tipos.forEach((t) => $("#tipo_recebimento").append(new Option(t.texto || `${t.codigo} - ${t.nome}`, t.codigo)));
    if (!r.ok && r.status !== 0) avisarErroApi(r, "Não foi possível carregar as empresas e os tipos de pagamento");
}

function garantirOpcao(seletor, valor, texto) {
    if (!valor || Number(valor) === 0) return;
    if (!$(seletor).find("option").filter((_, o) => o.value === String(valor)).length) $(seletor).append(new Option(texto || String(valor), valor));
    $(seletor).val(String(valor));
}

/* ---------- Proprietários ---------- */

function desenharProprietarios() {
    const $lista = $("#lista_proprietarios");
    if (!proprietarios.length) {
        $lista.html('<span class="text-muted small">Todos os proprietários da empresa.</span>');
        return;
    }
    $lista.html(`<ul class="list-group">${proprietarios.map((p) => `
        <li class="list-group-item d-flex justify-content-between align-items-center py-2" style="gap:.5rem">
            <div style="min-width:0">
                <div class="grid-titulo">${escapar(p.nome || `Fornecedor ${p.proprietario}`)}</div>
                <div class="grid-subtitulo">Código ${escapar(p.proprietario)}${p.fantasia && p.fantasia !== p.nome ? ` · ${escapar(p.fantasia)}` : ""}${p.documento ? ` · ${escapar(p.documento)}` : ""}</div>
            </div>
            ${leitura() ? "" : `<button type="button" class="btn btn-sm btn-light border btn-remover-proprietario" data-proprietario="${escapar(p.proprietario)}" title="Tirar o proprietário do filtro"><i class="fas fa-times"></i></button>`}
        </li>`).join("")}</ul>`);
}

function adicionarProprietario() {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js), com os inativos
    buscarFornecedor({
        titulo: "Adicionar proprietário",
        params: {},
        aoSelecionar: (r) => {
            const codigo = Number(r.codigo);
            if (proprietarios.some((p) => Number(p.proprietario) === codigo)) {
                Swal.fire({ icon: "info", title: "Proprietário já incluído", text: "Este proprietário já está no filtro da ordem." });
                return;
            }
            proprietarios.push({ proprietario: codigo, nome: r.razao_social || nomeFornecedor(r), fantasia: r.nome_fantasia || "", documento: r.cnpj || r.cpf || "" });
            marcarAlterado();
            desenharProprietarios();
            desenharAlertaFiltro();
        },
    });
}

/* ---------- Itens ---------- */

function itensConsiderados() {
    const r = {};
    CHAVES.forEach((t) => { r[t] = marcado(t) || leitura() ? itens[t] : []; });
    return r;
}

function desenharItens() {
    CHAVES.forEach((tipo) => {
        const $card = $(`#card_${tipo}`);
        const temItens = itens[tipo].length > 0;
        // Opção desmarcada some (na consulta, aparece se a ordem tiver itens dela)
        $card.toggleClass("d-none", !(marcado(tipo) || (leitura() && temItens)));
        $card.find(".qtd-itens").text(itens[tipo].length.toLocaleString("pt-BR"));
        if (temItens) {
            $card.find(".lista-itens").removeClass("text-muted small").html(tabelaItens(tipo, itens[tipo], { remover: !leitura(), editarTaxa: !leitura() }));
        } else {
            $card.find(".lista-itens").addClass("text-muted small").text(leitura() ? "Nenhum item." : (tiposFiltrados.has(tipo) ? "Nenhum item encontrado no período." : 'Use "Filtrar" para buscar os itens.'));
        }
    });
    desenharTotais();
}

function desenharTotais() {
    const considerados = itensConsiderados();
    const t = calcularTotais(considerados);
    CHAVES.forEach((c) => $(`#card_${c} .total-itens`).text(moeda(t[c])));
    const usados = CHAVES.filter((c) => marcado(c) || considerados[c].length);
    $("#resumo_totais").html(`${usados.map((c) => `<div class="col-6 col-md-4 col-xl"><div class="form-group"><label>${escapar(TIPOS[c].rotulo)}</label><div class="grid-numero">${moeda(t[c])}</div></div></div>`).join("")}
        <div class="col-12 col-xl"><div class="form-group"><label>Soma dos itens</label><div class="grid-numero h5 mb-0">${moeda(t.geral)}</div></div></div>`);
}

/** "Filtrar": itens não repassados e livres do período (POST /ordem_repasse/filtrar, não grava). */
async function filtrar() {
    const pendentes = [];
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#data_pgto_final").val()) pendentes.push({ campo: "#data_pgto_final", texto: "Data final do período" });
    if ($("#data_pgto_inicial").val() && $("#data_pgto_final").val() && $("#data_pgto_inicial").val() > $("#data_pgto_final").val()) {
        pendentes.push({ campo: "#data_pgto_final", texto: "Data final antes da inicial" });
    }
    if (!CHAVES.some(marcado)) pendentes.push({ campo: OPCAO.recebidos, texto: "Marque pelo menos uma opção para repassar" });
    if (pendentes.length) return avisarPendentes(pendentes, "Para filtrar, informe");

    const corpo = { ...dadosDoFiltro() };
    if (registro) corpo.codigo = registro.codigo;
    const $botao = $("#btn_filtrar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Filtrando...');
    const resultado = await api_requisicao("POST", "/ordem_repasse/filtrar", corpo);
    $botao.prop("disabled", false).html('<i class="fas fa-filter mr-1"></i> Filtrar');
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível filtrar");

    const d = resultado.dados || {};
    CHAVES.forEach((t) => { itens[t] = marcado(t) ? lista(d[t]) : []; });
    filtroAplicado = assinaturaFiltro();
    tiposFiltrados = new Set(CHAVES.filter(marcado));
    marcarAlterado();
    desenharItens();
    desenharAlertaFiltro();
    const avisos = Array.isArray(d.avisos) ? d.avisos : [];
    $("#avisos_filtro").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<i class="fas fa-info-circle mr-1"></i>${escapar(a)}`).join("<br>"));
    const qtd = Object.values(itens).reduce((s, l) => s + l.length, 0);
    if (qtd) toastr["info"](`${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "item encontrado" : "itens encontrados"}. Soma: ${moeda(calcularTotais(itens).geral)}.`);
    else Swal.fire({ icon: "info", title: "Nenhum item encontrado", text: "Não há itens a repassar, fora de outra ordem, nesse período, empresa e proprietários." });
}

/* ---------- Carregar ---------- */

function preencher(r) {
    registro = r;
    garantirOpcao("#filial", r.filial, `${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}`);
    $("#data_refer_fatur").val(String(r.data_refer_fatur || "").slice(0, 7));
    $("#descricao").val(r.descricao || "");
    $("#data_pgto_inicial").val(String(r.data_pgto_inicial || "").slice(0, 10));
    $("#data_pgto_final").val(String(r.data_pgto_final || "").slice(0, 10));
    CHAVES.forEach((c) => $(OPCAO[c]).prop("checked", r[TIPOS[c].opcao] === "S"));
    $("#considerar_contratos_inativos").prop("checked", r.considerar_contratos_inativos === "S");
    if (Number(r.ordem_locacao) > 0) {
        $("#ordem_locacao").val(r.ordem_locacao);
        $("#ordem_locacao_texto").val(`${r.ordem_locacao}${r.ordem_locacao_nome ? ` - ${r.ordem_locacao_nome}` : ""}`);
    }
    $("#data_lancamento").val(String(r.data_lancamento || "").slice(0, 10));
    $("#data_vencimento").val(String(r.data_vencimento || "").slice(0, 10));
    garantirOpcao("#tipo_recebimento", r.tipo_recebimento, `${r.tipo_recebimento} - ${r.tipo_recebimento_nome || ""}`);
    if (Number(r.plano_financeiro) > 0) {
        $("#plano_financeiro").val(r.plano_financeiro);
        $("#plano_financeiro_texto").val(textoPlanoFinanceiro({ codigo: r.plano_financeiro, nome: r.plano_nome || "" }));
    }
    if (Number(r.centro_custo) > 0) {
        $("#centro_custo").val(r.centro_custo);
        $("#centro_custo_texto").val(textoCentroCusto({ codigo: r.centro_custo, nome: r.centro_custo_nome || "" }));
    }
    proprietarios = lista(r.proprietarios);
    CHAVES.forEach((t) => { itens[t] = lista(r[t]); });
    // Os itens gravados valem como filtro já aplicado para o que está marcado
    filtroAplicado = assinaturaFiltro();
    tiposFiltrados = new Set(CHAVES.filter(marcado));

    $("#situacao_texto").html(SITUACOES[r.situacao] || escapar(r.situacao_nome || r.situacao));
    $("#total_ordem_texto").text(Number(r.total_valor) ? moeda(r.total_valor) : "— (calculado na prévia)");
    $("#faturamento_texto").text(dataBr(r.data_faturamento) || "—");
    $("#cadastro_texto").text(dataBr(r.data_cadastro) || "—");
    $("#alteracao_texto").text(dataBr(r.data_alteracao) || "—");

    const avisos = {
        A: leitura() ? "Ordem em aberto. Para calcular o repasse, use <b>Mais ações &gt; Faturar &gt; Prévia</b>." : "",
        P: leitura()
            ? "Ordem em prévia. Confira o movimento e as pré-notas pelo <b>Mais ações</b> e fature em <b>Mais ações &gt; Faturar &gt; Faturar (definitivo)</b>."
            : "Ordem em prévia: se você mudar os itens, o movimento e as pré-notas da prévia são apagados e a ordem volta para Em aberto — será preciso fazer a prévia de novo.",
        F: "Ordem faturada: não pode ser alterada nem excluída. Para desfazer, use <b>Mais ações &gt; Estornos &gt; Estornar a ordem</b>.",
        C: "Ordem cancelada: só pode ser consultada.",
    };
    const aviso = avisos[r.situacao] || "";
    if (aviso) {
        $("#aviso_situacao").toggleClass("alert-info", r.situacao !== "P" || leitura()).toggleClass("alert-warning", r.situacao === "P" && !leitura())
            .removeClass("d-none").html(`<i class="fas fa-${r.situacao === "F" || r.situacao === "C" ? "lock" : "info-circle"} mr-1"></i> ${aviso}`);
    }
    if (r.situacao === "F" || r.situacao === "C") {
        $("#btn_editar").addClass("disabled").attr("aria-disabled", "true").attr("href", "#").removeAttr("data-sem-permissao").on("click", (e) => e.preventDefault());
    }
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/ordem_repasse/" + encodeURIComponent($("#id").val()));
    if (!resultado.ok) {
        await avisarErroApi(resultado, "Não foi possível carregar a ordem");
        location.href = `${urlBase()}/realty/transfer_orders`;
        return false;
    }
    preencher(resultado.dados);
    if (modo === "edit" && (registro.situacao === "F" || registro.situacao === "C")) {
        await Swal.fire({ icon: "info", title: "Ordem não pode ser alterada", text: registro.situacao === "F" ? "A ordem já foi faturada. Para desfazer, estorne a ordem pelo Mais ações (Estornos > Estornar a ordem)." : "A ordem está cancelada." });
        location.href = `${urlBase()}/realty/transfer_orders/view/${encodeURIComponent($("#id").val())}`;
        return false;
    }
    return true;
}

/* ---------- Validar e salvar ---------- */

function avisarPendentes(pendentes, titulo = "Revise os campos") {
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: titulo,
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).first().trigger("focus"));
    return false;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendentes = [];
    const considerados = itensConsiderados();
    if (!$("#descricao").val().trim()) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!$("#filial").val()) pendentes.push({ campo: "#filial", texto: "Empresa" });
    if (!$("#data_refer_fatur").val()) pendentes.push({ campo: "#data_refer_fatur", texto: "Mês de referência" });
    if (!$("#data_pgto_final").val()) pendentes.push({ campo: "#data_pgto_final", texto: "Data final do período" });
    if (!$("#data_lancamento").val()) pendentes.push({ campo: "#data_lancamento", texto: "Data de lançamento" });
    if ($("#data_vencimento").val() && $("#data_lancamento").val() && $("#data_vencimento").val() < $("#data_lancamento").val()) {
        pendentes.push({ campo: "#data_vencimento", texto: "Vencimento antes da data de lançamento" });
    }
    if (!(Number($("#plano_financeiro").val()) > 0)) pendentes.push({ campo: "#plano_financeiro_texto", texto: "Conta financeira" });
    if (!$("#tipo_recebimento").val()) pendentes.push({ campo: "#tipo_recebimento", texto: "Tipo de pagamento" });
    if (precisaFiltrar()) {
        pendentes.push({ campo: "#btn_filtrar", texto: filtroAplicado === null ? 'Use "Filtrar" para buscar os itens da ordem' : 'A empresa, o período, os proprietários ou as opções mudaram: use "Filtrar" de novo' });
    } else if (!Object.values(considerados).some((l) => l.length)) {
        pendentes.push({ campo: "#btn_filtrar", texto: "Não há itens para gravar: a ordem precisa de pelo menos um item" });
    }
    if (!pendentes.length) return true;
    return avisarPendentes(pendentes);
}

function dadosDoFiltro() {
    const d = {
        filial: Number($("#filial").val()),
        data_pgto_inicial: $("#data_pgto_inicial").val() || null,
        data_pgto_final: $("#data_pgto_final").val(),
        considerar_contratos_inativos: $("#considerar_contratos_inativos").is(":checked") ? "S" : "N",
        ordem_locacao: marcado("faturloja") ? Number($("#ordem_locacao").val()) || 0 : 0,
        proprietarios: proprietarios.map((p) => Number(p.proprietario)),
    };
    CHAVES.forEach((c) => { d[TIPOS[c].opcao] = marcado(c) ? "S" : "N"; });
    return d;
}

function dadosParaEnviar() {
    const considerados = itensConsiderados();
    const d = {
        ...dadosDoFiltro(),
        descricao: $("#descricao").val().trim(),
        data_refer_fatur: diaDoMes($("#data_refer_fatur").val(), true),
        data_lancamento: $("#data_lancamento").val(),
        data_vencimento: $("#data_vencimento").val() || null,
        tipo_recebimento: Number($("#tipo_recebimento").val()) || 0,
        plano_financeiro: Number($("#plano_financeiro").val()) || 0,
        centro_custo: Number($("#centro_custo").val()) || 0,
        itens: {},
    };
    // Opção marcada sem itens é gravada desmarcada (como o desktop)
    CHAVES.forEach((c) => {
        d[TIPOS[c].opcao] = marcado(c) && considerados[c].length ? "S" : "N";
        d.itens[c] = c === "repasse_extras"
            ? considerados[c].map((x) => ({ id: x.id, perc_taxa_adm: Number(x.perc_taxa_adm) || 0 }))
            : considerados[c].map((x) => x.id);
    });
    return d;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = dadosParaEnviar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos, 409 faturada ou item gravado por outro usuário)
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/ordem_repasse/" + encodeURIComponent($("#id").val()), dados)
        : await api_requisicao("POST", "/ordem_repasse/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a ordem");
        return;
    }

    alterado = false;
    const d = resultado.dados || {};
    const codigo = d.codigo || $("#id").val();
    const voltar = () => (location.href = `${urlBase()}/realty/transfer_orders${codigo ? `/view/${encodeURIComponent(codigo)}` : ""}`);
    const titulo = modo === "edit" ? `Ordem ${codigo} atualizada` : `Ordem ${codigo} gravada`;
    if (d.aviso) {
        await Swal.fire({ icon: "info", title: titulo, text: d.aviso });
        voltar();
        return;
    }
    toastr["success"](`${titulo}.`, "Sucesso");
    setTimeout(voltar, 600);
}

/* ---------- Início ---------- */

function ligarEdicao() {
    $("#filial, #data_pgto_inicial, #data_pgto_final, #considerar_contratos_inativos").on("change", desenharAlertaFiltro);
    $("#data_refer_fatur").on("change", () => {
        const mes = $("#data_refer_fatur").val();
        if (modo !== "create" || !mes) return;
        // Como o desktop na inclusão: período do mês e a descrição "Mês/AAAA" (sem apagar uma descrição digitada)
        $("#data_pgto_inicial").val(diaDoMes(mes, false));
        $("#data_pgto_final").val(diaDoMes(mes, true));
        const atual = $("#descricao").val().trim();
        if (!atual || atual === descricaoAutomatica) {
            descricaoAutomatica = descricaoDoMes(mes);
            $("#descricao").val(descricaoAutomatica);
        }
        desenharAlertaFiltro();
    });
    // Como o desktop: a data final acompanha o fim do mês da inicial
    $("#data_pgto_inicial").on("change", () => {
        const inicio = $("#data_pgto_inicial").val();
        if (/^\d{4}-\d{2}-\d{2}$/.test(inicio)) $("#data_pgto_final").val(diaDoMes(inicio.slice(0, 7), true));
        desenharAlertaFiltro();
    });
    $(".opcao").on("change", function () { aoMarcarOpcao($(this).data("tipo")); });
    $("#data_vencimento, #data_lancamento").on("change", () => {
        const antes = $("#data_vencimento").val() && $("#data_lancamento").val() && $("#data_vencimento").val() < $("#data_lancamento").val();
        $("#alerta_vencimento").toggleClass("d-none", !antes).text(antes ? "O vencimento não pode ser anterior à data de lançamento." : "");
    });

    $("#btn_adicionar_proprietario").on("click", adicionarProprietario);
    $("#lista_proprietarios").on("click", ".btn-remover-proprietario", function () {
        const codigo = Number($(this).data("proprietario"));
        proprietarios = proprietarios.filter((p) => Number(p.proprietario) !== codigo);
        marcarAlterado();
        desenharProprietarios();
        desenharAlertaFiltro();
    });
    $("#btn_filtrar").on("click", filtrar);
    // Tirar um item da ordem (volta a ficar livre ao salvar)
    $(".card-itens").on("click", ".btn-remover-item", function () {
        const tipo = $(this).data("tipo");
        const id = String($(this).data("id"));
        itens[tipo] = itens[tipo].filter((x) => String(x.id) !== id);
        marcarAlterado();
        desenharItens();
    });
    // Percentual da taxa de administração do repasse de extras
    $("#card_repasse_extras").on("change", ".campo-taxa", function () {
        const id = String($(this).data("id"));
        const valor = Math.min(Math.max(Number(String($(this).val()).replace(",", ".")) || 0, 0), 100);
        $(this).val(valor);
        itens.repasse_extras = itens.repasse_extras.map((x) => (String(x.id) === id ? { ...x, perc_taxa_adm: valor } : x));
        marcarAlterado();
    });

    const escolherPlano = () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ titulo: "Conta financeira do contas a pagar" }),
        aoSelecionar: (r) => { $("#plano_financeiro").val(r.codigo); $("#plano_financeiro_texto").val(textoPlanoFinanceiro(r)).removeClass("is-invalid"); marcarAlterado(); },
        aoLimpar: () => { $("#plano_financeiro").val(0); $("#plano_financeiro_texto").val(""); marcarAlterado(); },
        temValor: () => Number($("#plano_financeiro").val()) > 0,
    });
    $("#btn_buscar_plano, #plano_financeiro_texto").on("click", escolherPlano);
    const escolherCentro = () => abrirBusca({
        ...configBuscaCentroCusto({ titulo: "Centro de custo" }),
        aoSelecionar: (r) => { $("#centro_custo").val(r.codigo); $("#centro_custo_texto").val(textoCentroCusto(r)); marcarAlterado(); },
        aoLimpar: () => { $("#centro_custo").val(0); $("#centro_custo_texto").val(""); marcarAlterado(); },
        temValor: () => Number($("#centro_custo").val()) > 0,
    });
    $("#btn_buscar_centro, #centro_custo_texto").on("click", escolherCentro);
    // Ordem de aluguel (só para o faturamento de loja): as ordens da empresa, mais novas primeiro
    $("#btn_buscar_ordem_locacao, #ordem_locacao_texto").on("click", () => {
        if (!marcado("faturloja")) return;
        abrirBusca({
            titulo: "Ordem de aluguel",
            endpoint: "/ordem_locacao/",
            params: () => ($("#filial").val() ? { filial: $("#filial").val(), situacao: "" } : { situacao: "" }),
            placeholder: "Número ou descrição da ordem",
            ordem: { campo: "codigo", ordem: "desc" },
            item: (r) => ({
                codigo: r.codigo, titulo: `Ordem ${r.codigo} · ${r.descricao || ""}`, subtitulo: r.empresa_nome || "",
                detalhes: [{ icone: "fa-calendar", texto: r.mes_referencia || "" }], selo: { texto: r.situacao_nome || r.situacao, cor: "light" },
            }),
            aoSelecionar: (r) => { $("#ordem_locacao").val(r.codigo); $("#ordem_locacao_texto").val(`${r.codigo} - ${r.descricao || ""}`); marcarAlterado(); desenharAlertaFiltro(); },
            aoLimpar: () => { $("#ordem_locacao").val(0); $("#ordem_locacao_texto").val(""); marcarAlterado(); desenharAlertaFiltro(); },
            temValor: () => Number($("#ordem_locacao").val()) > 0,
        });
    });

    $("#form-ordem").on("input change", marcarAlterado);
    $("#form-ordem").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $("#btn_salvar").on("click", salvar);
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

/** Visualização: menu "Mais ações" na barra (consultas, faturamento, relatórios, ajustes, estornos e excluir). */
function ligarMaisAcoes() {
    configurarAcoes({
        depoisDeMudar: (codigo, situacao) => {
            if (situacao === "excluida") setTimeout(() => (location.href = `${urlBase()}/realty/transfer_orders`), 600);
            // Faturamento, estorno ou ajuste: recarrega a ordem (situação, itens, menu e histórico)
            else setTimeout(() => location.reload(), 600);
        },
    });
    ligarAcoesOrdem();
    $("#menu_mais_acoes").html(itensMenu(registro, { semAlterar: true }));
    $("#btn_mais_acoes").prop("disabled", false);
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarOpcoes();
        if (modo === "create") {
            // Padrão do desktop: próximo mês, com o período do mês e a descrição; lançamento e vencimento hoje
            const mes = proximoMes();
            $("#data_refer_fatur").val(mes);
            $("#data_pgto_inicial").val(diaDoMes(mes, false));
            $("#data_pgto_final").val(diaDoMes(mes, true));
            descricaoAutomatica = descricaoDoMes(mes);
            $("#descricao").val(descricaoAutomatica);
            $("#data_lancamento").val(hoje());
            $("#data_vencimento").val(hoje());
            // Aluguel garantido quando a empresa tem contrato garantido; senão, recebidos
            $(`#${opcoes.opcao_inicial}`).prop("checked", true);
            // Uma empresa só, ou a do login com "Exigir a empresa nos cadastros" (Parâmetros do sistema)
            if (opcoes.filial_inicial) $("#filial").val(String(opcoes.filial_inicial));
        } else {
            iniciarHistorico({ tabela: "ordens_contrato_adm", registroId: $("#id").val() });
            if (!(await carregar())) return;
        }
        desenharProprietarios();
        aplicarBloqueios();
        desenharItens();
        if (leitura()) {
            ligarMaisAcoes();
            return;
        }
        ligarEdicao();
        $(modo === "create" ? "#filial" : "#descricao").trigger("focus");
    });
}
