import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { janela, consultar, falhou, tabela, moeda, dataBr, escapar, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { abrirRegras } from "./regras.js";

/*
 * Ações da Conciliação bancária (linhas do extrato e lançamentos): confirmar (com a escolha da diferença), buscar título ou
 * lançamento, dividir em vários títulos, título novo, transferência, regra pela linha, ignorar, desfazer, histórico, e na
 * aba Lançamentos: conciliar/desconciliar, detalhes, origem, documento, plano, excluir e abrir o título. Toda gravação vai
 * para a API (tudo ou nada); os avisos 403/409/422 da API aparecem como vieram.
 */

let ctx = null;
const titulos = (l) => (l.tipo === "C" ? { pr: "R", nome: "a receber", pessoa: "Cliente", endpointPessoa: "/cliente/" } : { pr: "P", nome: "a pagar", pessoa: "Fornecedor", endpointPessoa: "/fornecedor/" });
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const hoje = () => new Date().toLocaleDateString("en-CA");
const PERMISSAO_BOTAO = { detalhes: "detalhes", origem: "origem", vinculo: "", historico: "", historico_lanc: "" };

// Modais empilhados (busca aberta por cima de um formulário): cada um acima do anterior
if (!window.__concModais) {
    window.__concModais = true;
    $(document).on("show.bs.modal", ".modal", function () {
        const z = 1050 + 10 * $(".modal:visible").length;
        $(this).css("z-index", z);
        setTimeout(() => $(".modal-backdrop").not(".conc-pilha").css("z-index", z - 1).addClass("conc-pilha"));
    });
    $(document).on("hidden.bs.modal", ".modal", () => { if ($(".modal:visible").length) $("body").addClass("modal-open"); });
}

async function gravar(rota, corpo, titulo) {
    const r = await api_requisicao("POST", rota, corpo);
    if (!r.ok) { await avisarErroApi(r, titulo); return null; }
    return r.dados;
}

// ---------- confirmação ----------

/** Pergunta como tratar a diferença de valor (nunca quita sem perguntar). Devolve { diferenca, vencimento_restante } ou null. */
async function escolherDiferenca(l, devido) {
    const dif = Math.round((l.valor - devido) * 100) / 100;
    if (dif > 0) {
        const r = await Swal.fire({
            icon: "question", title: `O banco tem ${moeda(dif)} a mais`,
            html: `Linha ${escapar(l.descricao)}: ${moeda(l.valor)} · título: ${moeda(devido)}.<br>Como lançar a diferença no título?`,
            input: "radio", inputOptions: { juros: "Juros", multa: "Multa" }, inputValue: "juros", showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        });
        return r.isConfirmed ? { diferenca: r.value } : null;
    }
    const r = await Swal.fire({
        icon: "question", title: `O banco tem ${moeda(-dif)} a menos`,
        html: `Linha ${escapar(l.descricao)}: ${moeda(l.valor)} · título: ${moeda(devido)}.<br>Como tratar a diferença?
            <div class="text-left mt-3">
                <div class="custom-control custom-radio"><input type="radio" id="dif_desconto" name="dif" value="desconto" class="custom-control-input" checked><label class="custom-control-label" for="dif_desconto">Desconto: quita o título com ${moeda(-dif)} de desconto</label></div>
                <div class="custom-control custom-radio mt-1"><input type="radio" id="dif_parcial" name="dif" value="parcial" class="custom-control-input"><label class="custom-control-label" for="dif_parcial">Baixa parcial: o restante (${moeda(-dif)}) fica num título novo em aberto</label></div>
                <div class="form-group mt-2 mb-0" id="grupo_venc_restante" style="display:none"><label class="small mb-1" for="venc_restante">Vencimento do restante</label><input type="date" id="venc_restante" class="form-control" value="${escapar(l.sugestao && l.sugestao.vencimento && l.sugestao.vencimento > hoje() ? l.sugestao.vencimento : hoje())}"></div>
            </div>`,
        didOpen: () => { $("input[name=dif]").on("change", () => $("#grupo_venc_restante").toggle($("#dif_parcial").is(":checked"))); },
        showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        preConfirm: () => ({ diferenca: $("#dif_parcial").is(":checked") ? "parcial" : "desconto", vencimento_restante: $("#venc_restante").val() }),
    });
    return r.isConfirmed ? r.value : null;
}

/** Confirma as sugestões das linhas (uma ou várias): tudo ou nada na API. */
export async function confirmarLinhas(linhas) {
    if (!linhas.length) return;
    const itens = [];
    for (const l of linhas) {
        const s = l.sugestao;
        const item = { linha: l.codigo };
        if (s && s.tipo === "T" && Math.abs(Number(s.diferenca) || 0) >= 0.005) {
            if (linhas.length > 1) {
                // No lote, só as sem diferença; as com diferença são revisadas uma a uma
                continue;
            }
            const escolha = await escolherDiferenca(l, Number(s.valor) || (l.valor - Number(s.diferenca)));
            if (!escolha) return;
            Object.assign(item, escolha);
        }
        itens.push(item);
    }
    const puladas = linhas.length - itens.length;
    if (!itens.length) return Swal.fire({ icon: "info", title: "Revise uma a uma", text: "As linhas selecionadas têm diferença de valor: use o botão Revisar de cada uma para escolher juros, desconto ou baixa parcial." });
    if (linhas.length > 1) {
        const ok = await Swal.fire({
            icon: "question", title: `Confirmar ${itens.length} ${itens.length === 1 ? "linha" : "linhas"}?`,
            html: `Cada linha é conciliada com a sugestão (baixa do título, lançamento existente ou regra), na data do banco.<br><small class="text-muted">É tudo ou nada: se alguma não puder, nenhuma é gravada.${puladas ? ` ${puladas} com diferença de valor ficaram de fora (revise uma a uma).` : ""}</small>`,
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        });
        if (!ok.isConfirmed) return;
    }
    const r = await gravar("/conciliacao_bancaria/confirmar", { conta: ctx.contaAtual().codigo, itens }, "Nada foi conciliado");
    if (!r) return;
    toastr.success(r.message, "Conciliação");
    ctx.recarregar();
}

async function confirmarCom(l, corpo, titulo = "Não foi possível conciliar") {
    const r = await gravar("/conciliacao_bancaria/confirmar", { conta: ctx.contaAtual().codigo, itens: [{ linha: l.codigo, ...corpo }] }, titulo);
    if (r) { toastr.success(r.message, "Conciliação"); ctx.recarregar(); }
    return r;
}

/** Depois de escolher o par: concilia agora ou só deixa como sugestão. */
async function usarEscolha(l, { tipo, id, devido, rotulo }) {
    const r = await Swal.fire({
        icon: "question", title: "Usar este par?", html: `${escapar(rotulo)}<br><small class="text-muted">Linha: ${escapar(l.descricao)} · ${moeda(l.valor)}</small>`,
        showDenyButton: true, showCancelButton: true, confirmButtonText: "Conciliar agora", denyButtonText: "Deixar como sugestão", cancelButtonText: "Cancelar",
    });
    if (r.isDenied) {
        const g = await gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo, id }, "Não foi possível trocar a sugestão");
        if (g) { toastr.success("Sugestão trocada.", "Conciliação"); ctx.recarregar(); }
        return;
    }
    if (!r.isConfirmed) return;
    if (tipo === "L") return confirmarCom(l, { acao: "lancamento", lancamento: id });
    const corpo = { acao: "titulos", titulos: [{ tipo: titulos(l).pr, codigo: id }] };
    if (devido !== undefined && Math.abs(l.valor - devido) >= 0.005) {
        const escolha = await escolherDiferenca(l, devido);
        if (!escolha) return;
        Object.assign(corpo, escolha);
    }
    return confirmarCom(l, corpo);
}

