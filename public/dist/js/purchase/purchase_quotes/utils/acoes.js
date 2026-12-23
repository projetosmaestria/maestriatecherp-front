import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela, cartao } from "../../../helpers/acoes_registro.js";
import { imprimirOrcamentos } from "./impressao.js";
import { abrirAnexosRegistro } from "../../../helpers/anexos_registro.js";
import { enviarPorEmail } from "./email.js";
import { pedirNota, avaliarPedido } from "../../../helpers/nota_fornecedor.js";
import { abrirRateioCompra } from "./rateio.js";

/*
 * Menu "Mais ações" do orçamento/pedido de compra (linha da listagem, prévia e tela do registro), com as ações do menu de contexto da
 * consulta de orçamentos e pedidos de compra do SAX desktop (ORCA_PED_COMPRA). O menu muda conforme o registro:
 * orçamento (em aberto ou reprovado) ou pedido (aprovado, faturado, finalizado, baixado). Sem a permissão o item
 * aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo e aplica as regras.
 */

const URL = (codigo, resto = "") => `/orcamentos_compra/${encodeURIComponent(codigo)}${resto}`;
const registros = new Map();
let aoAlterar = () => {};

export function lembrar(o) {
    if (!o || o.codigo === undefined) return;
    registros.set(String(o.codigo), { ...(registros.get(String(o.codigo)) || {}), ...o });
}

/** Pedido = qualquer situação além de em aberto e reprovado (cancelado só se já tinha data do pedido). */
export function ehPedido(o) {
    if (o.tipo) return o.tipo === "pedido";
    if (["EA", "RE"].includes(o.situacao)) return false;
    if (o.situacao === "CA") return !!(o.data_pedido && String(o.data_pedido) > "1900");
    return true;
}

/**
 * Endereço do registro na tela do tipo dele: orçamento em Compras > Orçamentos de compra (purchase_quotes) e pedido em
 * Compras > Pedidos de compra (purchase_orders). modo: "view" ou "edit" (edição só existe para orçamento).
 */
export function urlRegistro(o, modo = "view") {
    const rota = ehPedido(o) ? "purchase/purchase_orders" : "purchase/purchase_quotes";
    return `${base()}/${rota}/${modo}/${encodeURIComponent(o.codigo)}`;
}

/** Depois de aprovar ou finalizar: o orçamento virou pedido e passa para a tela Pedidos de compra. */
export async function avisarQueVirouPedido(o, mensagem) {
    const r = await Swal.fire({
        icon: "success",
        title: "Agora é um pedido de compra",
        html: `${escapar(mensagem || "")}<br><br>O nº ${escapar(o.codigo)} sai de <b>Orçamentos de compra</b> e passa a aparecer em <b>Compras &gt; Pedidos de compra</b>.`,
        showCancelButton: true,
        confirmButtonText: "Abrir o pedido",
        cancelButtonText: "Continuar aqui",
        confirmButtonColor: "#1e1d3f",
    });
    if (r.isConfirmed) {
        location.href = urlRegistro({ codigo: o.codigo, tipo: "pedido" });
        return true;
    }
    return false;
}

/** Pedido que pode ter o recebimento conferido (Compras > Pedidos > Conferência do recebimento). */
export const conferivel = (o) => ["AI", "AP", "FP"].includes(o && o.situacao);

/** Endereço da tela de conferência do recebimento do pedido. */
export const urlConferencia = (o) => `${base()}/purchase/receiving_check/${encodeURIComponent(o.codigo)}`;

