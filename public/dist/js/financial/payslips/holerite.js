import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import {
    escapar, moeda, numeroBr, dataBr, hojeIso, competenciaApi, competenciaCampo, lerValor, ligarCamposValor,
    opcoesDaTela, permitido, seloPagamento, prazoDoTitulo,
} from "./comum.js";
import { abrirPagamento, estornarPagamento } from "./pagamento.js";

/*
 * Cadastro, alteração e consulta do holerite (u_cadastroHolerite.pas do desktop) num modal: funcionário (com o salário
 * e o fornecedor achado pelo CPF), competência, os valores do funcionário, o IRRF pela tabela vigente e os
 * vencimentos/descontos. Com o pagamento gerado o holerite fica só para consulta (o desktop também não deixava alterar)
 * e mostra o título; as ações do rodapé geram ou estornam o pagamento, excluem e estornam a importação da planilha.
 */

const CAMPOS_VALOR = ["salario_base", "inss", "fgts", "fgts_mes", "base_irrf", "valor_irrf"];

let atual = null;       // holerite carregado (null = novo)
let itens = [];         // { evento, descricao, referencia, tipo: "V"|"D", vencimento, desconto }
let editavel = false;
let aoMudarLista = () => {};
let alterado = false;

const valorDe = (campo) => {
    const v = lerValor($(`#hl_${campo}`).val());
    return Number.isNaN(v) ? 0 : v;
};

/** Os mesmos totais da API (regras.totais): com "Somar", salário nos vencimentos e INSS + IRRF + FGTS nos descontos. */
function totais() {
    let vencimentos = itens.reduce((s, i) => s + (Number(i.vencimento) || 0), 0);
    let descontos = itens.reduce((s, i) => s + (Number(i.desconto) || 0), 0);
    if ($("#hl_somar").is(":checked")) {
        vencimentos += valorDe("salario_base");
        descontos += valorDe("inss") + valorDe("valor_irrf") + valorDe("fgts");
    }
    const r2 = (n) => Math.round(n * 100) / 100;
    return { vencimentos: r2(vencimentos), descontos: r2(descontos), liquido: r2(vencimentos - descontos) };
}

function atualizarTotais() {
    const t = totais();
    $("#hl_total_vencimentos").text(moeda(t.vencimentos));
    $("#hl_total_descontos").text(moeda(t.descontos));
    $("#hl_liquido").text(moeda(t.liquido)).toggleClass("text-danger", t.liquido < 0);
}

function desenharItens() {
    const $corpo = $("#hl_itens tbody");
    if (!itens.length) {
        $corpo.html(`<tr><td colspan="5" class="text-muted">${editavel ? "Nenhum vencimento/desconto lançado. Escolha um acima e informe o valor." : "Nenhum vencimento/desconto."}</td></tr>`);
    } else {
        $corpo.html(itens.map((i, pos) => `
            <tr>
                <td class="text-muted">${pos + 1}</td>
                <td>${escapar(i.descricao)}${i.referencia ? `<div class="grid-subtitulo">${escapar(i.referencia)}</div>` : ""}</td>
                <td class="text-right text-nowrap">${i.vencimento ? moeda(i.vencimento) : ""}</td>
                <td class="text-right text-nowrap text-danger">${i.desconto ? moeda(i.desconto) : ""}</td>
                <td class="text-right">${editavel ? `<button type="button" class="btn btn-sm btn-link text-danger p-0 hl-remover-item" data-pos="${pos}" title="Remover"><i class="fas fa-trash-alt"></i><span class="sr-only">Remover</span></button>` : ""}</td>
            </tr>`).join(""));
    }
    atualizarTotais();
}

function limparNovoItem() {
    $("#hl_item_evento, #hl_item_tipo, #hl_item_evento_texto").val("");
    $("#hl_item_valor").val("").attr("placeholder", "Valor").removeClass("is-invalid");
}