function buscarTitulo(l, aoSelecionar) {
    const t = titulos(l);
    abrirBusca({
        titulo: `Título ${t.nome} para ${moeda(l.valor)}`,
        endpoint: "/conciliacao_bancaria/titulos",
        params: { tipo: t.pr },
        placeholder: `Documento, ${t.pessoa.toLowerCase()}, CPF/CNPJ, valor ou código`,
        item: (r) => ({
            codigo: r.codigo,
            titulo: `${r.documento || r.codigo} · ${moeda(r.valor)}`,
            subtitulo: r.pessoa || "",
            detalhes: [{ icone: "fa-calendar", texto: `vence ${dataBr(r.vencimento)}` }, { icone: "fa-id-card", texto: r.documento_pessoa }, { icone: "fa-building", texto: `empresa ${r.filial}` }],
            selo: Math.abs(r.valor - l.valor) < 0.005 ? { texto: "mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: aoSelecionar || ((r) => usarEscolha(l, { tipo: "T", id: r.codigo, devido: r.valor, rotulo: `Título ${r.documento || r.codigo} · ${r.pessoa || ""} · ${moeda(r.valor)}` })),
    });
}

function buscarLancamento(l) {
    abrirBusca({
        titulo: `Lançamento da conta para ${moeda(l.valor)}`,
        endpoint: "/conciliacao_bancaria/lancamentos_abertos",
        params: { conta: ctx.contaAtual().codigo, tipo: l.tipo },
        placeholder: "Histórico, valor ou código",
        item: (r) => ({
            codigo: r.id, titulo: `${moeda(r.valor)} · ${dataBr(r.data)}`, subtitulo: r.historico || "",
            selo: Math.abs(r.valor - l.valor) < 0.005 ? { texto: "mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: (r) => usarEscolha(l, { tipo: "L", id: r.id, rotulo: `Lançamento ${r.id} · ${r.historico || ""} · ${moeda(r.valor)}` }),
    });
}

// ---------- formulários em modal ----------

/** Campo de busca (texto + código escondido + botão) para os formulários dos modais. */
const campoBusca = (id, rotulo, obrigatorio = false) => `
    <div class="form-group">
        <label for="${id}_texto" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
        <div class="input-group">
            <input type="text" id="${id}_texto" class="form-control" readonly placeholder="Clique em buscar">
            <input type="hidden" id="${id}">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}"><i class="fas fa-search"></i></button></div>
        </div>
    </div>`;

const BUSCAS = {
    cliente: { titulo: "Cliente", endpoint: "/cliente/", params: { ativo: "S" }, placeholder: "Nome, CNPJ/CPF ou código", ordem: { campo: "codigo", ordem: "desc" }, ordemBusca: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: textoValido(r.nome) || textoValido(r.apelido), subtitulo: textoValido(r.apelido), detalhes: [{ icone: "fa-id-card", texto: r.doc || r.cpf }] }), texto: (r) => `${r.codigo} - ${textoValido(r.nome) || textoValido(r.apelido)}` },
    fornecedor: { titulo: "Fornecedor", endpoint: "/fornecedor/", params: { ativo: "S" }, placeholder: "Nome, CNPJ ou código", ordem: { campo: "codigo", ordem: "desc" }, ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: textoValido(r.nome_fantasia) || textoValido(r.razao_social), subtitulo: textoValido(r.razao_social), detalhes: [{ icone: "fa-id-card", texto: r.cnpj }] }), texto: (r) => `${r.codigo} - ${textoValido(r.nome_fantasia) || textoValido(r.razao_social)}` },
    plano: { titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null }), texto: (r) => `${r.codigo} - ${r.nome}` },
    centro: { titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => `${r.codigo} - ${r.nome}` },
    tipo_recebimento: { titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => `${r.codigo} - ${r.nome}` },
};

