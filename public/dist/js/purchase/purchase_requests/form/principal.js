import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { SITUACOES } from "../utils/listagem.js";
import { itensMenu, ligarAcoesSolicitacao, avisar } from "../utils/acoes.js";

/*
 * Compras > Solicitações de compra: formulário único (create/edit/view). Criar: empresa, solicitante (o próprio
 * usuário; outro só com 343.07) e vários produtos, cada um com quantidade, data esperada e observação — cada produto
 * vira uma solicitação, como a grade do desktop. Antes de gravar avisa (sem bloquear) se já há solicitação aguardando
 * do mesmo produto. Editar: só aguardando e sem cotação. Visualizar: andamento (situação, motivo, cotação), Mais ações
 * e o histórico. API: /solicitacoes_compra.
 */

let modo = "create";
let alterado = false;
let registro = null;          // GET /solicitacoes_compra/:id (edit/view)
let itens = [];               // [{ produto, nome, unidade, referencia, quantidade, data_expec_receb, observacao }]
let casas = 3;
let empresas = [];
let hoje = "";

const qtdTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    return parseFloat(limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

const itemVazio = () => ({ produto: 0, nome: "", unidade: "", referencia: "", quantidade: 0, data_expec_receb: "", observacao: "" });

// ---------- Solicitante ----------

function definirSolicitante(codigo, texto) {
    $("#solicitante_id").val(codigo || "");
    $("#solicitante-texto").text(texto || "").removeClass("is-invalid");
}

function escolherSolicitante() {
    if (modo === "view") return;
    const aviso = avisoPermissao("outro");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        return;
    }
    buscarColaborador({
        titulo: "Solicitante",
        aoSelecionar: (r) => { definirSolicitante(r.codigo, textoColaborador(r)); alterado = true; },
    });
}

// ---------- Produtos ----------

function desenharItens() {
    const leitura = modo === "view";
    const varios = modo === "create";
    $("#resumo_itens").text(varios && itens.length > 1 ? `· ${itens.length} produtos` : "");
    $("#lista_itens").html(itens.map((i, n) => `
        <div class="item-solicitacao" data-indice="${n}">
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_produto_${n}">${varios ? `Produto ${n + 1}` : "Produto"}</label>
                        <div class="input-group">
                            <span id="item_produto_${n}" class="form-control text-truncate item-produto${leitura ? " bg-light" : ""}" tabindex="0" role="button"
                                title="${escapar(i.produto ? `${i.produto} - ${i.nome}` : "")}">${i.produto ? escapar(`${i.produto} - ${i.nome}`) : '<span class="text-muted">Escolher o produto</span>'}</span>
                            ${leitura ? "" : `<div class="input-group-append">
                                <button type="button" class="btn btn-default item-buscar" title="Escolher o produto"><i class="fa fa-search"></i></button>
                                ${varios && itens.length > 1 ? `<button type="button" class="btn btn-default item-remover" title="Remover esta linha"><i class="fas fa-trash-alt text-danger"></i></button>` : ""}
                            </div>`}
                        </div>
                        ${i.referencia ? `<div class="ajuda">Ref. ${escapar(i.referencia)}</div>` : ""}
                        <div class="is-solicitacao-aviso text-warning d-none" id="item_aviso_${n}"></div>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade${i.unidade ? ` (${escapar(i.unidade)})` : ""}</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${i.quantidade ? qtdTexto(i.quantidade) : ""}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_data_${n}">Data esperada</label>
                        <input type="date" id="item_data_${n}" class="form-control item-data" min="${escapar(hoje)}" value="${escapar(i.data_expec_receb || "")}" ${leitura ? "disabled" : ""}>
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_observacao_${n}" class="obrigatorio">Observação</label>
                        <textarea id="item_observacao_${n}" class="form-control item-observacao" rows="2" maxlength="2000" ${leitura ? "disabled" : ""}
                            placeholder="Para que é a compra (obra, setor, cliente, reposição...)">${escapar(i.observacao || "")}</textarea>
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

function escolherProduto(n) {
    if (modo === "view") return;
    buscarProduto({
        titulo: "Produto a solicitar",
        detalhe: (p) => (itens.some((i, k) => k !== n && String(i.produto) === String(p.codigo)) ? "Já está nesta solicitação" : ""),
        aoSelecionar: (p) => {
            if (Number(p.grade) > 0) {
                Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são solicitados pelo SAX desktop.", confirmButtonColor: "#758da6" });
                return;
            }
            const outra = itens.findIndex((i, k) => k !== n && String(i.produto) === String(p.codigo));
            if (outra >= 0) {
                Swal.fire({ icon: "info", title: "Produto já incluído", text: `Este produto já está na linha ${outra + 1}: some a quantidade nela.`, confirmButtonColor: "#758da6" });
                return;
            }
            lerItensDaTela();
            Object.assign(itens[n], { produto: Number(p.codigo), nome: String(p.descricao || "").trim(), unidade: p.unidade || "", referencia: p.num_original || "" });
            alterado = true;
            desenharItens();
            $(`#item_quantidade_${n}`).trigger("focus");
        },
    });
}