function grupos(o) {
    const destacado = o.destacar === true || o.destacar === "S";
    if (ehPedido(o)) {
        return [
            ["Consultar", [
                ["imprimir-pedido", "fa-print", "Imprimir pedido (PDF)"],
                ["email-pedido", "fa-envelope", "Enviar por e-mail"],
                ["anexos", "fa-paperclip", "Anexos"],
                ["observacoes-pedido", "fa-comments", "Observações"],
                ["dados-pedido", "fa-truck", "Dados do pedido"],
                ["custos", "fa-coins", "Custos do pedido"],
                // Avaliação de fornecedores: notas de 1 a 5 de atendimento e da entrega (a API diz se está ligada)
                ["avaliar-fornecedor", "fa-star-half-alt", "Avaliar o fornecedor (notas)"],
            ]],
            ["Andamento", [
                // Conferência do recebimento (028.09): só pedido aprovado, aprovado em parte ou faturado em parte
                ...(conferivel(o) ? [["conferir", "fa-barcode", "Conferir recebimento"]] : []),
                ["baixar", "fa-check-double", "Baixar pedido"],
                ["reabrir", "fa-undo", "Reabrir pedido"],
                ["cancelar", "fa-ban", "Cancelar"],
            ]],
            ["Outras", [
                ["duplicar", "fa-copy", "Duplicar"],
                ["ratear", "fa-percentage", "Ratear"],
                ["status-pedido", "fa-tag", "Alterar status"],
                ["destacar-pedido", "fa-star", destacado ? "Tirar o destaque" : "Destacar"],
            ]],
        ];
    }
    return [
        ["Consultar", [
            ["imprimir", "fa-print", "Imprimir orçamento (PDF)"],
            ["email", "fa-envelope", "Enviar por e-mail"],
            ["anexos", "fa-paperclip", "Anexos"],
            ["observacoes", "fa-comments", "Observações"],
            ["dados", "fa-truck", "Dados do orçamento"],
        ]],
        ["Andamento", [
            ["aprovar", "fa-check", "Aprovar"],
            ["reprovar", "fa-times", "Reprovar"],
            ["finalizar", "fa-flag-checkered", "Finalizar (virar pedido)"],
            ["cancelar", "fa-ban", "Cancelar"],
        ]],
        ["Outras", [
            ["duplicar", "fa-copy", "Duplicar"],
            ["ratear", "fa-percentage", "Ratear"],
            ["status", "fa-tag", "Alterar status"],
            ["destacar", "fa-star", destacado ? "Tirar o destaque" : "Destacar"],
        ]],
    ];
}

export function itensMenu(o) {
    lembrar(o);
    return montarItens(grupos(o), { atributo: "acao-compra", codigo: o.codigo });
}

const nome = (o) => (ehPedido(o) ? "pedido" : "orçamento");
const titulo = (o) => `${nome(o) === "pedido" ? "Pedido" : "Orçamento"} ${escapar(o.codigo)}${o.fornecedor_nome ? ` · ${escapar(o.fornecedor_nome)}` : ""}`;
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Sem a permissão (data-aviso-<chave> da .tela): mostra o aviso e devolve true. */
function negado(chave) {
    const aviso = avisoPermissao(chave);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
}

async function resumo(o) {
    const r = await api_requisicao("GET", URL(o.codigo, "/resumo"));
    if (!r.ok) { await avisarErroApi(r, "Não foi possível consultar o registro"); return null; }
    lembrar({ ...r.dados, fornecedor_nome: r.dados.fornecedor && r.dados.fornecedor.nome });
    return r.dados;
}

async function confirmar({ titulo: t, texto, html, botao, cor = "#06afa8", icone = "question" }) {
    const r = await Swal.fire({ icon: icone, title: t, text: texto, html, showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: cor });
    return r.isConfirmed;
}

async function pedirTexto({ titulo: t, rotulo, botao, cor, obrigatorio }) {
    const r = await Swal.fire({
        icon: "warning", title: t, input: "textarea", inputLabel: rotulo,
        inputAttributes: { maxlength: 500, "aria-label": rotulo },
        showCancelButton: true, confirmButtonText: botao, cancelButtonText: "Voltar", confirmButtonColor: cor,
        inputValidator: (v) => (!String(v || "").trim() ? obrigatorio : undefined),
    });
    return r.isConfirmed ? String(r.value || "").trim() : null;
}

/** Grava e avisa: 403 com o caminho da permissão, 409 com a regra, 422 com os campos. */
async function gravar(metodo, url, corpo, falha, o) {
    const r = await api_requisicao(metodo, url, corpo);
    if (!r.ok) {
        await avisarErroApi(r, falha);
        if (r.status === 409) aoAlterar(o.codigo);
        return null;
    }
    toastr["success"](r.mensagem || "Pronto.", "Sucesso");
    aoAlterar(o.codigo);
    return r.dados || {};
}