function adicionarItem() {
    const evento = $("#hl_item_evento").val();
    const valor = lerValor($("#hl_item_valor").val());
    if (!evento) {
        toastr["warning"]("Escolha o vencimento/desconto.");
        $("#hl_buscar_evento").trigger("focus");
        return;
    }
    if (Number.isNaN(valor) || valor <= 0) {
        $("#hl_item_valor").addClass("is-invalid").trigger("focus");
        toastr["warning"]("Informe um valor maior que zero.");
        return;
    }
    if (itens.length >= (atual && atual.max_itens ? atual.max_itens : 200)) {
        toastr["warning"]("Limite de vencimentos/descontos do holerite atingido.");
        return;
    }
    const tipo = $("#hl_item_tipo").val() === "D" ? "D" : "V";
    const [descricao, referencia] = $("#hl_item_evento_texto").data("partes") || [$("#hl_item_evento_texto").val(), ""];
    itens.push({ evento, descricao, referencia, tipo, vencimento: tipo === "V" ? valor : 0, desconto: tipo === "D" ? valor : 0 });
    alterado = true;
    limparNovoItem();
    desenharItens();
    $("#hl_buscar_evento").trigger("focus");
}

function buscarEvento() {
    abrirBusca({
        titulo: "Vencimento/desconto",
        endpoint: "/vencimento_desconto/",
        params: {},
        placeholder: "Descrição, referência ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: r.descricao,
            subtitulo: r.referencia || "",
            selo: r.tipo === "D" ? { texto: "Desconto", cor: "danger" } : { texto: "Vencimento", cor: "success" },
        }),
        aoSelecionar: (r) => {
            $("#hl_item_evento").val(r.codigo);
            $("#hl_item_tipo").val(r.tipo === "D" ? "D" : "V");
            $("#hl_item_evento_texto").val(`${r.descricao}${r.tipo === "D" ? " (desconto)" : ""}`).data("partes", [r.descricao, r.referencia || ""]);
            $("#hl_item_valor").attr("placeholder", r.tipo === "D" ? "Desconto" : "Vencimento").trigger("focus");
        },
    });
}

/** Mostra CPF e fornecedor do funcionário (o pagamento vai para o fornecedor com o mesmo CPF). */
function infoFuncionario(f) {
    if (!f) return $("#hl_funcionario_info").html("");
    const partes = [];
    partes.push(f.cpf ? `CPF ${escapar(f.cpf)}${f.cpf_valido ? "" : ' <span class="text-danger">(inválido)</span>'}` : '<span class="text-danger">Sem CPF no cadastro</span>');
    partes.push(f.fornecedor
        ? `Fornecedor ${escapar(f.fornecedor.codigo)} - ${escapar(f.fornecedor.nome)}${f.fornecedor.inativo ? " (inativo)" : ""}`
        : '<span class="text-warning">sem cadastro de fornecedor com o mesmo CPF (o pagamento pedirá o fornecedor)</span>');
    $("#hl_funcionario_info").html(partes.join(" · "));
}

async function escolherFuncionario(r) {
    $("#hl_funcionario").val(r.codigo);
    $("#hl_funcionario_texto").val(textoColaborador(r)).removeClass("is-invalid");
    const f = await api_get(`/holerite/funcionario/${encodeURIComponent(r.codigo)}`, {}).catch(() => null);
    if (!f || !f.nome) {
        infoFuncionario(null);
        return;
    }
    infoFuncionario(f);
    // Como o desktop: o salário base vem da remuneração do cadastro do colaborador
    if (!valorDe("salario_base") && f.salario) $("#hl_salario_base").val(numeroBr(f.salario));
    if (!f.cpf_valido) {
        Swal.fire({ icon: "warning", title: "CPF do funcionário", text: `O CPF de ${f.nome} está vazio ou inválido. O holerite pode ser gravado, mas o pagamento não vai achar o fornecedor pelo CPF.` });
    }
    alterado = true;
    atualizarTotais();
}

async function calcularIrrf() {
    const competencia = competenciaApi($("#hl_competencia").val());
    if (!competencia) {
        $("#hl_competencia").addClass("is-invalid");
        toastr["warning"]("Informe a competência para achar a tabela do IRRF.");
        return;
    }
    const r = await api_get("/holerite/irrf", { competencia, base: valorDe("base_irrf") }).catch(() => null);
    if (!r || r.valor === undefined) {
        toastr["error"]("Não foi possível calcular o IRRF.");
        return;
    }
    if (r.aviso) {
        Swal.fire({ icon: "info", title: "IRRF", text: r.aviso });
        return;
    }
    $("#hl_valor_irrf").val(numeroBr(r.valor));
    $("#hl_faixa_irrf").val(r.faixa || 0);
    $("#hl_faixa_texto").text(r.faixa ? `(faixa ${r.faixa})` : "(isento)");
    alterado = true;
    atualizarTotais();
}