function lerItensDaTela() {
    itens.forEach((i, n) => {
        if (!$(`#item_quantidade_${n}`).length) return;
        i.quantidade = numeroDigitado($(`#item_quantidade_${n}`).val());
        i.data_expec_receb = $(`#item_data_${n}`).val() || "";
        i.observacao = String($(`#item_observacao_${n}`).val() || "");
    });
}

// ---------- Gravação ----------

function validar() {
    const pendentes = [];
    let foco = null;
    const marcar = (seletor, texto) => { pendentes.push(texto); $(seletor).addClass("is-invalid"); if (!foco) foco = seletor; };
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#filial").val()) marcar("#filial", "Empresa");
    if (!$("#solicitante_id").val()) marcar("#solicitante-texto", "Solicitante");
    itens.forEach((i, n) => {
        const r = itens.length > 1 ? `Produto ${n + 1}: ` : "";
        if (!i.produto) marcar(`#item_produto_${n}`, `${r}produto`);
        if (!(i.quantidade > 0)) marcar(`#item_quantidade_${n}`, `${r}quantidade maior que zero`);
        if (i.data_expec_receb && hoje && i.data_expec_receb < hoje && !(registro && registro.data_expec_receb === i.data_expec_receb)) marcar(`#item_data_${n}`, `${r}data esperada a partir de hoje`);
        if (!String(i.observacao || "").trim()) marcar(`#item_observacao_${n}`, `${r}observação`);
    });
    if (pendentes.length) {
        Swal.fire({ icon: "warning", title: "Preencha os campos", html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" })
            .then(() => $(foco).trigger("focus"));
        return false;
    }
    return true;
}

/** Aviso do desktop: já existe solicitação aguardando do mesmo produto (pergunta se continua). */
async function confirmarRepetidas() {
    const produtos = [...new Set(itens.map((i) => i.produto).filter(Boolean))];
    const r = await api_get("/solicitacoes_compra/aguardando", { produtos: produtos.join(","), excluir: registro ? registro.codigo : 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    if (!lista.length) return true;
    const resp = await Swal.fire({
        icon: "question", title: "Já existe solicitação aguardando",
        html: `<p class="text-left">Estes produtos já têm solicitação de compra aguardando atendimento:</p>
            <ul class="text-left small mb-0">${lista.map((s) => `<li><b>${escapar(`${s.produto} - ${s.descricao}`)}</b>: solicitação ${s.codigo} de ${dataBr(s.data)}, ${qtdTexto(s.quantidade)} ${escapar(s.unidade || "")}, ${escapar(s.solicitante_nome || "")} (empresa ${s.filial})${s.cotacao ? `, na cotação ${s.cotacao}` : ""}</li>`).join("")}</ul>`,
        showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Voltar e revisar", confirmButtonColor: "#375265",
    });
    return resp.isConfirmed;
}

async function salvar() {
    lerItensDaTela();
    if (!validar()) return;
    if (!(await confirmarRepetidas())) return;
    const cabecalho = { filial: Number($("#filial").val()), solicitante: Number($("#solicitante_id").val()) };
    const limpar = (i) => ({ produto: i.produto, quantidade: i.quantidade, data_expec_receb: i.data_expec_receb || "", observacao: i.observacao });
    const r = modo === "create"
        ? await api_requisicao("POST", "/solicitacoes_compra/", { ...cabecalho, itens: itens.map(limpar) })
        : await api_requisicao("PUT", `/solicitacoes_compra/${registro.codigo}`, { ...cabecalho, ...limpar(itens[0]) });
    if (!r.ok) { await avisar(r, "Não foi possível salvar"); return; }
    alterado = false;
    toastr["success"](r.mensagem || "Solicitação gravada.", "Sucesso");
    const codigos = (r.dados && r.dados.codigos) || [];
    setTimeout(() => {
        location.href = modo === "create" && codigos.length > 1
            ? `${base()}/purchase/purchase_requests`
            : `${base()}/purchase/purchase_requests/view/${modo === "create" ? r.dados.codigo : registro.codigo}`;
    }, 600);
}

// ---------- Visualização ----------

function desenharAndamento() {
    const s = registro;
    const [nome, cor] = SITUACOES[s.situacao] || [s.situacao_nome, "secondary"];
    $("#selos_solicitacao").html(`<span class="badge badge-${cor} p-2">${escapar(nome)}</span>${s.geracao === "A" ? ' <span class="badge badge-info p-2">Automática</span>' : ""}`);
    $("#solicitacao_subtitulo").text(`${s.descricao || ""} · solicitada em ${dataBr(s.data)}${s.solicitante_nome ? ` por ${s.solicitante_nome}` : ""}`);
    const nomesCotacao = { EA: "em aberto", AP: "aprovada", RE: "cancelada" };
    const linhas = [
        `<div class="col-12 col-md-4"><div class="form-group"><label>Situação</label><div><span class="badge badge-${cor}">${escapar(nome)}</span></div></div></div>`,
        `<div class="col-12 col-md-4"><div class="form-group"><label>Origem</label><div>${s.geracao === "A" ? "Automática (gerada no faturamento do SAX desktop)" : "Manual"}</div></div></div>`,
        `<div class="col-12 col-md-4"><div class="form-group"><label>Cotação</label><div>${s.cotacao ? `<a href="${base()}/purchase/quotations/view/${s.cotacao}">Cotação ${escapar(s.cotacao)}</a>${s.cotacao_situacao ? ` · ${nomesCotacao[s.cotacao_situacao] || ""}` : ""}` : '<span class="text-muted">Ainda não entrou em cotação</span>'}</div></div></div>`,
    ];
    if (s.situacao === "R" && s.motivo_rejeicao) linhas.push(`<div class="col-12"><div class="form-group"><label>Motivo da rejeição</label><div class="text-danger" style="white-space:pre-line">${escapar(s.motivo_rejeicao)}</div></div></div>`);
    $("#andamento").html(`<div class="row">${linhas.join("")}</div>`);
    $("#card_andamento").removeClass("d-none");
    $("#menu_mais_acoes").html(itensMenu(s));
    $("#btn_editar").toggleClass("d-none", !!s.bloqueio_alteracao);
}

async function carregarRegistro() {
    const r = await api_requisicao("GET", `/solicitacoes_compra/${encodeURIComponent($("#id").val())}`);
    if (!r.ok) {
        await avisar(r, "Não foi possível abrir a solicitação");
        location.href = `${base()}/purchase/purchase_requests`;
        return false;
    }
    registro = r.dados;
    casas = registro.decimais_quantidade ?? casas;
    if (!$("#filial option").filter((_, o) => o.value === String(registro.filial)).length) {
        $("#filial").append($("<option>").val(registro.filial).text(`${registro.filial} - ${registro.empresa || ""}`));
    }
    $("#filial").val(registro.filial);
    definirSolicitante(registro.solicitante, `${registro.solicitante} - ${registro.solicitante_nome || ""}`);
    $("#data").val(registro.data);
    itens = [{
        produto: registro.produto, nome: registro.descricao || "", unidade: registro.unidade, referencia: registro.referencia || "",
        quantidade: registro.quantidade, data_expec_receb: registro.data_expec_receb || "", observacao: registro.observacao || "",
    }];
    return true;
}

// ---------- Início ----------

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const padroes = await api_get("/solicitacoes_compra/padroes", {}).catch(() => null);
        empresas = padroes && Array.isArray(padroes.empresas) ? padroes.empresas : [];
        hoje = (padroes && padroes.hoje) || new Date().toISOString().slice(0, 10);
        $("#filial").append(empresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome}`)));

        if (modo === "create") {
            if (padroes && padroes.filial) $("#filial").val(padroes.filial);
            const e = empresas.find((x) => String(x.codigo) === String($("#filial").val()));
            if (e) casas = e.decimais_quantidade;
            if (padroes && padroes.solicitante) definirSolicitante(padroes.solicitante.codigo, `${padroes.solicitante.codigo} - ${padroes.solicitante.nome}`);
            $("#data").val(hoje);
            itens = [itemVazio()];
        } else {
            if (!(await carregarRegistro())) return;
            if (modo === "edit" && registro.bloqueio_alteracao) {
                await Swal.fire({ icon: "info", title: "Solicitação não pode ser alterada", text: registro.bloqueio_alteracao, confirmButtonColor: "#758da6" });
                location.href = `${base()}/purchase/purchase_requests/view/${registro.codigo}`;
                return;
            }
            if ($("#secao_historico").length) iniciarHistorico({ tabela: "solic_compra", registroId: registro.codigo });
        }
        desenharItens();

        if (modo === "view") {
            desenharAndamento();
            ligarAcoesSolicitacao({
                alterou: async () => { if (await carregarRegistro()) { desenharItens(); desenharAndamento(); } },
                excluiu: () => { location.href = `${base()}/purchase/purchase_requests`; },
            });
            return;
        }

        $("#filial").on("change", () => {
            alterado = true;
            const e = empresas.find((x) => String(x.codigo) === String($("#filial").val()));
            if (e) { lerItensDaTela(); casas = e.decimais_quantidade; desenharItens(); }
        });
        $("#solicitante-buscar, #solicitante-texto").on("click", escolherSolicitante);
        $("#solicitante-texto").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherSolicitante(); } });
        $("#lista_itens").on("click", ".item-buscar, .item-produto", function () { escolherProduto(Number($(this).closest(".item-solicitacao").data("indice"))); });
        $("#lista_itens").on("keydown", ".item-produto", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherProduto(Number($(this).closest(".item-solicitacao").data("indice"))); }
        });
        $("#lista_itens").on("click", ".item-remover", function () {
            lerItensDaTela();
            itens.splice(Number($(this).closest(".item-solicitacao").data("indice")), 1);
            alterado = true;
            desenharItens();
        });
        $("#lista_itens").on("change", ".item-quantidade", function () {
            const v = numeroDigitado($(this).val());
            $(this).val(v ? qtdTexto(v) : "");
        });
        $("#lista_itens").on("input change", "input, textarea", () => { alterado = true; });
        $("#btn_adicionar_item").on("click", () => {
            lerItensDaTela();
            // A nova linha já vem com a observação e a data da anterior (o mais comum é a mesma finalidade)
            const ultimo = itens[itens.length - 1] || itemVazio();
            itens.push({ ...itemVazio(), observacao: ultimo.observacao, data_expec_receb: ultimo.data_expec_receb });
            desenharItens();
            escolherProduto(itens.length - 1);
        });
        $("#btn_salvar").on("click", salvar);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        if (modo === "create") escolherProduto(0);
        else $("#item_quantidade_0").trigger("focus");
    });
}