/** Aprovar e finalizar: o registro vira pedido; avisa e oferece abrir o pedido antes de recarregar a tela. */
async function gravarVirandoPedido(url, corpo, falha, o, tratarErro = null) {
    const r = await api_requisicao("POST", url, corpo);
    if (!r.ok) {
        // tratarErro(r) devolve true quando completou o corpo e a gravação deve ser tentada de novo
        if (tratarErro && await tratarErro(r)) return gravarVirandoPedido(url, corpo, falha, o, tratarErro);
        await avisarErroApi(r, falha);
        if (r.status === 409) aoAlterar(o.codigo);
        return null;
    }
    const situacao = (r.dados && r.dados.situacao) || "AI";
    if (["EA", "RE"].includes(situacao)) {
        toastr["success"](r.mensagem || "Pronto.", "Sucesso");
    } else if (await avisarQueVirouPedido(o, r.mensagem)) {
        return r.dados || {};
    }
    aoAlterar(o.codigo);
    return r.dados || {};
}

/* ---------- Andamento ---------- */

async function aprovar(o) {
    const d = await resumo(o);
    if (!d) return;
    if (d.situacao === "EA" && d.aprovacao) {
        return Swal.fire({ icon: "info", title: "Orçamento já aprovado", html: `Este orçamento já foi aprovado em <b>${dataBr(d.aprovacao.data)}</b>${d.aprovacao.usuario ? ` por ${escapar(d.aprovacao.usuario)}` : ""}.<br>Para transformá-lo em pedido, use <b>Finalizar</b>.` });
    }
    // Quem também pode finalizar (027.08) é perguntado logo depois de aprovar se já transforma o orçamento em pedido
    const podeFinalizar = !avisoPermissao("finalizar");
    const texto = podeFinalizar
        ? "Ele fica em aberto, marcado como aprovado. Em seguida você pode finalizá-lo e transformá-lo em pedido."
        : "Ele continua em aberto, marcado como aprovado; use Finalizar para transformá-lo em pedido.";
    if (!(await confirmar({ titulo: `Aprovar o orçamento ${o.codigo}?`, texto, botao: "Aprovar", cor: "#16a34a" }))) return;
    const dados = await gravarVirandoPedido(URL(o.codigo, "/aprovar"), { origem: "web" }, "Não foi possível aprovar", o);
    // Aprovado e ainda em aberto (sem a conversão automática do parâmetro): oferece finalizar agora
    if (!dados || !podeFinalizar || (dados.situacao || "EA") !== "EA") return;
    const r = await Swal.fire({
        icon: "question", title: "Finalizar e converter em pedido?",
        html: `O orçamento <b>${escapar(o.codigo)}</b> foi aprovado.<br>Deseja finalizá-lo agora e transformá-lo em pedido de compra?`,
        showCancelButton: true, confirmButtonText: "Finalizar e converter", cancelButtonText: "Agora não", confirmButtonColor: "#16a34a",
    });
    if (r.isConfirmed) await finalizar(o, { jaConfirmado: true });
}

async function reprovar(o) {
    const motivo = await pedirTexto({ titulo: `Reprovar o orçamento ${o.codigo}?`, rotulo: "Motivo da reprovação", botao: "Reprovar", cor: "#dc2626", obrigatorio: "Informe o motivo da reprovação." });
    if (motivo === null) return;
    await gravar("POST", URL(o.codigo, "/reprovar"), { origem: "web", motivo }, "Não foi possível reprovar", o);
}