function preencher(h) {
    $("#hl_funcionario").val(h ? h.funcionario : "");
    $("#hl_funcionario_texto").val(h ? `${h.funcionario} - ${h.funcionario_nome}` : "");
    $("#hl_funcionario_info").html(h && h.cpf ? `CPF ${escapar(h.cpf)}` : "");
    $("#hl_competencia").val(h ? competenciaCampo(h.competencia) : hojeIso().slice(0, 7));
    $("#hl_data_cadastro").val(h ? h.data_cadastro : hojeIso());
    CAMPOS_VALOR.forEach((c) => $(`#hl_${c}`).val(h ? numeroBr(h[c]) : ""));
    $("#hl_faixa_irrf").val(h ? h.faixa_irrf : 0);
    $("#hl_faixa_texto").text(h && h.faixa_irrf ? `(faixa ${h.faixa_irrf})` : "");
    $("#hl_somar").prop("checked", h ? h.somar_salario_base === "S" : false);
    $("#hl_observacao").val(h ? h.observacao : "");
    itens = h ? (h.itens || []).map((i) => ({ ...i, tipo: i.tipo === "D" ? "D" : "V" })) : [];
    limparNovoItem();
    $("#formHolerite .is-invalid").removeClass("is-invalid");
}

/** Habilita ou trava a edição (com pagamento gerado ou sem a 138.03, só consulta). */
function aplicarEdicao() {
    $("#formHolerite .hl-editavel").prop("disabled", !editavel);
    $("#formHolerite .hl-valor, #hl_observacao").prop("readonly", !editavel);
    // d-flex e d-none são !important: troca uma pela outra
    $("#hl_novo_item").toggleClass("d-flex", editavel).toggleClass("d-none", !editavel);
    $("#hl_salvar").toggleClass("d-none", !editavel);
    // A data do cadastro é gravada pela API na inclusão (como o desktop); aqui só aparece
    $("#hl_data_cadastro").prop("disabled", true);
}

function cartaoPagamento(h) {
    if (!h || !h.titulo) return $("#hl_pagamento").addClass("d-none").html("");
    const linha = (rotulo, valor) => (valor ? `<dt class="col-sm-4">${rotulo}</dt><dd class="col-sm-8">${valor}</dd>` : "");
    const excluido = h.situacao === "TITULO_EXCLUIDO";
    $("#hl_pagamento").removeClass("d-none").html(`
        <div class="hl-pagamento-card">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                <h6 class="mb-0"><i class="fas fa-file-invoice-dollar mr-1"></i>Pagamento gerado · título ${escapar(h.titulo)}</h6>
                ${seloPagamento(h)}
            </div>
            ${excluido ? '<p class="small text-warning mb-0">O título a pagar ligado a este holerite não existe mais. Estorne o pagamento para liberar o holerite.</p>' : `
            <dl class="row mb-0 small">
                ${linha("Fornecedor", escapar(h.fornecedor_nome))}
                ${linha("Documento", escapar(h.documento))}
                ${linha("Valor", moeda(h.valor_titulo))}
                ${linha("Vencimento", `${dataBr(h.vencimento)} · ${escapar(prazoDoTitulo(h))}`)}
                ${linha("Empresa", escapar(h.empresa_nome))}
                ${linha("Plano financeiro", escapar(h.plano_nome))}
                ${linha("Centro de custo", escapar(h.centro_nome))}
                ${linha("Tipo de pagamento", escapar(h.tipo_pagamento_nome))}
            </dl>`}
        </div>`);
}