/** Liga os botões [data-buscar] do modal às buscas (o id do campo diz qual busca usar: data-busca ou o próprio id). */
export function ligarBuscas($m) {
    $m.on("click", "[data-buscar]", function () {
        const id = $(this).data("buscar");
        const qual = $(`#${id}`).data("busca") || id.replace(/^(regra|novo|transf|plano_lanc)_/, "");
        const b = BUSCAS[qual];
        if (!b) return;
        abrirBusca({
            ...b, aoSelecionar: (r) => { $(`#${id}`).val(r.codigo); $(`#${id}_texto`).val(b.texto(r)); },
            aoLimpar: () => { $(`#${id}`).val(""); $(`#${id}_texto`).val(""); }, temValor: () => !!$(`#${id}`).val(),
        });
    });
}

function modalFormulario(titulo, subtitulo, corpo, rotuloBotao, aoSalvar) {
    const $m = janela(titulo, subtitulo, "modal-lg");
    $m.find(".modal-body").html(`<form onsubmit="return false">${corpo}</form>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary conc-salvar">${rotuloBotao}</button>`);
    ligarBuscas($m);
    $m.on("click", ".conc-salvar", async () => {
        const ok = await aoSalvar($m);
        if (ok) $m.modal("hide");
    });
    return $m;
}