async function finalizar(o, { jaConfirmado = false } = {}) {
    const d = await resumo(o);
    if (!d) return;
    if (d.situacao !== "EA" || !d.aprovacao) {
        return Swal.fire({ icon: "info", title: "Finalizar", text: "Não é possível Finalizar um Orçamento Não Aprovado! Aprove o orçamento no SAX desktop (ou deixe o parâmetro de aprovação automática ligado) e finalize depois." });
    }
    if (!jaConfirmado && !(await confirmar({ titulo: "Finalizar o orçamento?", texto: `Tem certeza que deseja finalizar o orçamento ${o.codigo} e transformá-lo em pedido?`, botao: "Finalizar", cor: "#16a34a" }))) return;
    const corpo = { recalcular_vencimentos: false, atualizar_data_pedido: true, atualizar_previsao: false };
    const pergunta = async (t, html) => (await Swal.fire({ icon: "question", title: t, html, showCancelButton: true, confirmButtonText: "Sim", cancelButtonText: "Não", confirmButtonColor: "#06afa8" })).isConfirmed;
    if (d.data_cadastro && d.data_cadastro < hoje() && d.parcelas.length) {
        corpo.recalcular_vencimentos = await pergunta("Recálculo de vencimentos", `A data de cadastro (${dataBr(d.data_cadastro)}) é diferente da data do pedido (hoje).<br>Deseja recalcular os vencimentos das parcelas a partir da data do pedido?`);
    }
    if (d.data_pedido) {
        corpo.atualizar_data_pedido = await pergunta("Data do pedido", `Este orçamento já tem data de pedido (${dataBr(d.data_pedido)}) por ter sido finalizado antes.<br>Deseja atualizar essa data para hoje?`);
    }
    if (d.data_cadastro !== hoje() && d.fornecedor && d.fornecedor.prazo_entrega > 0) {
        corpo.atualizar_previsao = await pergunta("Previsão de entrega", `Deseja atualizar a previsão de entrega do pedido pelo prazo do fornecedor (${d.fornecedor.prazo_entrega} dias a partir de hoje)?`);
    }
    // Nota de atendimento do fornecedor (avaliação de fornecedores ligada; obrigatória pelo parâmetro)
    const n = await api_requisicao("GET", `/avaliacao_fornecedor/pedido/${encodeURIComponent(o.codigo)}/notas`);
    const atendimento = n.ok && n.dados && n.dados.tipos ? n.dados.tipos.A : null;
    if (atendimento && atendimento.ativa) {
        const nota = await pedirNota({ situacao: atendimento, titulo: "Como foi o atendimento do fornecedor?" });
        if (nota === undefined) return;
        if (nota) corpo.nota_atendimento = nota;
    }
    // Fornecedor classe D com o bloqueio ligado: quem tem a permissão 1029.05 compra com justificativa (a API pede com 422)
    const justificarClasseD = async (r) => {
        if (!(r.status === 422 && r.dados && r.dados.campo === "justificativa_classe_d")) return false;
        const texto = await pedirTexto({
            titulo: "Fornecedor classe D", rotulo: "Por que a compra precisa ser feita com este fornecedor? (fica no histórico do pedido)",
            botao: "Finalizar mesmo assim", cor: "#dc2626", obrigatorio: "Conte o motivo (pelo menos 10 caracteres).",
        });
        if (!texto) return false;
        corpo.justificativa_classe_d = texto;
        return true;
    };
    await gravarVirandoPedido(URL(o.codigo, "/finalizar"), corpo, "Não foi possível finalizar", o, justificarClasseD);
}

async function cancelar(o) {
    const motivo = await pedirTexto({ titulo: `Cancelar o ${nome(o)} ${o.codigo}?`, rotulo: "Motivo do cancelamento", botao: "Cancelar o registro", cor: "#dc2626", obrigatorio: "Informe o motivo do cancelamento." });
    if (motivo === null) return;
    await gravar("POST", URL(o.codigo, "/cancelar"), { motivo }, "Não foi possível cancelar", o);
}

async function baixar(o) {
    const d = await resumo(o);
    if (!d) return;
    if (d.sit_separ && d.sit_separ !== "N" && !(await confirmar({
        titulo: "Pedido separado", icone: "warning", botao: "Prosseguir",
        html: "Este pedido possui produtos separados: baixá-lo manualmente causará a perda de todo o processo de separação.<br><br>Deseja prosseguir com a baixa?",
    }))) return;
    if (!(await confirmar({ titulo: `Baixar o pedido ${o.codigo}?`, texto: "O pedido sai da lista de pedidos a receber (situação Baixado).", botao: "Baixar" }))) return;
    await gravar("POST", URL(o.codigo, "/baixar"), {}, "Não foi possível baixar o pedido", o);
}

async function reabrir(o) {
    if (!(await confirmar({
        titulo: `Reabrir o pedido ${o.codigo}?`, icone: "warning", botao: "Reabrir",
        html: "As quantidades recebidas/faturadas dos itens voltam a zero e o vínculo dos itens com as notas de entrada é desfeito, como no SAX desktop. O pedido volta para aprovado.",
    }))) return;
    await gravar("POST", URL(o.codigo, "/reabrir"), {}, "Não foi possível reabrir o pedido", o);
}