/** Menu "Mais ações" do rodapé, conforme a situação do holerite. */
function desenharAcoes(h) {
    if (!h) return $("#hl_mais_acoes").html("");
    const item = (acao, icone, texto, classe = "") => `<a class="dropdown-item ${classe}" href="#" data-acao="${acao}"><i class="fas ${icone} fa-fw mr-2"></i>${texto}</a>`;
    const lista = [item("imprimir", "fa-print", "Imprimir o holerite")];
    if (!h.titulo && h.liquido > 0) lista.push(item("gerar", "fa-file-invoice-dollar", "Gerar o pagamento"));
    if (h.titulo) lista.push(item("estornar", "fa-undo", "Estornar o pagamento"));
    if (h.planilha === "S") lista.push(item("importacao", "fa-file-excel", "Estornar a importação da planilha"));
    lista.push('<div class="dropdown-divider"></div>', item("excluir", "fa-trash-alt", "Excluir o holerite", "text-danger"));
    $("#hl_mais_acoes").html(`
        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
            <i class="fas fa-ellipsis-h mr-1"></i>Mais ações
        </button>
        <div class="dropdown-menu menu-acoes-registro">${lista.join("")}</div>`);
}

function corpoDoFormulario() {
    return {
        funcionario: $("#hl_funcionario").val(),
        competencia: competenciaApi($("#hl_competencia").val()),
        ...Object.fromEntries(CAMPOS_VALOR.map((c) => [c, valorDe(c)])),
        faixa_irrf: Number($("#hl_faixa_irrf").val()) || 0,
        somar_salario_base: $("#hl_somar").is(":checked"),
        observacao: $("#hl_observacao").val().trim(),
        itens: itens.map((i) => ({ evento: i.evento, vencimento: i.vencimento, desconto: i.desconto })),
    };
}

function pendenciaDoFormulario() {
    const faltas = [];
    if (!$("#hl_funcionario").val()) faltas.push(["#hl_funcionario_texto", "Escolha o funcionário."]);
    if (!competenciaApi($("#hl_competencia").val())) faltas.push(["#hl_competencia", "Informe a competência."]);
    CAMPOS_VALOR.forEach((c) => {
        const v = lerValor($(`#hl_${c}`).val());
        if (Number.isNaN(v) || v < 0) faltas.push([`#hl_${c}`, "Corrija os valores marcados."]);
    });
    if (!faltas.length && totais().liquido < 0) faltas.push(["#hl_liquido", "O valor líquido não pode ficar negativo."]);
    faltas.forEach(([campo]) => $(campo).addClass("is-invalid"));
    return faltas.length ? faltas[0][1] : "";
}

async function salvar() {
    const pendencia = pendenciaDoFormulario();
    if (pendencia) {
        toastr["warning"](pendencia);
        return;
    }
    const r = atual
        ? await api_requisicao("PUT", `/holerite/${encodeURIComponent(atual.codigo)}`, corpoDoFormulario())
        : await api_requisicao("POST", "/holerite/", corpoDoFormulario());
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível salvar o holerite");
        return;
    }
    toastr["success"](r.dados.message, "Holerite");
    alterado = false;
    aoMudarLista();
    if (atual) {
        $("#modalHolerite").modal("hide");
        return;
    }
    // Novo: já fica aberto, para gerar o pagamento em seguida se quiser
    await carregar(r.dados.codigo);
}

/* ---------------------------------------------------------------- ações sobre o holerite */

/** Exclui o holerite; com título em aberto a API pede confirmação para excluir os dois. */
export async function excluirHolerite(h, { aoExcluir } = {}) {
    const ops = await opcoesDaTela();
    if (!permitido(ops, "excluir")) return;
    const conf = await Swal.fire({
        icon: "warning",
        title: "Excluir o holerite?",
        html: `Holerite ${escapar(h.numero)} de <b>${escapar(h.funcionario_nome)}</b>, competência ${escapar(h.competencia)}.`,
        showCancelButton: true,
        confirmButtonText: "Excluir",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#d33",
    });
    if (!conf.isConfirmed) return;
    let r = await api_requisicao("DELETE", `/holerite/${encodeURIComponent(h.codigo)}`);
    if (!r.ok && r.status === 409 && r.dados && r.dados.requer_confirmacao) {
        const titulo = await Swal.fire({
            icon: "warning",
            title: "Excluir também o título?",
            text: r.mensagem,
            showCancelButton: true,
            confirmButtonText: "Excluir os dois",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#d33",
        });
        if (!titulo.isConfirmed) return;
        r = await api_requisicao("DELETE", `/holerite/${encodeURIComponent(h.codigo)}?confirmar=1`);
    }
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível excluir o holerite");
        return;
    }
    toastr["success"](r.dados.message, "Holerite excluído");
    if (aoExcluir) aoExcluir();
}