function pendentes($m, campos) {
    const faltam = campos.filter(([id]) => !String($m.find(`#${id}`).val() || "").trim()).map(([, nome]) => nome);
    if (faltam.length) { Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.join(", ")}.` }); return true; }
    return false;
}

function abrirNovo(l) {
    const t = titulos(l);
    const conta = ctx.contaAtual();
    modalFormulario(`Novo título ${t.nome}`, `${escapar(l.descricao)} · ${moeda(l.valor)} em ${dataBr(l.data)} — cria, baixa e concilia de uma vez`, `
        <div class="row">
            <div class="col-md-6">${campoBusca(`novo_${t.pr === "R" ? "cliente" : "fornecedor"}`, t.pessoa, true)}</div>
            <div class="col-md-6"><div class="form-group"><label for="novo_documento">Documento</label><input type="text" id="novo_documento" class="form-control" maxlength="${t.pr === "R" ? 20 : 30}" value="${escapar(l.documento || "")}"></div></div>
            <div class="col-md-6">${campoBusca("novo_plano", "Plano financeiro", true)}</div>
            <div class="col-md-6">${campoBusca("novo_centro", "Centro de custo")}</div>
            <div class="col-md-6">${campoBusca("novo_tipo_recebimento", t.pr === "R" ? "Tipo de recebimento" : "Tipo de pagamento")}</div>
            <div class="col-md-6"><div class="form-group"><label for="novo_filial">Empresa</label><input type="number" id="novo_filial" class="form-control" value="${escapar(conta.filial)}" min="1"><div class="ajuda">Empresa do título (a da conta, se não mudar).</div></div></div>
            <div class="col-12"><div class="form-group mb-0"><label for="novo_historico">Histórico</label><input type="text" id="novo_historico" class="form-control" value="${escapar(l.descricao)}"></div></div>
        </div>
        <p class="ajuda mt-2 mb-0">O título nasce com o valor e a data da linha do banco e já sai baixado e conciliado nesta conta.${l.cnpj_cpf ? ` CPF/CNPJ no extrato: <strong>${escapar(l.cnpj_cpf)}</strong>.` : ""}</p>`,
    "Criar e conciliar", async ($m) => {
        const pessoa = `novo_${t.pr === "R" ? "cliente" : "fornecedor"}`;
        if (pendentes($m, [[pessoa, t.pessoa], ["novo_plano", "Plano financeiro"]])) return false;
        return !!(await confirmarCom(l, { acao: "novo", novo: {
            pessoa: $m.find(`#${pessoa}`).val(), plano: $m.find("#novo_plano").val(), centro: $m.find("#novo_centro").val(), tipo_recebimento: $m.find("#novo_tipo_recebimento").val(),
            filial: $m.find("#novo_filial").val(), documento: $m.find("#novo_documento").val(), historico: $m.find("#novo_historico").val(),
        } }, "Não foi possível criar o título"));
    });
}

function abrirTransferencia(l) {
    const conta = ctx.contaAtual();
    const outras = ctx.estado.contas.filter((c) => String(c.codigo) !== String(conta.codigo));
    modalFormulario("Transferência entre contas", `${escapar(l.descricao)} · ${moeda(l.valor)} em ${dataBr(l.data)}`, `
        <div class="form-group"><label for="transf_conta" class="obrigatorio">${l.tipo === "D" ? "Conta de destino" : "Conta de origem"}</label>
            <select id="transf_conta" class="form-control"><option value="">Escolha</option>${outras.map((c) => `<option value="${c.codigo}">${escapar(c.nome)}</option>`).join("")}</select></div>
        <div class="row"><div class="col-md-6">${campoBusca("transf_plano", "Plano financeiro", true)}</div><div class="col-md-6">${campoBusca("transf_centro", "Centro de custo")}</div></div>
        <div class="form-group mb-0"><label for="transf_historico">Histórico</label><input type="text" id="transf_historico" class="form-control" placeholder="Transferência ${l.tipo === "D" ? "para" : "de"} ..."></div>
        <p class="ajuda mt-2 mb-0">Lança a ${l.tipo === "D" ? "saída" : "entrada"} nesta conta, já conciliada na data do banco, e a ${l.tipo === "D" ? "entrada" : "saída"} na outra conta, em aberto, para conciliar com o extrato dela.</p>`,
    "Lançar e conciliar", async ($m) => {
        if (pendentes($m, [["transf_conta", "Conta"], ["transf_plano", "Plano financeiro"]])) return false;
        return !!(await confirmarCom(l, { acao: "transferencia", transferencia: { conta: $m.find("#transf_conta").val(), plano: $m.find("#transf_plano").val(), centro: $m.find("#transf_centro").val(), historico: $m.find("#transf_historico").val() } }, "Não foi possível lançar a transferência"));
    });
}

