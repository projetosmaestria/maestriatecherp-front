import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, base, consultar } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";

/*
 * Menu "Mais ações" da sessão de caixa (linha da grid e prévia do Resumo de caixa/balcão) e as ações que o Movimento de
 * caixa também usa: transferências (conta → caixa, caixa → conta, caixa → caixa), encerrar, estornar o encerramento,
 * relatórios (detalhado, simplificado, recibo de 80 colunas, cartões em 80 colunas e A4) e excluir. A habilitação segue `acoes` da API (prévia) ou
 * a mesma regra calculada a partir da situação e das permissões da listagem; sem a permissão o item aparece e o clique
 * mostra o aviso (data-aviso-<ação> da .tela). A API confere tudo de novo ao gravar.
 */

const sessoes = new Map();
export function lembrar(s) {
    if (!s || s.codigo === undefined) return;
    sessoes.set(String(s.codigo), { ...(sessoes.get(String(s.codigo)) || {}), ...s });
}

/** Ações possíveis da linha (mesma regra de acoesDa na API), a partir da situação e das permissões da listagem. */
export function acoesDaLinha(s, p = {}, usuario = null) {
    const dono = usuario !== null && Number(s.operador) === Number(usuario);
    return {
        transferir_conta_para_caixa: s.situacao === "A" && !!p.transferir,
        transferir_caixa_para_conta: s.situacao === "A" && !!p.transferir,
        transferir_caixa_para_caixa: s.situacao === "A" && (!!p.transferir || (dono && !!p.movimento)),
        encerrar: s.situacao === "F" && !!p.transferir,
        estornar_encerramento: s.situacao === "E" && !!p.estornar,
        excluir: !!p.excluir,
    };
}

const MOTIVO = {
    A: "Disponível só para caixas abertos",
    F: "Disponível só para caixas fechados",
    E: "Disponível só para caixas encerrados",
};

// [ação, aviso (data-aviso-*), ícone, texto, chave em acoes{}, situação exigida]
const GRUPOS = [
    ["Transferências", [
        ["conta_para_caixa", "transferir", "fa-sign-in-alt", "Entrada: da conta para o caixa", "transferir_conta_para_caixa", "A"],
        ["caixa_para_conta", "transferir", "fa-sign-out-alt", "Saída: do caixa para a conta", "transferir_caixa_para_conta", "A"],
        ["caixa_para_caixa", "transferir", "fa-exchange-alt", "Para outro caixa aberto", "transferir_caixa_para_caixa", "A"],
    ]],
    ["Encerramento", [
        ["encerrar", "encerrar", "fa-lock", "Encerrar caixa", "encerrar", "F"],
        ["estornar_encerramento", "estornar", "fa-undo", "Estornar encerramento", "estornar_encerramento", "E"],
    ]],
    ["Relatórios", [
        ["rel_detalhado", "relatorios", "fa-file-pdf", "Relatório detalhado", null, null],
        ["rel_simplificado", "relatorios", "fa-file-alt", "Relatório simplificado", null, null],
        ["rel_recibo", "relatorios", "fa-receipt", "Recibo de resumo (80 colunas)", null, null],
        ["rel_cartoes", "relatorios", "fa-credit-card", "Comprovante de cartões (80 colunas)", null, null],
        ["rel_cartoes_a4", "relatorios", "fa-credit-card", "Operações de cartão (A4)", null, null],
    ]],
    ["Excluir", [
        ["excluir", "excluir", "fa-trash-alt", "Excluir caixa", "excluir", null],
    ]],
];