async function duplicar(o) {
    if (!(await confirmar({ titulo: `Duplicar o ${nome(o)} ${o.codigo}?`, texto: "Um novo orçamento em aberto é criado com a data de hoje, os mesmos produtos, serviços e parcelas.", botao: "Duplicar" }))) return;
    const r = await api_requisicao("POST", URL(o.codigo, "/duplicar"), {});
    if (!r.ok) return avisarErroApi(r, "Não foi possível duplicar");
    aoAlterar(o.codigo);
    const novo = r.dados && r.dados.codigo;
    const abrir = await Swal.fire({ icon: "success", title: "Orçamento duplicado", text: r.mensagem, showCancelButton: !!novo, confirmButtonText: novo ? "Abrir o novo orçamento" : "OK", cancelButtonText: "Ficar na listagem", confirmButtonColor: "#06afa8" });
    if (abrir.isConfirmed && novo) location.href = urlRegistro({ codigo: novo, tipo: "orcamento" });
}

async function destacar(o) {
    const r = await gravar("POST", URL(o.codigo, "/destacar"), {}, "Não foi possível destacar", o);
    if (r) lembrar({ codigo: o.codigo, destacar: !!r.destacar });
}

/* ---------- Consultas e dados ---------- */

function observacoes(o, pedido) {
    const sufixo = pedido ? "-pedido" : "";
    const $m = janela("Observações", `${titulo(o)} · histórico de observações`, "modal-lg");
    async function carregar() {
        let d;
        try { d = await consultar(URL(o.codigo, "/observacoes")); } catch (r) { return falhou($m, r); }
        const avisoExcluir = avisoPermissao(`obs-excluir${sufixo}`);
        const avisoIncluir = avisoPermissao(`obs-inserir${sufixo}`);
        const lista = d.data.map((x) => cartao(
            `<strong>${escapar(x.usuario || "")}</strong><span class="text-muted small">${dataBr(x.data)} ${escapar(x.hora || "")}
                <a href="#" class="ml-2 text-danger" ${avisoExcluir ? `data-sem-permissao="${escapar(avisoExcluir)}"` : `data-excluir-obs="${x.id}"`} title="Excluir"><i class="fas fa-trash-alt"></i></a></span>`,
            `<div style="white-space:pre-line">${escapar(x.texto)}</div>`,
        )).join("") || '<p class="text-muted">Nenhuma observação.</p>';
        $m.find(".modal-body").html(`
            <div class="form-group">
                <label for="ac_obs_texto">Nova observação</label>
                <textarea id="ac_obs_texto" class="form-control" rows="3" maxlength="600" placeholder="Escreva a observação"></textarea>
                <div class="d-flex justify-content-between align-items-center mt-1">
                    <small class="text-muted">Até 600 caracteres. Fica registrada com o seu usuário, a data e a hora.</small>
                    <button type="button" class="btn btn-primary btn-sm" ${avisoIncluir ? `data-sem-permissao="${escapar(avisoIncluir)}"` : 'id="ac_obs_incluir"'}><i class="fas fa-plus mr-1"></i>Incluir</button>
                </div>
            </div>
            <div class="tela-resumo mb-2">${d.total.toLocaleString("pt-BR")} observaç${d.total === 1 ? "ão" : "ões"}</div>
            ${lista}`);
    }
    $m.on("click", "#ac_obs_incluir", async () => {
        const texto = String($m.find("#ac_obs_texto").val() || "").trim();
        if (!texto) return toastr["warning"]("Escreva a observação.");
        const r = await gravar("POST", URL(o.codigo, "/observacoes"), { texto }, "Não foi possível incluir a observação", o);
        if (r) carregar();
    });
    $m.on("click", "[data-excluir-obs]", async function (e) {
        e.preventDefault();
        const id = $(this).data("excluir-obs");
        if (!(await confirmar({ titulo: "Excluir a observação?", texto: "Tem certeza que deseja excluir o registro selecionado?", botao: "Excluir", cor: "#dc2626", icone: "warning" }))) return;
        const r = await gravar("DELETE", URL(o.codigo, `/observacoes/${id}`), null, "Não foi possível excluir a observação", o);
        if (r) carregar();
    });
    carregar();
}