/** Estorna a importação da planilha do holerite: mostra quantos serão excluídos antes de confirmar. */
export async function estornarImportacao(h, { aoEstornar } = {}) {
    const ops = await opcoesDaTela();
    if (!permitido(ops, "importacao")) return;
    const p = await api_requisicao("GET", `/holerite/${encodeURIComponent(h.codigo)}/importacao`);
    if (!p.ok) {
        avisarErroApi(p, "Não foi possível estornar a importação");
        return;
    }
    const previa = p.dados;
    if (previa.com_pagamento && previa.com_pagamento.length) {
        const lista = previa.com_pagamento.slice(0, 10).map((x) => `<li>Holerite ${escapar(x.numero)} · ${escapar(x.funcionario_nome)} · título ${escapar(x.titulo)}</li>`).join("");
        Swal.fire({
            icon: "warning",
            title: "Há pagamentos gerados",
            html: `${previa.com_pagamento.length} holerite(s) desta importação já geraram pagamento. Estorne esses pagamentos antes:<ul class="text-left small mt-2">${lista}</ul>${previa.com_pagamento.length > 10 ? "…" : ""}`,
        });
        return;
    }
    const conf = await Swal.fire({
        icon: "warning",
        title: "Estornar a importação?",
        html: `Serão excluídos <b>${escapar(previa.quantidade)}</b> holerite(s) da importação:<br><small class="text-muted">${escapar(previa.observacao)}</small>`,
        showCancelButton: true,
        confirmButtonText: "Estornar a importação",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#d33",
    });
    if (!conf.isConfirmed) return;
    const r = await api_requisicao("DELETE", `/holerite/${encodeURIComponent(h.codigo)}/importacao`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível estornar a importação");
        return;
    }
    toastr["success"](r.dados.message, "Importação estornada");
    if (aoEstornar) aoEstornar();
}

/** Recibo de pagamento em PDF com o texto da empresa escolhida (o holerite não guarda a empresa). */
async function imprimirHolerite(h) {
    const { empresas } = await opcoesDaTela();
    let empresa = empresas.length ? String(empresas[0].codigo) : "";
    if (empresas.length > 1) {
        const doTitulo = empresas.some((e) => e.codigo === h.empresa) ? String(h.empresa) : empresa;
        const r = await Swal.fire({
            title: "Imprimir o holerite", input: "select", inputLabel: "Empresa do recibo de pagamento", inputValue: doTitulo,
            inputOptions: new Map(empresas.map((e) => [String(e.codigo), `${e.codigo} - ${e.nome}`])),
            showCancelButton: true, confirmButtonText: "Imprimir", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!r.isConfirmed) return;
        empresa = r.value;
    }
    if (!empresa) {
        toastr["warning"]("Nenhuma empresa liberada para você.");
        return;
    }
    window.open(`${window.base_url || ""}/financial/payslips/imprimir/${encodeURIComponent(h.codigo)}?empresa=${encodeURIComponent(empresa)}`, "_blank");
}

/** Executa uma ação de um holerite (da grid ou do modal). */
export async function executarAcao(acao, h, { aoMudar = () => {} } = {}) {
    const fecharEAtualizar = () => { $("#modalHolerite").modal("hide"); aoMudar(); };
    const recarregar = async () => {
        aoMudar();
        if ($("#modalHolerite").hasClass("show") && atual && atual.codigo === h.codigo) await carregar(h.codigo);
    };
    switch (acao) {
        case "imprimir": return imprimirHolerite(h);
        case "gerar": return abrirPagamento(h.codigo, { aoGerar: recarregar });
        case "estornar": return estornarPagamento(h, { aoEstornar: recarregar });
        case "excluir": return excluirHolerite(h, { aoExcluir: fecharEAtualizar });
        case "importacao": return estornarImportacao(h, { aoEstornar: fecharEAtualizar });
        default: return null;
    }
}

/* ---------------------------------------------------------------- modal */

async function carregar(codigo) {
    const ops = await opcoesDaTela();
    const r = await api_requisicao("GET", `/holerite/${encodeURIComponent(codigo)}`);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível abrir o holerite");
        return false;
    }
    atual = { ...r.dados, max_itens: ops.max_itens };
    editavel = !atual.titulo && !!(ops.permissoes && ops.permissoes.alterar);
    preencher(atual);
    $("#modalHoleriteTitulo").text(`Holerite ${atual.numero}`);
    $("#hl_subtitulo").text(`${atual.funcionario_nome} · competência ${atual.competencia}${atual.planilha === "S" ? " · importado da planilha" : ""}`);
    const aviso = atual.titulo
        ? "Holerite com pagamento gerado: só consulta. Para alterar, estorne o pagamento."
        : !editavel ? ops.avisos && ops.avisos.alterar ? "Só consulta: você não tem permissão para alterar holerites." : "" : "";
    $("#hl_aviso").toggleClass("d-none", !aviso).text(aviso);
    aplicarEdicao();
    desenharItens();
    cartaoPagamento(atual);
    desenharAcoes(atual);
    alterado = false;
    return true;
}