/** HTML dos itens do menu (dentro de um .dropdown-menu). `acoes` = acoes{} da API ou acoesDaLinha(). */
export function itensMenu(s, acoes = {}) {
    lembrar(s);
    return GRUPOS.map(([titulo, itens], g) => `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${itens.map(([acao, chaveAviso, icone, texto, chave, situacao]) => {
        const icon = `<i class="fas ${icone} fa-fw mr-2 text-muted"></i>`;
        // Liberada pela API (ex.: transferir do próprio caixa com 156.01, mesmo sem a 155.02) vale mais que o aviso da tela
        const liberada = chave && acoes[chave] === true;
        const aviso = liberada ? "" : avisoPermissao(chaveAviso);
        if (aviso) return `<a class="dropdown-item" href="#" data-sem-permissao="${escapar(aviso)}">${icon}${texto}</a>`;
        if (chave && !liberada) {
            const motivo = situacao && s.situacao !== situacao ? MOTIVO[situacao] : "Indisponível para este caixa";
            return `<a class="dropdown-item disabled" href="#" tabindex="-1" aria-disabled="true">${icon}${texto}<small class="d-block text-muted ml-4">${motivo}</small></a>`;
        }
        return `<a class="dropdown-item${acao === "excluir" ? " text-danger" : ""}" href="#" data-acao-caixa="${acao}" data-codigo="${escapar(s.codigo)}">${icon}${texto}</a>`;
    }).join("")}`).join("");
}

const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const nomeSessao = (s) => `${escapar(s.caixa_nome || "Caixa")} · sessão ${escapar(s.codigo)}${s.operador_nome ? ` · ${escapar(s.operador_nome)}` : ""}`;

/** Modal de formulário (único na página): devolve o $modal; `aoConfirmar($m)` devolve true para fechar. */
function modalFormulario({ titulo, subtitulo, corpo, botao, perigo = false, aoConfirmar }) {
    $("#modal-caixa-acao").remove();
    $("body").append(`
        <div class="modal fade" id="modal-caixa-acao" tabindex="-1" role="dialog" aria-labelledby="titulo_caixa_acao" aria-hidden="true">
            <div class="modal-dialog modal-dialog-scrollable" role="document">
                <form class="modal-content" novalidate onsubmit="return false">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_caixa_acao">${titulo}</h5><div class="grid-subtitulo">${subtitulo || ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">${corpo}</div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn ${perigo ? "btn-danger" : "btn-primary"}" id="caixa_acao_confirmar">${botao}</button>
                    </div>
                </form>
            </div>
        </div>`);
    const $m = $("#modal-caixa-acao");
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const $b = $m.find("#caixa_acao_confirmar").prop("disabled", true);
        try {
            if (await aoConfirmar($m)) $m.modal("hide");
        } finally {
            $b.prop("disabled", false);
        }
    });
    $m.modal("show");
    $m.on("shown.bs.modal", () => $m.find("select, input").filter(":visible").first().trigger("focus"));
    return $m;
}

/** Valida os campos marcados com data-obrigatorio e lista os pendentes numa só mensagem (foco no primeiro). */
function pendencias($m) {
    const faltam = [];
    let primeiro = null;
    $m.find("[data-obrigatorio]").each(function () {
        const vazio = !String($(this).val() ?? "").trim() || ($(this).attr("type") === "number" && !(Number($(this).val()) > 0));
        $(this).toggleClass("is-invalid", vazio);
        if (vazio) { faltam.push($(this).data("obrigatorio")); primeiro = primeiro || this; }
    });
    if (!faltam.length) return false;
    Swal.fire({ icon: "warning", title: "Preencha os campos", html: `Faltam: <b>${faltam.map(escapar).join(", ")}</b>.`, confirmButtonColor: "#3d5170" })
        .then(() => primeiro && primeiro.focus());
    return true;
}

let opcoesCache = null;
async function opcoesTransferencia() {
    if (!opcoesCache) opcoesCache = consultar("/caixa_balcao/opcoes_transferencia").catch((r) => { opcoesCache = null; throw r; });
    return opcoesCache;
}

const opcoesSelect = (lista, valor, texto, vazio) => `<option value="">${vazio}</option>${lista.map((x) => `<option value="${escapar(x[valor])}">${escapar(texto(x))}</option>`).join("")}`;