function dados(o, pedido) {
    const sufixo = pedido ? "-pedido" : "";
    const $m = janela(pedido ? "Dados do pedido" : "Dados do orçamento", `${titulo(o)} · entrega e observações`, "modal-lg");
    let atual = null;
    (async () => {
        try { atual = await consultar(URL(o.codigo, "/dados")); } catch (r) { return falhou($m, r); }
        const aviso = avisoPermissao(`dados-editar${sufixo}`);
        $m.find(".modal-body").html(`
            <div class="row">
                <div class="form-group col-sm-4"><label for="ac_dt_receb">Previsão de entrega</label><input type="date" id="ac_dt_receb" class="form-control" value="${escapar(atual.data_recebimento || "")}"></div>
                <div class="form-group col-sm-3"><label for="ac_hr_receb">Hora</label><input type="time" id="ac_hr_receb" class="form-control" value="${escapar(atual.hora_recebimento || "")}"></div>
                <div class="form-group col-sm-5"><label for="ac_info">Informações da entrega</label><input type="text" id="ac_info" class="form-control" maxlength="40" value="${escapar(atual.info_entrega || "")}"></div>
            </div>
            ${atual.regras && atual.regras.data_parcelas === "DATA_PREVISAO_ENTREGA" ? '<p class="ajuda small mt-n2">Pelo parâmetro do sistema, os vencimentos das parcelas contam da previsão de entrega: ao mudar a data, você poderá ajustá-los.</p>' : ""}
            <div class="form-group"><label for="ac_obs1">Observações</label><textarea id="ac_obs1" class="form-control" rows="5">${escapar(atual.observacoes || "")}</textarea><small class="ajuda">Saem na impressão do ${pedido ? "pedido" : "orçamento"} enviada ao fornecedor.</small></div>
            <div class="form-group"><label for="ac_obs2">Observações internas</label><textarea id="ac_obs2" class="form-control" rows="3">${escapar(atual.observacoes2 || "")}</textarea></div>
            <div class="text-right"><button type="button" class="btn btn-primary" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : 'id="ac_dados_salvar"'}><i class="fas fa-save mr-1"></i>Salvar</button></div>`);
    })();
    $m.on("click", "#ac_dados_salvar", async () => {
        const corpo = {
            data_recebimento: $m.find("#ac_dt_receb").val() || "",
            hora_recebimento: $m.find("#ac_hr_receb").val() || "",
            info_entrega: $m.find("#ac_info").val() || "",
            observacoes: $m.find("#ac_obs1").val() || "",
            observacoes2: $m.find("#ac_obs2").val() || "",
            atualizar_parcelas: false,
        };
        if (atual.regras && atual.regras.data_parcelas === "DATA_PREVISAO_ENTREGA" && atual.data_recebimento && corpo.data_recebimento && corpo.data_recebimento !== atual.data_recebimento) {
            corpo.atualizar_parcelas = (await Swal.fire({ icon: "question", title: "Vencimentos das parcelas", text: "Deseja atualizar o vencimento das parcelas baseado na data de previsão de entrega?", showCancelButton: true, confirmButtonText: "Sim", cancelButtonText: "Não", confirmButtonColor: "#06afa8" })).isConfirmed;
        }
        const r = await gravar("PUT", URL(o.codigo, "/dados"), corpo, "Não foi possível gravar os dados", o);
        if (r) $m.modal("hide");
    });
}

async function status(o) {
    const $m = janela("Alterar status", titulo(o), "modal-md");
    // Como o desktop (_Shared/Status.pas): só os status ativos marcados para orçamentos ou para pedidos
    const pedido = ehPedido(o);
    let lista;
    try { lista = await consultar(`/status/?uso=${pedido ? "exibir_em_pedidos" : "exibir_em_orcamentos"}&limit=-1`); } catch (r) { return falhou($m, r); }
    const atual = registros.get(String(o.codigo)) || o;
    const codigoAtual = String((atual.status && atual.status.codigo) || atual.status_codigo || "");
    const nomeAtual = (atual.status && atual.status.nome) || atual.status_nome || "";
    const opcoes = lista.data || [];
    // O status atual fora da lista (inativo ou desmarcado depois) continua aparecendo para não sumir da tela
    if (codigoAtual && !opcoes.some((s) => String(s.codigo) === codigoAtual)) opcoes.unshift({ codigo: codigoAtual, descricao: `${nomeAtual || `Status ${codigoAtual}`} (atual)` });
    $m.find(".modal-body").html(`
        <div class="form-group"><label for="ac_status">Status</label>
            <select id="ac_status" class="form-control">
                <option value="">Nenhum</option>
                ${opcoes.map((s) => `<option value="${s.codigo}" ${String(s.codigo) === codigoAtual ? "selected" : ""}>${escapar(s.descricao)}</option>`).join("")}
            </select>
            <small class="ajuda">Só aparecem os status ativos marcados para ${pedido ? "pedidos" : "orçamentos"} no cadastro de status. A troca fica no log de status, como no SAX desktop.</small>
        </div>
        <div class="text-right"><button type="button" class="btn btn-primary" id="ac_status_salvar"><i class="fas fa-save mr-1"></i>Salvar</button></div>`);
    $m.on("click", "#ac_status_salvar", async () => {
        const r = await gravar("PUT", URL(o.codigo, "/status"), { status: $m.find("#ac_status").val() || null }, "Não foi possível alterar o status", o);
        if (r) $m.modal("hide");
    });
}