let ligado = false;
function ligarEventos() {
    if (ligado) return;
    ligado = true;
    ligarCamposValor($("#formHolerite .hl-valor"), () => { alterado = true; atualizarTotais(); });
    $("#hl_item_valor").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); adicionarItem(); } });
    $("#hl_somar").on("change", () => { alterado = true; atualizarTotais(); });
    $("#hl_competencia, #hl_observacao").on("input change", function () { alterado = true; $(this).removeClass("is-invalid"); });
    $("#hl_buscar_funcionario").on("click", () => abrirBusca({ ...configBuscaColaborador({ titulo: "Funcionário" }), aoSelecionar: escolherFuncionario }));
    $("#hl_buscar_evento").on("click", buscarEvento);
    $("#hl_adicionar_item").on("click", adicionarItem);
    $("#hl_calcular_irrf").on("click", calcularIrrf);
    $("#hl_itens").on("click", ".hl-remover-item", function () {
        itens.splice(Number(this.dataset.pos), 1);
        alterado = true;
        desenharItens();
    });
    $("#hl_salvar").on("click", salvar);
    $("#hl_mais_acoes").on("click", "[data-acao]", (e) => {
        e.preventDefault();
        if (atual) executarAcao(e.currentTarget.dataset.acao, atual, { aoMudar: aoMudarLista });
    });
    // Fechar com alterações não salvas pede confirmação
    $("#modalHolerite").on("hide.bs.modal", (e) => {
        if (!alterado || !editavel || e.target.id !== "modalHolerite") return;
        e.preventDefault();
        Swal.fire({
            icon: "question", title: "Descartar as alterações?", showCancelButton: true,
            confirmButtonText: "Descartar", cancelButtonText: "Continuar editando",
        }).then((r) => {
            if (!r.isConfirmed) return;
            alterado = false;
            $("#modalHolerite").modal("hide");
        });
    });
}

/**
 * Abre o holerite (código codificado) ou, sem código, um novo. aoMudar() quando algo foi gravado (para a grid).
 */
export async function abrirHolerite(codigo = null, { aoMudar = () => {} } = {}) {
    ligarEventos();
    aoMudarLista = aoMudar;
    const ops = await opcoesDaTela();
    if (codigo) {
        if (await carregar(codigo)) $("#modalHolerite").modal("show");
        return;
    }
    if (!permitido(ops, "novo")) return;
    atual = null;
    editavel = true;
    preencher(null);
    $("#modalHoleriteTitulo").text("Novo holerite");
    $("#hl_subtitulo").text("O pagamento é gerado depois de salvar.");
    $("#hl_aviso").addClass("d-none");
    aplicarEdicao();
    desenharItens();
    cartaoPagamento(null);
    desenharAcoes(null);
    alterado = false;
    $("#modalHolerite").modal("show");
    setTimeout(() => $("#hl_buscar_funcionario").trigger("focus"), 400);
}