/** Plano financeiro e centro de custo com o modal de busca padrão (plano começa no padrão das transferências). */
function camposPlano(op) {
    const p = op.plano_padrao;
    return `
        <div class="form-row">
            <div class="form-group col-sm-7">
                <label class="obrigatorio" for="cx_plano_texto">Plano financeiro</label>
                <div class="input-group">
                    <input type="hidden" id="cx_plano" value="${p ? escapar(p.codigo) : ""}" data-obrigatorio="Plano financeiro">
                    <input type="text" id="cx_plano_texto" class="form-control" readonly value="${p ? escapar(`${p.codigo} - ${p.nome}`) : ""}" placeholder="Escolha o plano">
                    <div class="input-group-append"><button type="button" class="btn btn-default" id="cx_plano_buscar" aria-label="Buscar plano financeiro"><i class="fas fa-search"></i></button></div>
                </div>
                <div class="ajuda">Operacional e ativo. ${p ? "Começa no plano das transferências (Parâmetros do sistema)." : ""}</div>
            </div>
            <div class="form-group col-sm-5">
                <label for="cx_centro_texto">Centro de custo</label>
                <div class="input-group">
                    <input type="hidden" id="cx_centro" value="">
                    <input type="text" id="cx_centro_texto" class="form-control" readonly placeholder="Opcional">
                    <div class="input-group-append"><button type="button" class="btn btn-default" id="cx_centro_buscar" aria-label="Buscar centro de custo"><i class="fas fa-search"></i></button></div>
                </div>
            </div>
        </div>`;
}

// Modal de busca aberto por cima do formulário: fica na frente (com o seu fundo) e, ao fechar, a página continua travada
if (!window.__caixaModaisEmPilha) {
    window.__caixaModaisEmPilha = true;
    $(document).on("shown.bs.modal", "#modal-busca-padrao", function () {
        if (!$("#modal-caixa-acao").hasClass("show")) return;
        $(this).css("z-index", 1065);
        $(".modal-backdrop").last().css("z-index", 1060);
    });
    $(document).on("hidden.bs.modal", "#modal-busca-padrao", () => {
        if ($(".modal.show").length) $("body").addClass("modal-open");
    });
}

function ligarBuscasPlano($m) {
    $m.on("click", "#cx_plano_buscar, #cx_plano_texto", () => abrirBusca({
        titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S", tipo: "O" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.cod_contabil || "", selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null }),
        aoSelecionar: (r) => { $m.find("#cx_plano").val(r.codigo); $m.find("#cx_plano_texto").val(`${r.codigo} - ${r.nome}`).removeClass("is-invalid"); },
    }));
    $m.on("click", "#cx_centro_buscar, #cx_centro_texto", () => abrirBusca({
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        aoSelecionar: (r) => { $m.find("#cx_centro").val(r.codigo); $m.find("#cx_centro_texto").val(`${r.codigo} - ${r.nome}`); },
        aoLimpar: () => { $m.find("#cx_centro").val(""); $m.find("#cx_centro_texto").val(""); },
        temValor: () => !!$m.find("#cx_centro").val(),
    }));
}

const TIPOS_TRANSFERENCIA = {
    conta_para_caixa: ["Entrada: da conta para o caixa", "O valor sai da conta escolhida e entra em dinheiro no caixa (ex.: fundo de troco).", "Conta de origem"],
    caixa_para_conta: ["Saída: do caixa para a conta", "O valor sai do dinheiro do caixa e entra na conta escolhida (ex.: sangria para o cofre ou depósito).", "Conta de destino"],
    caixa_para_caixa: ["Transferir para outro caixa", "O valor sai do dinheiro deste caixa e entra no caixa aberto escolhido.", ""],
};

/**
 * Transferência do caixa (POST /caixa_balcao/:id/transferencias). `s`: sessão (codigo, caixa_nome, saldos?).
 * Devolve uma Promise que resolve true quando gravou.
 */
