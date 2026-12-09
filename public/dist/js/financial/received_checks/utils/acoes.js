import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { showSpinner, hideSpinner } from "../../../helpers/form.js";
import { itensMenu, janela, tabela as tabelaHtml, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { campoBusca, ligarBuscas, valorCampo } from "./campos.js";

/*
 * Menu "Mais ações" dos cheques recebidos (linha da grid, prévia e tela do cheque) com o menu de botão direito do
 * desktop: Origem/Destino, Devolução/Substituição, Desfazer substituição, Trocar, Cancelar desconto / efetuar devolução e
 * Estornar cancelamento de desconto e Exportação - Layout RGBsys, mais Alterar/Excluir.
 * Antes de abrir uma ação, o cheque é lido de novo (GET /cheque_recebido/:id): se a situação não permitir, aparece o
 * motivo (o mesmo que a API devolveria). Sem a permissão (data-aviso-<ação> na .tela) o item mostra o aviso.
 */

const hoje = () => new Date().toLocaleDateString("sv-SE");
let catalogo = null;

/** Alíneas e regras da devolução (catálogo da API), carregadas uma vez. */
async function carregarCatalogo() {
    if (catalogo) return catalogo;
    const r = await api_requisicao("GET", "/cheque_recebido/filtros");
    catalogo = r.ok ? r.dados : { alineas: [], alineas_substituto_obrigatorio: [0, 12, 13, 14, 20, 21, 22, 23, 24, 39] };
    return catalogo;
}
const opcoesAlinea = (selecionada) => catalogo.alineas.map((a) => `<option value="${a.codigo}"${Number(selecionada) === a.codigo ? " selected" : ""}>${String(a.codigo).padStart(2, "0")} - ${escapar(a.descricao)}</option>`).join("");

/** HTML dos itens do menu para um cheque (linha da API). */
export function menuAcoes(r) {
    // Com o cheque completo (prévia e tela do cheque), o que a situação não permite fica esmaecido com o motivo
    const se = (acao) => (r.acoes && r.acoes[acao] && !r.acoes[acao].pode ? { indisponivel: r.acoes[acao].motivo } : {});
    const grupos = [
        ["Cheque", [
            ["ver", "fa-eye", "Ver cheque"],
            ["alterar", "fa-pen", "Alterar", se("alterar")],
            ["origem_destino", "fa-route", "Origem / destino..."],
        ]],
        ["Ocorrências", [
            ["devolver", "fa-undo-alt", "Devolução / substituição...", se("devolver")],
            ["desfazer", "fa-history", "Desfazer substituição...", se("desfazer")],
            ["trocar", "fa-exchange-alt", "Trocar por dinheiro no caixa...", se("trocar")],
            ["cancelar_desconto", "fa-ban", "Cancelar desconto / efetuar devolução...", se("cancelar_desconto")],
            ["estornar_cancelamento", "fa-redo-alt", "Estornar cancelamento de desconto...", se("estornar_cancelamento")],
            ["excluir", "fa-trash-alt", "Excluir", se("excluir")],
        ]],
        ["Exportação", [["exportar_rgbsys", "fa-file-export", "Exportar para o RGBsys (TXT)", se("exportar_rgbsys")]]],
    ];
    if (r.cliente) grupos.push(["Cliente", [["cliente", "fa-user", "Abrir cadastro do cliente"]]]);
    return itensMenu(grupos, { atributo: "acao-cheque", codigo: r.codigo });
}

async function lerCheque(codigo) {
    const r = await api_requisicao("GET", `/cheque_recebido/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o cheque"); return null; }
    return r.dados;
}

/** Cheque com a ação permitida; senão mostra o motivo e devolve null. */
async function chequePara(codigo, acao, titulo) {
    const c = await lerCheque(codigo);
    if (!c) return null;
    const a = c.acoes && c.acoes[acao];
    if (a && !a.pode) {
        await Swal.fire({ icon: "info", title, text: a.motivo, confirmButtonColor: "#3d5170", confirmButtonText: "Entendi" });
        return null;
    }
    return c;
}

const cabecalhoCheque = (c) => `
    <div class="border rounded p-2 mb-3 bg-light">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <div><b>Cheque nº ${escapar(c.numero)}</b> · ${escapar([c.banco, c.agencia, c.conta].filter(Boolean).join(" / "))}</div>
            <div class="grid-numero">${moeda(c.valor)}</div>
        </div>
        <div class="grid-subtitulo">${escapar(c.cliente_nome || c.emitente || "")} · ${escapar(c.situacao_texto)}${c.vencimento ? ` · vencimento ${dataBr(c.vencimento)}` : ""}${c.alinea ? ` · última alínea ${escapar(c.alinea_texto)}` : ""}</div>
    </div>`;

/** Janela de uma ação com o botão de confirmar no rodapé. Devolve o $modal. */
function janelaAcao(titulo, c, corpo, rotulo, classe = "btn-primary") {
    const $m = janela(titulo, `Cheque nº ${escapar(c.numero)}`, "modal-lg");
    $m.find(".modal-body").html(cabecalhoCheque(c) + corpo);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn ${classe}" id="ac_confirmar">${rotulo}</button>`);
    ligarBuscas($m);
    return $m;
}

/** Campos obrigatórios vazios (visíveis): marca e avisa. `buscas`: [[id, rótulo]] dos campos de busca. */
function pendentes($m, buscas = []) {
    $m.find(".is-invalid").removeClass("is-invalid");
    const faltam = [];
    $m.find("[data-obrigatorio]:visible").each(function () {
        if (!String($(this).val() || "").trim()) { $(this).addClass("is-invalid"); faltam.push($(this).data("obrigatorio")); }
    });
    buscas.filter(([id]) => $m.find(`#${id}_texto`).is(":visible") && !$m.find(`#${id}`).val()).forEach(([id, rotulo]) => {
        $m.find(`#${id}_texto`).addClass("is-invalid");
        faltam.push(rotulo);
    });
    if (faltam.length) toastr["warning"](`Preencha: ${[...new Set(faltam)].join(", ")}.`);
    return faltam.length > 0;
}

async function enviar($m, metodo, url, dados, rotulo) {
    const $b = $m ? $m.find("#ac_confirmar") : $();
    const original = $b.html();
    $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = await api_requisicao(metodo, url, dados);
    $b.prop("disabled", false).html(original);
    if (!r.ok) { avisarErroApi(r, `Não foi possível ${rotulo}`); return null; }
    if ($m) $m.modal("hide");
    toastr["success"](r.dados.message || r.mensagem || "Gravado.", "Sucesso");
    return r.dados;
}

// ---------------------------------------------------------------- devolução / substituição

/** Bloco de um título substituto (recebimento ao cliente ou pagamento ao fornecedor). */
function blocoTitulo(prefixo, titulo, pessoa) {
    return `
        <div class="border rounded p-2 mb-3 d-none" id="ac_bloco_${prefixo}">
            <div class="form-row">
                <div class="col-sm-6">${pessoa}</div>
                <div class="col-sm-6">${campoBusca(`ac_${prefixo}_empresa`, "Empresa", { tipo: "empresa", obrigatorio: true })}</div>
                <div class="col-sm-4">${campoBusca(`ac_${prefixo}_tipo`, prefixo === "rec" ? "Tipo de recebimento" : "Tipo de pagamento", { tipo: "tipo", obrigatorio: true })}</div>
                <div class="col-sm-4">${campoBusca(`ac_${prefixo}_plano`, "Plano financeiro", { tipo: "plano", obrigatorio: true })}</div>
                <div class="col-sm-4">${campoBusca(`ac_${prefixo}_centro`, "Centro de custo", { tipo: "centro" })}</div>
            </div>
            <div class="ajuda">${titulo}</div>
        </div>`;
}

async function devolver(codigo, aoConcluir) {
    const c = await chequePara(codigo, "devolver", "Devolução de cheque");
    if (!c) return;
    await carregarCatalogo();
    const op = c.opcoes_devolucao || {};
    const mv = c.lancamento;
    const clienteFixo = c.cliente > 0;
    const fornecedorFixo = c.fornecedor > 0;
    const $m = janelaAcao("Devolução / substituição de cheque", c, `
        <div class="form-row">
            <div class="form-group col-sm-4"><label class="obrigatorio" for="ac_data">Data da devolução</label><input type="date" id="ac_data" class="form-control" value="${hoje()}" data-obrigatorio="Data da devolução"></div>
            <div class="form-group col-sm-8"><label class="obrigatorio" for="ac_alinea">Alínea</label>
                ${op.alinea_troca
                    ? `<input type="text" class="form-control" readonly value="00 - Trocar / substituir (cheque em carteira)"><input type="hidden" id="ac_alinea" value="0">`
                    : `<select id="ac_alinea" class="form-control">${opcoesAlinea(11)}</select>`}
            </div>
        </div>
        ${op.estorno && mv ? `
            <div class="form-group mb-1"><label>O valor sai da conta do depósito (${escapar(c.conta_deposito_nome || mv.conta)})</label>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_estorno" id="ac_estorno_debitar" value="debitar" checked><label class="custom-control-label" for="ac_estorno_debitar">Lançar um débito de estorno na conta, na data da devolução</label></div>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_estorno" id="ac_estorno_excluir" value="excluir" ${mv.conciliado === "S" ? "disabled" : ""}><label class="custom-control-label" for="ac_estorno_excluir">Excluir o lançamento do depósito (nº ${escapar(mv.id)} de ${dataBr(mv.data)})${mv.conciliado === "S" ? " — já conciliado, não pode ser excluído" : ""}</label></div>
            </div>
            <div id="ac_bloco_estorno">${campoBusca("ac_plano_estorno", "Plano financeiro do estorno", { tipo: "plano", obrigatorio: true, valor: mv.plano || "", texto: mv.plano ? `${mv.plano} - ${mv.plano_nome || ""}` : "" })}</div>` : ""}
        <hr class="my-2">
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="ac_tem_rec"><label class="custom-control-label" for="ac_tem_rec">Gerar recebimento substituto ao cliente (conta a receber em aberto)</label>
        </div>
        ${blocoTitulo("rec", "O recebimento tem o valor do cheque, vence na data da devolução e leva o número do cheque como documento. O cheque fica Substituído.",
            campoBusca("ac_rec_cliente", "Cliente", { tipo: "cliente", obrigatorio: true, fixo: clienteFixo, valor: clienteFixo ? c.cliente : "", texto: clienteFixo ? `${c.cliente} - ${c.cliente_nome}` : "" }))}
        ${op.pagamento ? `
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="ac_tem_pag"><label class="custom-control-label" for="ac_tem_pag">Gerar pagamento substituto ao fornecedor que recebeu o cheque (conta a pagar em aberto)</label>
            </div>
            ${blocoTitulo("pag", "O pagamento tem o valor do cheque, vence na data da devolução e leva o número do cheque como documento.",
                campoBusca("ac_pag_fornecedor", "Fornecedor", { tipo: "fornecedor", obrigatorio: true, fixo: fornecedorFixo, valor: fornecedorFixo ? c.fornecedor : "", texto: fornecedorFixo ? `${c.fornecedor} - ${c.fornecedor_nome}` : "" }))}` : ""}
        <div class="alert alert-warning py-1 px-2 small d-none" id="ac_aviso_alinea"></div>
        <p class="ajuda mb-0" id="ac_sem_substituto">Sem recebimento substituto, o cheque volta para a carteira marcado como devolvido (com a alínea) e pode ser depositado de novo.</p>`,
    '<i class="fas fa-undo-alt mr-1"></i> Registrar devolução', "btn-danger");

    const alternar = (k) => $m.find(`#ac_bloco_${k}`).toggleClass("d-none", !$m.find(`#ac_tem_${k}`).is(":checked"));
    $m.on("change", "#ac_tem_rec, #ac_tem_pag", function () { alternar(this.id.replace("ac_tem_", "")); });
    $m.on("change", "input[name=ac_estorno]", () => $m.find("#ac_bloco_estorno").toggleClass("d-none", $m.find("#ac_estorno_excluir").is(":checked")));
    const aplicarAlinea = () => {
        const alinea = Number($m.find("#ac_alinea").val());
        const obrigatorio = op.alinea_troca || catalogo.alineas_substituto_obrigatorio.includes(alinea);
        $m.find("#ac_tem_rec").prop("checked", obrigatorio || $m.find("#ac_tem_rec").is(":checked")).prop("disabled", obrigatorio);
        alternar("rec");
        $m.find("#ac_sem_substituto").toggleClass("d-none", obrigatorio);
        $m.find("#ac_aviso_alinea").toggleClass("d-none", !obrigatorio).text(!obrigatorio ? ""
            : op.alinea_troca ? "Para trocar um cheque em carteira, o recebimento substituto é obrigatório."
                : `Com a alínea ${String(alinea).padStart(2, "0")} o cheque não pode ser reapresentado: o recebimento substituto é obrigatório.`);
    };
    $m.on("change", "#ac_alinea", aplicarAlinea);
    aplicarAlinea();

    $m.on("click", "#ac_confirmar", async () => {
        if (pendentes($m, [["ac_plano_estorno", "Plano do estorno"], ["ac_rec_cliente", "Cliente"], ["ac_rec_empresa", "Empresa do recebimento"],
            ["ac_rec_tipo", "Tipo de recebimento"], ["ac_rec_plano", "Plano do recebimento"], ["ac_pag_fornecedor", "Fornecedor"],
            ["ac_pag_empresa", "Empresa do pagamento"], ["ac_pag_tipo", "Tipo de pagamento"], ["ac_pag_plano", "Plano do pagamento"]])) return;
        const marcado = (k) => $m.find(`#ac_tem_${k}`).is(":checked");
        const titulo = (k) => ({ filial: valorCampo($m, `ac_${k}_empresa`), tipo: valorCampo($m, `ac_${k}_tipo`), plano: valorCampo($m, `ac_${k}_plano`), centro: valorCampo($m, `ac_${k}_centro`) });
        const ok = await Swal.fire({
            icon: "warning", title: "Registrar a devolução?",
            text: `O cheque nº ${c.numero} de ${moeda(c.valor)} fica ${marcado("rec") ? "substituído pelo recebimento" : "em carteira, como devolvido"}.`,
            showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const feito = await enviar($m, "POST", `/cheque_recebido/${c.codigo}/devolver`, {
            data: $m.find("#ac_data").val(), alinea: Number($m.find("#ac_alinea").val()),
            estorno: $m.find("#ac_estorno_excluir").is(":checked") ? "excluir" : "debitar", plano_estorno: valorCampo($m, "ac_plano_estorno"),
            recebimento: marcado("rec") ? { ...titulo("rec"), cliente: valorCampo($m, "ac_rec_cliente") } : null,
            pagamento: marcado("pag") ? { ...titulo("pag"), fornecedor: valorCampo($m, "ac_pag_fornecedor") } : null,
        }, "registrar a devolução");
        if (feito) aoConcluir(feito);
    });
}

// ---------------------------------------------------------------- desfazer, trocar, origem/destino, excluir

const textoTitulo = (t, tipo) => (t ? `${tipo} ${t.codigo}${t.excluido ? " (já excluído)" : ` de ${moeda(t.valor)} para ${t.pessoa || ""}${t.baixado ? " — já baixado" : ""}`}` : "");

async function desfazer(codigo, aoConcluir) {
    const c = await chequePara(codigo, "desfazer", "Desfazer substituição");
    if (!c) return;
    const titulos = [textoTitulo(c.recebimento_substituto, "Recebimento"), textoTitulo(c.pagamento_substituto, "Pagamento")].filter(Boolean);
    const ok = await Swal.fire({
        icon: "warning", title: "Desfazer a substituição?",
        html: `Os títulos gerados na devolução do cheque nº ${escapar(c.numero)} são excluídos e o cheque volta para a carteira:<ul class="text-left small mt-2">${titulos.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`
            + '<div class="small text-muted">Título já baixado impede desfazer: estorne a baixa antes. O estorno do depósito, se houve, não é desfeito.</div>',
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const feito = await enviar(null, "POST", `/cheque_recebido/${c.codigo}/desfazer`, {}, "desfazer a substituição");
    if (feito) aoConcluir(feito);
}

async function trocar(codigo, aoConcluir) {
    const c = await chequePara(codigo, "trocar", "Trocar cheque");
    if (!c) return;
    const ok = await Swal.fire({
        icon: "question", title: "Trocar o cheque por dinheiro?",
        html: `Saem <b>${moeda(c.valor)}</b> em dinheiro do seu caixa (${escapar(c.caixa ? c.caixa.caixa_nome || c.caixa.caixa : "")}) para trocar o cheque nº ${escapar(c.numero)}. O cheque continua no caixa.`,
        showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) return;
    const feito = await enviar(null, "POST", `/cheque_recebido/${c.codigo}/trocar`, {}, "trocar o cheque");
    if (feito) aoConcluir(feito);
}

async function origemDestino(codigo) {
    const $m = janela("Origem / destino do cheque", `Cheque ${escapar(codigo)}`, "modal-xl");
    const r = await api_requisicao("GET", `/cheque_recebido/${codigo}/origem_destino`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a origem e o destino.")}</div>`);
        return;
    }
    const d = r.dados;
    const c = d.cheque;
    $m.find("#titulo_acao_registro").next().text(`Cheque nº ${c.numero} · ${moeda(c.valor)}${c.cliente_nome ? ` · ${c.cliente_nome}` : ""} · ${c.situacao_texto}`);
    const linhasTitulos = (lista, tipo) => lista.map((t) => `<tr><td>${escapar(t.documento || t.titulo)}</td><td>${escapar(t.pessoa)}</td><td>${dataBr(t.vencimento)}</td>`
        + `<td>${dataBr(t.data_pgto)}</td><td class="text-right">${moeda(t.valor_pago || t.valor)}</td>`
        + `<td class="text-right"><a class="btn btn-sm btn-light border" href="${base()}/financial/${tipo === "P" ? "payments" : "receipts"}/view/${escapar(t.titulo)}">Abrir</a></td></tr>`);
    const cab = [["Documento"], ["Cliente / fornecedor"], ["Vencimento"], ["Pago em"], ["Valor", true], [""]];
    const destino = [];
    if (d.conta) destino.push(`<div class="pd-linha"><span>${d.conta.tipo === "desconto" ? "Desconto" : "Depósito"} na conta</span><span>${escapar(d.conta.nome || "")} · lançamento ${escapar(d.conta.lancamento)} em ${dataBr(d.conta.data)}${d.conta.conciliado ? " · conciliado" : ""}</span></div>`);
    if (d.deposito) destino.push(`<div class="pd-linha"><span>Depósito</span><span>nº ${escapar(d.deposito.codigo)}${d.deposito.data ? ` de ${dataBr(d.deposito.data)}` : ""}${d.deposito.situacao === "A" ? " (ainda não efetuado)" : ""}</span></div>`);
    if (d.desconto) destino.push(`<div class="pd-linha"><span>Desconto de cheques</span><span>nº ${escapar(d.desconto.codigo)}${d.desconto.data ? ` de ${dataBr(d.desconto.data)}` : ""}${d.desconto.juros ? ` · juros ${moeda(d.desconto.juros)}` : ""}</span></div>`);
    if (d.recebimento_substituto) destino.push(`<div class="pd-linha"><span>Recebimento substituto</span><span>${escapar(textoTitulo(d.recebimento_substituto, "Recebimento"))}</span></div>`);
    if (d.pagamento_substituto) destino.push(`<div class="pd-linha"><span>Pagamento substituto</span><span>${escapar(textoTitulo(d.pagamento_substituto, "Pagamento"))}</span></div>`);
    $m.find(".modal-body").html(`
        <h3 class="h6 font-weight-bold">Origem: títulos recebidos com o cheque</h3>
        ${tabelaHtml(cab, linhasTitulos(d.origem, "R"), "O cheque não veio da baixa de um recebimento (cadastrado pelo Novo ou recebido num desconto de cheques).")}
        <h3 class="h6 font-weight-bold mt-3">Destino: títulos pagos com o cheque</h3>
        ${tabelaHtml(cab, linhasTitulos(d.pagamentos, "P"), "O cheque não foi usado para pagar títulos.")}
        ${destino.length ? `<h3 class="h6 font-weight-bold mt-3">Depósito, desconto e substitutos</h3><div class="painel-detalhe-lista">${destino.join("")}</div>` : ""}`);
}

// ---------------------------------------------------------------- desconto de cheques: cancelar e estornar o cancelamento

/**
 * "Cancelar desconto / efetuar devolução" do desktop (cheque descontado e devolvido pelo banco ou pela factoring): o
 * valor sai da conta (débito), os juros cobrados viram um pagamento já pago, o cheque volta para a carteira com a
 * alínea e, quando pedido (obrigatório nas alíneas que não deixam reapresentar), gera o recebimento e/ou o pagamento
 * substituto. Tudo numa gravação só.
 */
async function cancelarDesconto(codigo, aoConcluir) {
    const c = await chequePara(codigo, "cancelar_desconto", "Cancelar desconto");
    if (!c) return;
    const p = await api_requisicao("GET", `/cheque_recebido/${codigo}/cancelar_desconto`);
    if (!p.ok) { avisarErroApi(p, "Não foi possível abrir o cancelamento do desconto"); return; }
    const { desconto: d, padrao, textos = {}, alineas, alineas_substituto_obrigatorio: obrigatorias } = p.dados;
    const op = c.opcoes_devolucao || {};
    const clienteFixo = c.cliente > 0;
    const fornecedorFixo = c.fornecedor > 0;
    const textoPlano = (codigo, texto) => (codigo ? texto || String(codigo) : "");
    const $m = janelaAcao("Cancelar desconto / efetuar devolução", c, `
        <div class="alert alert-light border py-2 small">Desconto nº <b>${escapar(d.codigo)}</b> de ${dataBr(d.data_desconto)} na conta <b>${escapar(d.conta_texto)}</b>${d.fornecedor_nome ? ` · ${escapar(d.fornecedor_nome)}` : ""}${d.linha && d.linha.juros ? ` · juros do desconto ${moeda(d.linha.juros)}` : ""}</div>
        <div class="form-row">
            <div class="form-group col-sm-4"><label class="obrigatorio" for="ac_data">Data do cancelamento</label><input type="date" id="ac_data" class="form-control" value="${escapar(padrao.data)}" max="${escapar(p.dados.hoje)}" data-obrigatorio="Data do cancelamento"></div>
            <div class="form-group col-sm-8"><label class="obrigatorio" for="ac_alinea">Alínea da devolução</label><select id="ac_alinea" class="form-control">${alineas.map((a) => `<option value="${a.codigo}"${a.codigo === 11 ? " selected" : ""}>${String(a.codigo).padStart(2, "0")} - ${escapar(a.descricao)}</option>`).join("")}</select></div>
        </div>
        <div class="form-row">
            <div class="col-sm-6">${campoBusca("ac_conta", "Conta do débito", { tipo: "conta", obrigatorio: true, fixo: true, valor: d.conta, texto: d.conta_texto, ajuda: `O valor do cheque (${moeda(c.valor)}) sai da conta do desconto. Ela não pode ser trocada: se o cancelamento for estornado, o crédito volta para esta mesma conta.` })}</div>
            <div class="col-sm-6">${campoBusca("ac_plano", "Plano financeiro do cheque", { tipo: "plano", obrigatorio: true, valor: padrao.plano || "", texto: textoPlano(padrao.plano, textos.plano) })}</div>
            <div class="form-group col-sm-3"><label for="ac_juros">Juros cobrados</label><input type="text" id="ac_juros" class="form-control text-right" inputmode="decimal" placeholder="0,00"><div class="ajuda">Viram um pagamento já pago ao fornecedor do desconto.</div></div>
            <div class="col-sm-5" id="ac_bloco_plano_juros">${campoBusca("ac_plano_juros", "Plano financeiro dos juros", { tipo: "plano", obrigatorio: true, valor: padrao.plano_juros || "", texto: textoPlano(padrao.plano_juros, textos.plano_juros) })}</div>
            <div class="col-sm-4">${campoBusca("ac_centro", "Centro de custo", { tipo: "centro", valor: padrao.centro || "", texto: padrao.centro ? textos.centro || String(padrao.centro) : "" })}</div>
            ${d.fornecedor ? "" : `<div class="col-sm-6" id="ac_bloco_forn_juros">${campoBusca("ac_fornecedor", "Fornecedor dos juros", { tipo: "fornecedor", obrigatorio: true, ajuda: "O desconto está sem fornecedor: informe a quem os juros foram pagos." })}</div>`}
        </div>
        <div class="form-group"><label class="obrigatorio" for="ac_historico">Histórico</label><input type="text" id="ac_historico" class="form-control" maxlength="200" value="${escapar(padrao.historico)}" data-obrigatorio="Histórico"></div>
        <hr class="my-2">
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="ac_tem_rec"><label class="custom-control-label" for="ac_tem_rec">Gerar recebimento substituto ao cliente (conta a receber em aberto)</label>
        </div>
        ${blocoTitulo("rec", "O recebimento tem o valor do cheque, vence na data do cancelamento e leva o número do cheque como documento. O cheque fica Substituído.",
            campoBusca("ac_rec_cliente", "Cliente", { tipo: "cliente", obrigatorio: true, fixo: clienteFixo, valor: clienteFixo ? c.cliente : "", texto: clienteFixo ? `${c.cliente} - ${c.cliente_nome}` : "" }))}
        ${op.pagamento ? `
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="ac_tem_pag"><label class="custom-control-label" for="ac_tem_pag">Gerar pagamento substituto ao fornecedor que recebeu o cheque (conta a pagar em aberto)</label>
            </div>
            ${blocoTitulo("pag", "O pagamento tem o valor do cheque, vence na data do cancelamento e leva o número do cheque como documento.",
                campoBusca("ac_pag_fornecedor", "Fornecedor", { tipo: "fornecedor", obrigatorio: true, fixo: fornecedorFixo, valor: fornecedorFixo ? c.fornecedor : "", texto: fornecedorFixo ? `${c.fornecedor} - ${c.fornecedor_nome}` : "" }))}` : ""}
        <div class="alert alert-warning py-1 px-2 small d-none" id="ac_aviso_alinea"></div>
        <p class="ajuda mb-0" id="ac_sem_substituto">Sem recebimento substituto, o cheque volta para a carteira marcado como devolvido (com a alínea) e pode ser depositado ou descontado de novo.</p>`,
    '<i class="fas fa-ban mr-1"></i> Cancelar desconto', "btn-danger");

    const numero = (s) => { const l = String(s ?? "").trim(); if (!l) return 0; return parseFloat(l.includes(",") ? l.replace(/\./g, "").replace(",", ".") : l) || 0; };
    const juros = () => Math.round(numero($m.find("#ac_juros").val()) * 100) / 100;
    const aplicarJuros = () => $m.find("#ac_bloco_plano_juros, #ac_bloco_forn_juros").toggleClass("d-none", !(juros() > 0));
    $m.on("input change", "#ac_juros", aplicarJuros);
    $m.on("change", "#ac_juros", function () { $(this).val(juros() ? juros().toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : ""); });
    aplicarJuros();
    const alternar = (k) => $m.find(`#ac_bloco_${k}`).toggleClass("d-none", !$m.find(`#ac_tem_${k}`).is(":checked"));
    $m.on("change", "#ac_tem_rec, #ac_tem_pag", function () { alternar(this.id.replace("ac_tem_", "")); });
    const aplicarAlinea = () => {
        const alinea = Number($m.find("#ac_alinea").val());
        const obrigatorio = obrigatorias.includes(alinea);
        $m.find("#ac_tem_rec").prop("checked", obrigatorio || $m.find("#ac_tem_rec").is(":checked")).prop("disabled", obrigatorio);
        alternar("rec");
        $m.find("#ac_sem_substituto").toggleClass("d-none", obrigatorio);
        $m.find("#ac_aviso_alinea").toggleClass("d-none", !obrigatorio)
            .text(obrigatorio ? `Com a alínea ${String(alinea).padStart(2, "0")} o cheque não pode ser reapresentado: o recebimento substituto é obrigatório.` : "");
    };
    $m.on("change", "#ac_alinea", aplicarAlinea);
    aplicarAlinea();

    $m.on("click", "#ac_confirmar", async () => {
        if (pendentes($m, [["ac_conta", "Conta do débito"], ["ac_plano", "Plano do cheque"], ["ac_plano_juros", "Plano dos juros"], ["ac_fornecedor", "Fornecedor dos juros"],
            ["ac_rec_cliente", "Cliente"], ["ac_rec_empresa", "Empresa do recebimento"], ["ac_rec_tipo", "Tipo de recebimento"], ["ac_rec_plano", "Plano do recebimento"],
            ["ac_pag_fornecedor", "Fornecedor"], ["ac_pag_empresa", "Empresa do pagamento"], ["ac_pag_tipo", "Tipo de pagamento"], ["ac_pag_plano", "Plano do pagamento"]])) return;
        const marcado = (k) => $m.find(`#ac_tem_${k}`).is(":checked");
        const titulo = (k) => ({ filial: valorCampo($m, `ac_${k}_empresa`), tipo: valorCampo($m, `ac_${k}_tipo`), plano: valorCampo($m, `ac_${k}_plano`), centro: valorCampo($m, `ac_${k}_centro`) });
        const ok = await Swal.fire({
            icon: "warning", title: "Cancelar o desconto do cheque?",
            html: `Sai <b>${moeda(c.valor)}</b> da conta <b>${escapar($m.find("#ac_conta_texto").val())}</b>${juros() > 0 ? `, mais <b>${moeda(juros())}</b> de juros (pagamento já pago)` : ""}. `
                + `O cheque nº ${escapar(c.numero)} fica ${marcado("rec") ? "substituído pelo recebimento" : "em carteira, como devolvido"}.`,
            showCancelButton: true, confirmButtonText: "Cancelar desconto", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
        });
        if (!ok.isConfirmed) return;
        const feito = await enviar($m, "POST", `/cheque_recebido/${c.codigo}/cancelar_desconto`, {
            data: $m.find("#ac_data").val(), alinea: Number($m.find("#ac_alinea").val()),
            conta: valorCampo($m, "ac_conta"), plano: valorCampo($m, "ac_plano"), juros: juros(),
            plano_juros: juros() > 0 ? valorCampo($m, "ac_plano_juros") : 0, fornecedor: juros() > 0 ? valorCampo($m, "ac_fornecedor") : 0,
            centro: valorCampo($m, "ac_centro"), historico: String($m.find("#ac_historico").val() || "").trim(),
            recebimento: marcado("rec") ? { ...titulo("rec"), cliente: valorCampo($m, "ac_rec_cliente") } : null,
            pagamento: marcado("pag") ? { ...titulo("pag"), fornecedor: valorCampo($m, "ac_pag_fornecedor") } : null,
        }, "cancelar o desconto");
        if (feito) aoConcluir(feito);
    });
}

/** "Estornar cancelamento de desconto": o cheque volta a ficar descontado, com um crédito novo na conta do desconto. */
async function estornarCancelamento(codigo, aoConcluir) {
    const c = await chequePara(codigo, "estornar_cancelamento", "Estornar cancelamento de desconto");
    if (!c) return;
    const dc = c.desconto_cancelado || {};
    const ok = await Swal.fire({
        icon: "warning", title: "Estornar o cancelamento do desconto?",
        html: `O cheque nº <b>${escapar(c.numero)}</b> volta a ficar descontado${dc.codigo ? ` no desconto nº <b>${escapar(dc.codigo)}</b>` : ""}: entra um crédito de <b>${moeda(c.valor)}</b> na conta do desconto, `
            + "o pagamento dos juros do cancelamento (se houve) é excluído e a alínea da devolução é apagada."
            + '<div class="small text-muted mt-2">O débito do cancelamento continua na conta (o estorno é um lançamento novo).</div>',
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return;
    const feito = await enviar(null, "POST", `/cheque_recebido/${c.codigo}/estornar_cancelamento`, {}, "estornar o cancelamento do desconto");
    if (feito) aoConcluir(feito);
}

/** Exclui os cheques (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir cheque(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? Cheque que está no caixa sai do saldo de cheques do caixa (e a troca por dinheiro, se houve, é desfeita). Se algum não puder ser excluído, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/cheque_recebido/${codigos.join(",")}`);
    if (!r.ok) { avisarBloqueados(r, "Nenhum cheque foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

function avisarBloqueados(r, titulo) {
    if (r.status !== 409) return avisarErroApi(r, titulo);
    const itens = (r.dados && r.dados.erros) || [];
    return Swal.fire({
        icon: "warning", title: itens.length > 1 ? titulo : "Não foi possível",
        html: itens.length > 1 ? `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : escapar(r.mensagem),
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

const dataHoraBr = (t) => {
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/.exec(String(t || ""));
    return m ? `${m[3]}/${m[2]}/${m[1]} às ${m[4]}:${m[5]}` : "";
};
const listaHtml = (itens) => `<ul class="text-left small mb-0">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`;

/** Aviso de erro da API com a lista (422 situações, 404 fora das empresas liberadas); os demais pelo padrão. */
function avisarLista(r, titulo) {
    const itens = (r.dados && r.dados.erros) || [];
    if (![404, 409, 422].includes(r.status) || !itens.length || (itens.length === 1 && itens[0] === r.mensagem)) return avisarErroApi(r, titulo);
    return Swal.fire({ icon: "warning", title: titulo, html: `<p>${escapar(r.mensagem)}</p>${listaHtml(itens)}`, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
}

/** Baixa o arquivo pelo front (o controller repassa o que a API montou). Erro em texto: mensagem + lista. */
async function baixarRgbsys(corpo) {
    showSpinner();
    try {
        const resposta = await fetch(`${base()}/financial/received_checks/exportar_rgbsys`, {
            method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" }, body: JSON.stringify(corpo),
        });
        const tipo = resposta.headers.get("Content-Type") || "";
        if (resposta.ok && tipo.includes("text/plain") && /attachment/.test(resposta.headers.get("Content-Disposition") || "")) {
            const nome = (/filename="([^"]+)"/.exec(resposta.headers.get("Content-Disposition")) || [])[1] || "CHEQUES.txt";
            const url = URL.createObjectURL(await resposta.blob());
            const a = Object.assign(document.createElement("a"), { href: url, download: nome });
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
            return { nome, quantidade: Number(resposta.headers.get("X-Quantidade-Cheques")) || 0 };
        }
        const [mensagem, ...detalhes] = (await resposta.text()).split("\n\n- ");
        Swal.fire({ icon: "warning", title: "Arquivo não gerado", html: `<p>${escapar(mensagem)}</p>${detalhes.length ? listaHtml(detalhes.join("\n- ").split("\n- ")) : ""}`, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    } catch (erro) {
        Swal.fire({ icon: "error", title: "Arquivo não gerado", text: "Não foi possível falar com o servidor. Tente novamente.", confirmButtonColor: "#06afa8" });
    } finally {
        hideSpinner();
    }
    return null;
}

/**
 * Exportação - Layout RGBsys (103.09): os cheques escolhidos (`codigos`, até 500) ou, sem eles, os filtrados (`filtros`,
 * os parâmetros da grid). A API confere antes (limite, situações em carteira/em caixa/descontado, empresas liberadas) e
 * informa os que já foram exportados pelo Maestria ERP: nesse caso a tela pede confirmação para exportar de novo.
 */
export async function exportarRgbsys({ codigos = [], filtros = null, descricao = "" }) {
    const pedido = codigos.length ? { codigos } : { filtros: filtros || {} };
    const conferido = await api_requisicao("POST", "/cheque_recebido/exportar_rgbsys", { ...pedido, conferir: 1 });
    if (!conferido.ok) { avisarLista(conferido, "Não foi possível exportar para o RGBsys"); return false; }
    const { quantidade, valor, ja_exportados: antes = [], nome } = conferido.dados;
    const qtd = `${quantidade} cheque${quantidade === 1 ? "" : "s"} (${moeda(valor)})`;
    if (antes.length) {
        const itens = antes.slice(0, 10).map((c) => `Cheque nº ${c.numero}: ${dataHoraBr(c.data_hora)}${c.usuario ? ` por ${c.usuario}` : ""}${c.arquivo ? ` (${c.arquivo})` : ""}`);
        if (antes.length > 10) itens.push(`e mais ${antes.length - 10} cheque(s)`);
        const ok = await Swal.fire({
            icon: "warning", title: "Cheques já exportados",
            html: `<p>${antes.length === quantidade && quantidade === 1 ? "Este cheque já foi exportado" : `${antes.length} de ${qtd} já foram exportados`} para o RGBsys pelo Maestria ERP:</p>${listaHtml(itens)}
                <p class="mt-3 mb-0">Exportar de novo pode duplicar os cheques no RGBsys. Deseja gerar o arquivo ${escapar(nome)} mesmo assim?</p>`,
            showCancelButton: true, confirmButtonText: "Exportar de novo", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return false;
    } else if (!codigos.length) {
        const ok = await Swal.fire({
            icon: "question", title: "Exportar para o RGBsys",
            html: `Nenhum cheque selecionado: exportar os ${escapar(qtd)} filtrados no arquivo ${escapar(nome)}?`,
            showCancelButton: true, confirmButtonText: "Exportar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return false;
    }
    const feito = await baixarRgbsys(pedido);
    if (!feito) return false;
    toastr["success"](`Arquivo ${escapar(feito.nome)} gerado com ${escapar(descricao || qtd)}.`, "RGBsys");
    return true;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a linha da API (ou undefined fora da página); aoConcluir()
 * roda depois de gravar (recarregar a grid ou a tela).
 */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-cheque]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cheque");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        switch (acao) {
            case "ver": return url(`financial/received_checks/view/${codigo}`);
            case "alterar": {
                const c = await chequePara(codigo, "alterar", "Alterar cheque");
                return c && url(`financial/received_checks/edit/${codigo}`);
            }
            case "cliente": return url(`general/clients/view/${r.cliente}`);
            case "origem_destino": return origemDestino(codigo);
            case "devolver": return devolver(codigo, aoConcluir);
            case "desfazer": return desfazer(codigo, aoConcluir);
            case "trocar": return trocar(codigo, aoConcluir);
            case "cancelar_desconto": return cancelarDesconto(codigo, aoConcluir);
            case "estornar_cancelamento": return estornarCancelamento(codigo, aoConcluir);
            case "exportar_rgbsys": return exportarRgbsys({ codigos: [codigo], descricao: `o cheque nº ${r.numero || codigo}` });
            case "excluir": {
                const c = await chequePara(codigo, "excluir", "Excluir cheque");
                if (c && (await excluir([codigo], `o cheque nº ${c.numero}`))) aoConcluir({ excluido: true });
                return;
            }
            default:
        }
    });
}