function abrirDividir(l) {
    const escolhidos = [];
    const t = titulos(l);
    const $m = modalFormulario("Dividir em vários títulos", `${escapar(l.descricao)} · ${moeda(l.valor)} — a soma tem de dar o valor da linha`, `
        <div id="dividir_lista"></div>
        <button type="button" class="btn btn-outline-primary btn-sm mt-2" id="dividir_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar título ${t.nome}</button>
        <div class="mt-2 small" id="dividir_soma"></div>`, "Baixar e conciliar", async () => {
        const soma = escolhidos.reduce((s, x) => s + (Number(x.valor) || 0), 0);
        if (escolhidos.length < 2) { Swal.fire({ icon: "warning", title: "Escolha ao menos dois títulos" }); return false; }
        if (Math.abs(soma - l.valor) >= 0.005) { Swal.fire({ icon: "warning", title: "A soma não fecha", text: `Títulos: ${moeda(soma)} · linha: ${moeda(l.valor)}.` }); return false; }
        return !!(await confirmarCom(l, { acao: "titulos", titulos: escolhidos.map((x) => ({ tipo: t.pr, codigo: x.codigo, valor: x.valor })) }));
    });
    const desenhar = () => {
        const soma = escolhidos.reduce((s, x) => s + (Number(x.valor) || 0), 0);
        $m.find("#dividir_lista").html(escolhidos.length ? tabela([["Título"], ["Valor", true], [""]], escolhidos.map((x, i) => `<tr><td>${escapar(x.rotulo)}</td><td class="text-right">${moeda(x.valor)}</td><td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-tirar="${i}"><i class="fas fa-times"></i></button></td></tr>`), "") : '<p class="text-muted mb-0">Nenhum título ainda.</p>');
        $m.find("#dividir_soma").html(`Soma: <strong>${moeda(soma)}</strong> de ${moeda(l.valor)} ${Math.abs(soma - l.valor) < 0.005 ? '<i class="fas fa-check-circle text-success"></i>' : `<span class="text-danger">(falta ${moeda(l.valor - soma)})</span>`}`);
    };
    $m.on("click", "#dividir_adicionar", () => buscarTitulo(l, (r) => {
        if (!escolhidos.some((x) => x.codigo === r.codigo)) escolhidos.push({ codigo: r.codigo, valor: r.valor, rotulo: `${r.documento || r.codigo} · ${r.pessoa || ""}` });
        desenhar();
    }));
    $m.on("click", "[data-tirar]", function () { escolhidos.splice(Number($(this).data("tirar")), 1); desenhar(); });
    desenhar();
}

// ---------- outras ações da linha ----------

async function ignorar(linhas) {
    const r = await Swal.fire({
        icon: "question", title: `Ignorar ${linhas.length === 1 ? "a linha" : `${linhas.length} linhas`}?`, input: "text", inputLabel: "Motivo (fica no histórico)",
        inputPlaceholder: "Ex.: lançado em outra conta, estorno do próprio banco", showCancelButton: true, confirmButtonText: "Ignorar", cancelButtonText: "Cancelar",
        inputValidator: (v) => (String(v || "").trim().length < 3 ? "Informe o motivo." : undefined),
    });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/ignorar", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), motivo: r.value }, "Não foi possível ignorar");
    if (g) { toastr.success("Linha(s) ignorada(s).", "Conciliação"); ctx.recarregar(); }
}

async function reconsiderar(linhas) {
    const g = await gravar("/conciliacao_bancaria/ignorar", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), desfazer: true }, "Não foi possível");
    if (g) { toastr.success("Linha(s) de volta à conciliação.", "Conciliação"); ctx.recarregar(); }
}