export async function transferir(s, tipo, aoConcluir) {
    let op;
    try { op = await opcoesTransferencia(); } catch (r) { return avisarErroApi(r, "Não foi possível carregar as contas"); }
    const [titulo, explicacao, rotuloConta] = TIPOS_TRANSFERENCIA[tipo];
    const destinos = (op.caixas_abertos || []).filter((c) => String(c.codigo) !== String(s.codigo));
    if (tipo === "caixa_para_caixa" && !destinos.length) {
        return Swal.fire({ icon: "info", title: "Nenhum outro caixa aberto", text: "Para transferir entre caixas, o caixa de destino precisa estar aberto (Movimento de caixa).", confirmButtonColor: "#3d5170" });
    }
    const dinheiro = s.saldos && !s.saldos.bloqueado ? s.saldos.dinheiro : null;
    const corpo = `
        <p class="ajuda mt-0">${explicacao}${dinheiro !== null && tipo !== "conta_para_caixa" ? ` Dinheiro no caixa agora: <b>${moeda(dinheiro)}</b>.` : ""}</p>
        ${tipo === "caixa_para_caixa" ? `
            <div class="form-group">
                <label class="obrigatorio" for="cx_destino">Caixa de destino</label>
                <select id="cx_destino" class="form-control" data-obrigatorio="Caixa de destino">${opcoesSelect(destinos, "codigo", (c) => `${c.caixa_nome} · sessão ${c.codigo} · ${c.operador_nome || ""}`, "Escolha o caixa aberto")}</select>
            </div>` : `
            <div class="form-group">
                <label class="obrigatorio" for="cx_conta">${rotuloConta}</label>
                <select id="cx_conta" class="form-control" data-obrigatorio="${rotuloConta}">${opcoesSelect(op.contas || [], "codigo", (c) => `${c.codigo} - ${c.nome}`, "Escolha a conta")}</select>
                <div class="ajuda">Só as contas liberadas para você (Colaboradores &gt; Contas do colaborador).</div>
            </div>`}
        <div class="form-row">
            <div class="form-group col-sm-6">
                <label class="obrigatorio" for="cx_valor">Valor (R$)</label>
                <input type="number" id="cx_valor" class="form-control text-right" min="0.01" step="0.01" inputmode="decimal" data-obrigatorio="Valor"${dinheiro > 0 && tipo !== "conta_para_caixa" ? ` max="${dinheiro}"` : ""}>
            </div>
            ${tipo !== "caixa_para_caixa" ? `<div class="form-group col-sm-6"><label class="obrigatorio" for="cx_data">Data</label><input type="date" id="cx_data" class="form-control" value="${hoje()}" data-obrigatorio="Data"></div>` : ""}
        </div>
        ${tipo !== "caixa_para_caixa" ? camposPlano(op) : ""}
        <div class="form-group mb-0">
            <label for="cx_historico">Histórico</label>
            <textarea id="cx_historico" class="form-control" rows="2" maxlength="500" placeholder="Opcional: motivo da transferência"></textarea>
        </div>`;
    return new Promise((resolver) => {
        const $m = modalFormulario({
            titulo, subtitulo: nomeSessao(s), corpo, botao: '<i class="fas fa-exchange-alt mr-1"></i>Transferir',
            aoConfirmar: async ($f) => {
                if (pendencias($f)) return false;
                const corpoReq = { tipo, valor: Number($f.find("#cx_valor").val()), historico: String($f.find("#cx_historico").val() || "").trim() };
                if (tipo === "caixa_para_caixa") corpoReq.destino = $f.find("#cx_destino").val();
                else Object.assign(corpoReq, { conta: Number($f.find("#cx_conta").val()), data: $f.find("#cx_data").val(), plano: Number($f.find("#cx_plano").val()), centro: Number($f.find("#cx_centro").val()) || 0 });
                const r = await api_requisicao("POST", `/caixa_balcao/${encodeURIComponent(s.codigo)}/transferencias`, corpoReq);
                if (!r.ok) { avisarErroApi(r, "Não foi possível transferir"); return false; }
                toastr["success"](`${r.dados.message} (${moeda(r.dados.valor)})`);
                opcoesCache = null;
                resolver(true);
                if (aoConcluir) aoConcluir();
                return true;
            },
        });
        $m.on("hidden.bs.modal", () => resolver(false));
        ligarBuscasPlano($m);
    });
}