async function custos(o) {
    const $m = janela("Custos do pedido", `${titulo(o)} · custos lançados (fretes, impostos de importação...)`, "modal-lg");
    let d;
    try { d = await consultar(URL(o.codigo, "/custos")); } catch (r) { return falhou($m, r); }
    $m.find(".modal-body").html(`
        <div class="tela-resumo mb-2">${d.total} custo${d.total === 1 ? "" : "s"}${d.total ? ` · ${moeda(d.valor_total)}` : ""}</div>
        ${tabela([["Data"], ["Tipo de custo"], ["Débito/crédito"], ["Moeda"], ["Valor", 1]], d.data.map((x) => `<tr>
            <td class="text-nowrap">${dataBr(x.data)}</td>
            <td><div class="grid-titulo">${escapar(x.tipo)}</div><div class="grid-subtitulo">${escapar(x.custo)}${x.conta_pagar ? ` · conta a pagar ${x.conta_pagar}` : ""}</div></td>
            <td>${x.deb_cre === "C" ? '<span class="badge badge-success">Crédito</span>' : '<span class="badge badge-warning">Débito</span>'}</td>
            <td>${escapar(x.simbolo || x.moeda || "R$")}${x.indice ? ` <span class="grid-subtitulo">índice ${x.indice.toLocaleString("pt-BR")}</span>` : ""}</td>
            <td class="text-right grid-numero">${x.valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}</td></tr>`), "Nenhum custo lançado neste pedido. Os custos são lançados pelo SAX desktop.")}`);
}

/** Liga os cliques do menu; `alterou(codigo)` é chamado depois de cada gravação (recarregar grid e prévia). */
export function ligarAcoesCompra({ alterou } = {}) {
    if (alterou) aoAlterar = alterou;
    $(document).on("click", "[data-acao-compra]", function (e) {
        e.preventDefault();
        const acao = String($(this).data("acao-compra"));
        const o = registros.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if (negado(acao)) return;
        switch (acao) {
            case "conferir": location.href = urlConferencia(o); break;
            case "imprimir": case "imprimir-pedido": imprimirOrcamentos([{ ...o, tipo: acao === "imprimir-pedido" ? "pedido" : "orcamento" }]); break;
            case "email": case "email-pedido": enviarPorEmail(o, { titulo: titulo(o), url: URL(o.codigo, "/email"), aoEnviar: () => aoAlterar(o.codigo) }); break;
            case "anexos": abrirAnexosRegistro({ url: URL(o.codigo, "/anexos"), subtitulo: titulo(o), exemplo: "Proposta do fornecedor", aoConcluir: () => aoAlterar(o.codigo) }); break;
            case "observacoes": case "observacoes-pedido": observacoes(o, acao.endsWith("-pedido")); break;
            case "dados": case "dados-pedido": dados(o, acao.endsWith("-pedido")); break;
            case "custos": custos(o); break;
            case "avaliar-fornecedor": avaliarPedido(o.codigo).then((g) => { if (g) aoAlterar(o.codigo); }); break;
            case "aprovar": aprovar(o); break;
            case "reprovar": reprovar(o); break;
            case "finalizar": finalizar(o); break;
            case "cancelar": cancelar(o); break;
            case "baixar": baixar(o); break;
            case "reabrir": reabrir(o); break;
            case "duplicar": duplicar(o); break;
            case "ratear": abrirRateioCompra({ url: URL(o.codigo, "/rateios"), subtitulo: titulo(o), aoGravar: () => aoAlterar(o.codigo) }); break;
            case "status": case "status-pedido": status(o); break;
            case "destacar": case "destacar-pedido": destacar(o); break;
            default: break;
        }
    });
}