async function desfazer(linhas) {
    const lancou = linhas.some((l) => l.acao && l.acao !== "L");
    const r = await Swal.fire({
        icon: "warning", title: `Desfazer ${linhas.length === 1 ? "a conciliação" : `${linhas.length} conciliações`}?`,
        html: `O lançamento volta a ficar não conciliado (saldo conciliado, cheque e comissão como no desktop) e a linha volta a pendente.
            ${lancou ? `<div class="custom-control custom-checkbox text-left mt-3"><input type="checkbox" class="custom-control-input" id="desfazer_estornar"><label class="custom-control-label" for="desfazer_estornar">Desfazer também o que a conciliação lançou: estorno da baixa (o título volta a ficar em aberto), conta a pagar da tarifa, lançamento direto ou transferência</label></div>` : ""}`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
        preConfirm: () => ({ estornar: $("#desfazer_estornar").is(":checked") }),
    });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/desfazer", { conta: ctx.contaAtual().codigo, linhas: linhas.map((l) => l.codigo), estornar: r.value.estornar }, "Nada foi desfeito");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

function historico(tabelaNome, registroId, titulo) {
    const modelo = document.getElementById("modelo_historico");
    if (!modelo) return Swal.fire({ icon: "info", title: "Histórico", text: "O histórico de alterações aparece para quem tem a permissão de Parâmetros > Log de usuário (065.01)." });
    const $m = janela(titulo, "Quem alterou, quando e o que mudou", "modal-lg");
    $m.find(".modal-body").html(modelo.innerHTML);
    $m.find("#secao_historico").addClass("show");
    iniciarHistorico({ tabela: tabelaNome, registroId, secao: $m.find("#secao_historico") });
    $m.find("#secao_historico").trigger("show.bs.collapse");
}

/** Detalhe da linha (vínculo das conciliadas, sugestão das pendentes). */
export function abrirLinha(l) {
    const $m = janela(`Linha do extrato · ${dataBr(l.data)}`, `${escapar(l.descricao)} · ${l.tipo === "D" ? "−" : "+"}${moeda(l.valor)}`, "modal-lg");
    const v = l.vinculo || {};
    const partes = [`<dl class="row mb-0">
        <dt class="col-sm-4">Situação</dt><dd class="col-sm-8">${escapar({ conciliada: "Conciliada", ignorada: "Ignorada", sugerida: "Sugerida", revisar: "Revisar", sem_par: "Sem par" }[l.situacao] || "")}${l.conciliada_em ? ` em ${dataBr(l.conciliada_em)}` : ""}</dd>
        <dt class="col-sm-4">Documento / CPF-CNPJ</dt><dd class="col-sm-8">${escapar([l.documento, l.cnpj_cpf].filter(Boolean).join(" · ") || "—")}</dd>
        <dt class="col-sm-4">Origem</dt><dd class="col-sm-8">${l.origem === "F" ? "Open Finance" : "Arquivo OFX"}${l.fitid ? ` · identificador ${escapar(l.fitid)}` : ""}</dd>
        ${l.ignorada_motivo ? `<dt class="col-sm-4">Motivo de ignorar</dt><dd class="col-sm-8">${escapar(l.ignorada_motivo)}</dd>` : ""}
        ${l.sugestao ? `<dt class="col-sm-4">Sugestão</dt><dd class="col-sm-8">${escapar(l.sugestao.motivo || "")}</dd>` : ""}
    </dl>`];
    if (l.situacao === "conciliada") {
        partes.push(`<h6 class="mt-3">Lançamento(s) na conta</h6>${tabela([["Código"], ["Data"], ["Histórico"], ["Valor", true], ["Conciliado"]], (v.lancamentos || []).map((mv) => `<tr><td>${mv.id}</td><td>${dataBr(mv.data)}</td><td>${escapar(mv.historico || "")}</td><td class="text-right">${mv.valor !== undefined ? moeda(mv.valor) : ""}</td><td>${mv.conciliado === "S" ? `Sim, ${dataBr(mv.data_conciliacao)}` : "Não"}</td></tr>`), "Nenhum lançamento (pode ter sido excluído no desktop).")}`);
        if ((v.titulos || []).length) partes.push(`<h6 class="mt-3">Títulos baixados</h6>${tabela([["Tipo"], ["Código"], ["Documento"]], v.titulos.map((t) => `<tr><td>${t.tipo === "R" ? "A receber" : "A pagar"}</td><td>${t.codigo}</td><td>${escapar(t.documento || "")}</td></tr>`), "")}`);
    }
    $m.find(".modal-body").html(partes.join(""));
}

// ---------- aba Lançamentos ----------

async function conciliarLancamentos(ids) {
    const data = $("#data_conciliacao").val() || hoje();
    const g = await gravar("/conciliacao_bancaria/lancamentos/conciliar", { lancamentos: ids, data }, "Nada foi conciliado");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

async function desconciliarLancamentos(ids) {
    const r = await Swal.fire({ icon: "warning", title: `Desconciliar ${ids.length === 1 ? "o lançamento" : `${ids.length} lançamentos`}?`, html: "O saldo conciliado da conta é refeito e a linha do extrato ligada volta a pendente.", showCancelButton: true, confirmButtonText: "Desconciliar", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
    if (!r.isConfirmed) return;
    const g = await gravar("/conciliacao_bancaria/lancamentos/desconciliar", { lancamentos: ids }, "Nada foi desconciliado");
    if (g) { toastr.success(g.message, "Conciliação"); ctx.recarregar(); }
}

async function detalhes(id) {
    const $m = janela(`Detalhes da baixa · lançamento ${id}`, "Títulos baixados com este lançamento");
    try {
        const d = await consultar(`/conciliacao_bancaria/lancamentos/${id}/detalhes`);
        $m.find(".modal-body").html(`<p class="mb-2">${escapar(d.lancamento.historico || "")} · ${d.lancamento.tipo === "C" ? "entrada" : "saída"} de <strong>${moeda(d.lancamento.valor)}</strong> em ${dataBr(d.lancamento.data)}${d.lancamento.conciliado === "S" ? ` · conciliado em ${dataBr(d.lancamento.data_conciliacao)}` : ""}</p>
            ${tabela([["Título"], ["Cliente/fornecedor"], ["Vencimento"], ["Valor", true], ["Desconto", true], ["Juros/multa", true], ["Pago", true], ["Pagamento"]], d.titulos.map((t) => `<tr><td>${t.tipo === "R" ? "Receber" : "Pagar"} ${escapar(t.documento || t.codigo)}</td><td>${escapar(t.pessoa || "")}</td><td>${dataBr(t.vencimento)}</td><td class="text-right">${moeda(t.valor)}</td><td class="text-right">${moeda(t.desconto)}</td><td class="text-right">${moeda(Number(t.juros) + Number(t.multa))}</td><td class="text-right">${moeda(t.valor_pago)}</td><td>${dataBr(t.data_pagamento)}</td></tr>`), "Lançamento direto: não há título ligado.")}
            ${d.ocultos ? `<p class="small text-muted mt-2">${d.ocultos} título(s) de empresa não liberada para você.</p>` : ""}`);
    } catch (r) { falhou($m, r); }
}

async function origem(id) {
    const $m = janela(`Origem do lançamento ${id}`, "", "modal-lg");
    try {
        const d = await consultar(`/conciliacao_bancaria/lancamentos/${id}/origem`);
        $m.find(".modal-body").html(`<ul class="mb-0">${d.origens.map((o) => `<li>${escapar(o)}</li>`).join("")}</ul>`);
    } catch (r) { falhou($m, r); }
}

async function alterarDocumento(l) {
    const r = await Swal.fire({ title: "Alterar documento do título", input: "text", inputValue: l.documento || "", inputLabel: `Lançamento ${l.codigo}`, showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("PUT", `/conciliacao_bancaria/lancamentos/${l.codigo}/documento`, { documento: r.value });
    if (!g.ok) return avisarErroApi(g, "Não foi possível alterar o documento");
    toastr.success("Documento alterado.", "Conciliação");
    ctx.recarregar();
}

function alterarPlano(l) {
    const $m = modalFormulario(`Alterar lançamento ${l.codigo}`, `${l.tipo === "C" ? "Entrada" : "Saída"} de ${moeda(l.valor)} em ${dataBr(l.data_mvto)}`, `
        <div class="row"><div class="col-md-6">${campoBusca("plano_lanc_plano", "Plano financeiro", true)}</div><div class="col-md-6">${campoBusca("plano_lanc_centro", "Centro de custo")}</div></div>
        <div class="form-group mb-0"><label for="plano_lanc_historico" class="obrigatorio">Histórico</label><input type="text" id="plano_lanc_historico" class="form-control" maxlength="250"></div>`,
    "Salvar", async ($f) => {
        if (pendentes($f, [["plano_lanc_plano", "Plano financeiro"], ["plano_lanc_historico", "Histórico"]])) return false;
        const g = await api_requisicao("PUT", `/conciliacao_bancaria/lancamentos/${l.codigo}/plano`, { plano: $f.find("#plano_lanc_plano").val(), centro: $f.find("#plano_lanc_centro").val(), historico: $f.find("#plano_lanc_historico").val() });
        if (!g.ok) { avisarErroApi(g, "Não foi possível alterar"); return false; }
        toastr.success("Lançamento alterado.", "Conciliação");
        ctx.recarregar();
        return true;
    });
    $m.find("#plano_lanc_plano").val(l.plano || ""); $m.find("#plano_lanc_plano_texto").val(l.plano ? `${l.plano} - ${l.plano_nome || ""}` : "");
    $m.find("#plano_lanc_centro").val(l.centro || ""); $m.find("#plano_lanc_centro_texto").val(Number(l.centro) ? `${l.centro} - ${l.centro_nome || ""}` : "");
    $m.find("#plano_lanc_historico").val(l.historico || "");
}

async function excluirLancamento(l) {
    const r = await Swal.fire({ icon: "warning", title: `Excluir o lançamento ${l.codigo}?`, html: `${escapar(l.historico)} · ${moeda(l.valor)}<br><small class="text-muted">Só lançamentos diretos não conciliados podem ser excluídos; o saldo da conta é refeito.</small>`, showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
    if (!r.isConfirmed) return;
    const g = await api_requisicao("DELETE", `/conciliacao_bancaria/lancamentos/${l.codigo}`);
    if (!g.ok) return avisarErroApi(g, "Não foi possível excluir");
    toastr.success("Lançamento excluído.", "Conciliação");
    ctx.recarregar();
}

function abrirTitulo(l) {
    const receber = l.origem === "R";
    abrirTelaFiltrada({
        chave: receber ? "recebimentos" : "pagamentos", rota: receber ? "financial/receipts" : "financial/payments",
        condicao: { op: "E", itens: [{ campo: "codigo", operador: "igual", valor: Number(l.titulo) }] },
        filtros: { situacao: "todos" },
    });
}

// ---------- ligação dos cliques ----------

const selecionadas = () => ctx.estado.tabelas.extrato.column(0).checkboxes.selected().toArray().map(Number).map((i) => ctx.estado.linhas.get(i)).filter(Boolean);
const selecionadosLanc = () => ctx.estado.tabelas.lancamentos.column(0).checkboxes.selected().toArray().map(Number);

export function ligarAcoes(opcoes) {
    ctx = opcoes;
    $(document).on("click", "[data-conc], [data-conc-acao]", function (e) {
        e.preventDefault();
        const acao = $(this).data("conc") || $(this).data("conc-acao");
        const codigo = Number($(this).data("codigo"));
        const perm = PERMISSAO_BOTAO[acao];
        const aviso = perm ? avisoPermissao(perm) : "";
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso });
        const l = ctx.estado.linhas.get(codigo);
        const mv = ctx.estado.lancamentos.get(codigo);
        switch (acao) {
            case "confirmar": return l && (l.sugestao ? confirmarLinhas([l]) : buscarTitulo(l));
            case "buscar": return l && buscarTitulo(l);
            case "buscar_lancamento": return l && buscarLancamento(l);
            case "novo": return l && abrirNovo(l);
            case "dividir": return l && abrirDividir(l);
            case "transferencia": return l && abrirTransferencia(l);
            case "criar_regra": return l && abrirRegras({ nova: { descricao: String(l.descricao || "").replace(/[\d./-]{5,}/g, "").trim().slice(0, 50), tipoLinha: l.tipo, conta: ctx.contaAtual().codigo }, aoMudar: () => ctx.recalcular() });
            case "ignorar": return l && ignorar([l]);
            case "reconsiderar": return l && reconsiderar([l]);
            case "rejeitar": return l && gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo: null, rejeitar: true }, "Não foi possível").then((g) => g && ctx.recarregar());
            case "automatico": return l && gravar("/conciliacao_bancaria/sugestao", { conta: ctx.contaAtual().codigo, linha: l.codigo, tipo: null }, "Não foi possível").then((g) => g && ctx.recarregar());
            case "vinculo": return l && abrirLinha(l);
            case "desfazer": return l && desfazer([l]);
            case "historico": return historico("cad_extratobanco_linhas", codigo, `Histórico da linha ${codigo} do extrato`);
            case "conciliar_lanc": return conciliarLancamentos([codigo]);
            case "desconciliar_lanc": return desconciliarLancamentos([codigo]);
            case "detalhes": return detalhes(codigo);
            case "origem": return origem(codigo);
            case "documento": return mv && alterarDocumento(mv);
            case "plano": return mv && alterarPlano(mv);
            case "excluir_lanc": return mv && excluirLancamento(mv);
            case "historico_lanc": return historico("mv_conta", codigo, `Histórico do lançamento ${codigo}`);
            case "abrir_titulo": return mv && abrirTitulo(mv);
            default: return undefined;
        }
    });

    $("#btnIgnorarSelecionadas").on("click", () => {
        const sel = selecionadas();
        const pend = sel.filter((l) => l.situacao !== "conciliada" && l.situacao !== "ignorada");
        if (pend.length) return ignorar(pend);
        const ign = sel.filter((l) => l.situacao === "ignorada");
        if (ign.length) return reconsiderar(ign);
        return undefined;
    });
    $("#btnDesfazerSelecionadas").on("click", () => { const c = selecionadas().filter((l) => l.situacao === "conciliada"); if (c.length) desfazer(c); });
    $("#btnConciliarLanc").on("click", () => {
        const ids = selecionadosLanc().filter((i) => (ctx.estado.lancamentos.get(i) || {}).conciliado !== "S");
        if (ids.length) conciliarLancamentos(ids);
    });
    $("#btnDesconciliarLanc").on("click", () => {
        const ids = selecionadosLanc().filter((i) => (ctx.estado.lancamentos.get(i) || {}).conciliado === "S");
        if (ids.length) desconciliarLancamentos(ids);
    });
    // Cartões do celular: marcar = selecionar a linha na grade; paginação pela grade
    $(document).on("change", "#cards_extrato .cc-marcar", function () {
        const t = ctx.estado.tabelas.extrato;
        const codigo = Number($(this).data("codigo"));
        const marcado = $(this).is(":checked");
        t.rows({ page: "current" }).every(function () {
            if (Number(this.data()[0]) === codigo) t.cell(this.index(), 0).checkboxes.select(marcado);
        });
        $(document).trigger("conc:selecao");
    });
    $(document).on("click", "#cards_extrato .cc-pagina", function () { ctx.estado.tabelas.extrato.page($(this).data("pagina")).draw("page"); window.scrollTo({ top: 0, behavior: "smooth" }); });
}