/** Encerrar o caixa fechado: o dinheiro vai para a conta escolhida (POST /caixa_balcao/:id/encerrar). */
export async function encerrar(s, aoConcluir) {
    let op;
    let resumo;
    try { [op, resumo] = await Promise.all([opcoesTransferencia(), consultar(`/caixa_balcao/${encodeURIComponent(s.codigo)}/resumo`)]); } catch (r) { return avisarErroApi(r, "Não foi possível preparar o encerramento"); }
    const dinheiro = resumo.saldos && !resumo.saldos.bloqueado ? Number(resumo.saldos.dinheiro) : null;
    const semDinheiro = dinheiro !== null && !(dinheiro > 0);
    const corpo = `
        <div class="alert alert-light border mb-3">
            ${dinheiro === null ? "O dinheiro do caixa será transferido para a conta escolhida." : semDinheiro ? "O caixa não tem dinheiro a transferir: ele será só encerrado." : `<b>${moeda(dinheiro)}</b> em dinheiro serão transferidos para a conta escolhida.`}
            <div class="small text-muted mt-1">Depois de encerrado, o caixa não recebe lançamentos. Os cheques recebidos ficam liberados para depósito. O encerramento pode ser estornado (155.03).</div>
        </div>
        ${semDinheiro ? "" : `
        <div class="form-group">
            <label class="obrigatorio" for="cx_conta">Conta que recebe o dinheiro</label>
            <select id="cx_conta" class="form-control" data-obrigatorio="Conta">${opcoesSelect(op.contas || [], "codigo", (c) => `${c.codigo} - ${c.nome}`, "Escolha a conta")}</select>
        </div>
        <div class="form-group"><label class="obrigatorio" for="cx_data">Data</label><input type="date" id="cx_data" class="form-control" value="${hoje()}" data-obrigatorio="Data"></div>
        ${camposPlano(op)}
        <div class="form-group mb-0"><label for="cx_historico">Histórico</label><textarea id="cx_historico" class="form-control" rows="2" maxlength="500" placeholder="Opcional"></textarea></div>`}`;
    const $m = modalFormulario({
        titulo: "Encerrar caixa", subtitulo: nomeSessao(resumo), corpo, botao: '<i class="fas fa-lock mr-1"></i>Encerrar',
        aoConfirmar: async ($f) => {
            if (pendencias($f)) return false;
            const corpoReq = semDinheiro ? {} : {
                conta: Number($f.find("#cx_conta").val()), data: $f.find("#cx_data").val(), plano: Number($f.find("#cx_plano").val()),
                centro: Number($f.find("#cx_centro").val()) || 0, historico: String($f.find("#cx_historico").val() || "").trim(),
            };
            const r = await api_requisicao("POST", `/caixa_balcao/${encodeURIComponent(s.codigo)}/encerrar`, corpoReq);
            if (!r.ok) { avisarErroApi(r, "Não foi possível encerrar o caixa"); return false; }
            toastr["success"](r.dados.message);
            if (aoConcluir) aoConcluir();
            return true;
        },
    });
    ligarBuscasPlano($m);
}

/** Estornar o encerramento: o caixa volta a fechado e o dinheiro sai da conta (POST /:id/estornar_encerramento). */
export async function estornarEncerramento(s, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning", title: "Estornar o encerramento?",
        html: `<p class="mb-2">${nomeSessao(s)}</p><p class="small text-muted">O caixa volta a ficar <b>fechado</b> e o lançamento do encerramento é estornado na conta (um lançamento inverso, na data abaixo). Depois é possível reabrir o caixa no Movimento de caixa ou encerrá-lo de novo.</p>
            <label for="swal_data_estorno" class="small mb-1">Data do estorno na conta</label><input type="date" id="swal_data_estorno" class="form-control" value="${hoje()}">`,
        showCancelButton: true, confirmButtonText: "Estornar encerramento", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
        preConfirm: () => document.getElementById("swal_data_estorno").value || hoje(),
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", `/caixa_balcao/${encodeURIComponent(s.codigo)}/estornar_encerramento`, { data: c.value });
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar o encerramento");
    toastr["success"](r.dados.message);
    if (aoConcluir) aoConcluir();
}

/** Exclui sessões (tudo ou nada): com vínculo a API responde 409 listando os caixas e o que os usa. */
export async function excluirCaixas(ids, aoConcluir) {
    if (!ids.length) return;
    const c = await Swal.fire({
        icon: "warning", title: ids.length === 1 ? `Excluir o caixa ${escapar(ids[0])}?` : `Excluir ${ids.length} caixas?`,
        html: 'A exclusão é definitiva.<br><small class="text-muted">Só é possível excluir caixas sem nenhum movimento (lançamentos, títulos baixados, notas fiscais, cheques ou cartões). Se algum dos escolhidos tiver movimento, <b>nenhum</b> é excluído.</small>',
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/caixa_balcao/${ids.map(encodeURIComponent).join(",")}`);
    if (!r.ok) {
        if (r.status === 409 && r.dados && Array.isArray(r.dados.bloqueios)) {
            const lista = r.dados.bloqueios.map((b) => `<li><b>Caixa ${escapar(b.codigo)}</b> (${escapar(b.caixa)}, ${escapar(String(b.situacao || "").toLowerCase())}): ${b.vinculos.map((v) => `${escapar(v.qtd)} ${escapar(v.nome)}`).join(", ")}</li>`).join("");
            return Swal.fire({ icon: "warning", title: "Nenhum caixa foi excluído", html: `<p>Estes caixas têm movimento e não podem ser excluídos:</p><ul class="text-left small">${lista}</ul><p class="small text-muted mb-0">Desmarque-os para excluir os demais. Um caixa com movimento é fechado e encerrado, não excluído.</p>` });
        }
        return avisarErroApi(r, "Não foi possível excluir");
    }
    toastr["success"](r.dados.message);
    if (aoConcluir) aoConcluir(ids);
}

export function abrirRelatorio(codigo, tipo) {
    window.open(`${base()}/financial/cash_summary/relatorio/${encodeURIComponent(codigo)}/${tipo}`, "_blank");
}

/** Liga os itens do menu (data-acao-caixa). `aoAlterar` recarrega a grid/prévia; `aoExcluir(ids)` após excluir. */
export function ligarAcoesCaixa({ aoAlterar, aoExcluir } = {}) {
    $(document).on("click", "[data-acao-caixa]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-caixa");
        const s = sessoes.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (TIPOS_TRANSFERENCIA[acao]) return transferir(s, acao, aoAlterar);
        switch (acao) {
            case "encerrar": encerrar(s, aoAlterar); break;
            case "estornar_encerramento": estornarEncerramento(s, aoAlterar); break;
            case "rel_detalhado": abrirRelatorio(s.codigo, "detalhado"); break;
            case "rel_simplificado": abrirRelatorio(s.codigo, "simplificado"); break;
            case "rel_recibo": abrirRelatorio(s.codigo, "recibo"); break;
            case "rel_cartoes": abrirRelatorio(s.codigo, "cartoes"); break;
            case "rel_cartoes_a4": abrirRelatorio(s.codigo, "cartoes_a4"); break;
            case "excluir": excluirCaixas([String(s.codigo)], aoExcluir || aoAlterar); break;
            default: break;
        }
    });
    $(document).on("click", ".dropdown-item.disabled", (e) => e.preventDefault());
}
