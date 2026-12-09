import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { configBuscaFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarServico } from "../../../helpers/buscas/servico.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { SITUACOES, escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoesCotacao, gerarOrcamentos, avisar } from "../utils/acoes.js";
import { desenharMapa, resumoMapa } from "./mapa.js";
import { abrirGradeRespostas } from "./respostas.js";
import { htmlLink, ligarLinks } from "./link.js";
import { desenharItensSemCadastro, ligarItensSemCadastro } from "./sem_cadastro.js";
import { buscarGrupoProduto, buscarGrupoServico, textoGrupo } from "../../../helpers/buscas/grupo.js";

/*
 * Compras > Cotações: formulário único (create/edit/view) da cotação de compra. Criar/editar: dados, produtos e
 * serviços (manuais ou das solicitações pendentes; um serviço por cotação, como o desktop: solicitações do mesmo serviço
 * somam a quantidade e juntam o escopo) e fornecedores (com a sugestão de quem já vendeu os produtos ou prestou os
 * serviços). A cotação pode ser só de produtos, só de serviços ou mista. Visualizar:
 * fornecedores em cartões com a situação da resposta e "Digitar preços", mapa comparativo com a escolha do fornecedor
 * de cada item, "Marcar menores preços", "Gerar orçamentos", Mais ações e o histórico. API: /cotacoes_compra.
 *
 * Itens sem cadastro (decisões de 18/11/2026, api/docs/compras/item_sem_cadastro.md): produto ou serviço que ainda não
 * existe no cadastro, incluído à mão ou trazido das solicitações (produto sem cadastro "N-12" e serviço com descrição
 * livre "S-12"); várias solicitações iguais podem ser juntadas num item ("Juntar marcados", somando as quantidades).
 * Vão no corpo em `itens_sem_cadastro` (com `id` os já gravados); na visualização ficam no card próprio, com a oferta
 * escolhida, os anexos e "Cadastrar" / "Associar" (form/sem_cadastro.js), e no mapa com a chave "N:<id>".
 */

const urlBase = () => window.base_url || "";
let modo = "create";
let alterado = false;
let cotacao = null;           // GET /cotacoes_compra/:id (view/edit)
let itens = [];               // [{ produto, nome, unidade, quantidade, data_previsao, solicitacao, solicitante_nome }]
let servicos = [];            // [{ servico, nome, quantidade, unidade, escopo, local_execucao, data_desejada, solicitacoes: [ids], solicitacoes_info }]
let fornecedores = [];        // [{ fornecedor, nome, cidade, uf, email, celular, telefone, ... }]
let semCadastro = [];         // [{ id, tipo P|S, descricao, unidade, grupo, grupo_nome, especificacao, quantidade, data_previsao, solicitacoes: [códigos], solicitacoes_info, anexos }]
let regras = { decimais_quantidade: 3, decimais_unitario: 4 };
let setores = [];

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const dataHoraBr = (d) => (dataBr(d) ? `${dataBr(d)} ${String(d).slice(11, 16)}`.trim() : "");
const qtdTexto = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: regras.decimais_quantidade });
// Serviço: quantidade com 2 casas (ser_comp é decimal(10,2))
const qtdServico = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const UNIDADES_SERVICO = ["UN", "H", "DIA", "M²", "M", "VB"];
const moeda = (v) => (parseFloat(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const digitos = (t) => String(t || "").replace(/\D/g, "");

// "3.000" (milhar, como a quantidade é mostrada) vale 3000; "3,5" e "3.5" valem 3,5.
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return 0;
    const milhar = !limpo.includes(",") && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(limpo);
    return parseFloat(limpo.includes(",") || milhar ? limpo.replace(/\./g, "").replace(",", ".") : limpo) || 0;
}

// ---------- Campos de busca ----------

function campoBusca(id, { valor, texto }) {
    $(`#${id}_id`).val(valor ?? "");
    $(`#${id}-texto`).text(texto || "").removeClass("is-invalid");
}

function configCampo(id, formatar) {
    return {
        aoSelecionar: (r) => { campoBusca(id, formatar(r)); alterado = true; },
        aoLimpar: () => { campoBusca(id, { valor: "", texto: "" }); alterado = true; },
        temValor: () => !!$(`#${id}_id`).val(),
    };
}

const BUSCAS = {
    comprador: () => abrirBusca({
        titulo: "Comprador", endpoint: "/colaborador/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.apelido && r.apelido !== r.nome ? r.apelido : "", detalhes: [{ icone: "fa-envelope", texto: r.email }] }),
        ...configCampo("comprador", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        ...configCampo("centro_custo", (r) => ({ valor: r.codigo, texto: `${r.codigo} - ${r.nome}` })),
    }),
};

// ---------- Listas ----------

async function lista(endpoint, params) {
    const resposta = await api_get(endpoint, { limit: -1, offset: 0, ...params }).catch(() => null);
    return resposta && Array.isArray(resposta.data) ? resposta.data : [];
}

async function carregarListas() {
    const [empresas, listaSetores] = await Promise.all([lista("/empresa/", { situacao: "A", limit: 100 }), lista("/setor/", {})]);
    $("#filial").append(empresas.map((e) => $("<option>").val(e.codigo).text(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)));
    setores = listaSetores;
    preencherSetores();
}

/** Setores ativos da empresa escolhida (todos, se a empresa não tiver setor próprio). */
function preencherSetores(selecionado) {
    const atual = selecionado ?? $("#setor").val();
    const filial = String($("#filial").val() || "");
    const ativos = setores.filter((s) => s.ativo !== "N" || String(s.codigo) === String(atual));
    const daEmpresa = ativos.filter((s) => !filial || String((s.filial && s.filial.codigo) || "") === filial);
    const opcoes = daEmpresa.length ? daEmpresa : ativos;
    $("#setor").html('<option value="">Selecione</option>').append(opcoes.map((s) => $("<option>").val(s.codigo).text(`${s.codigo} - ${s.nome}`)));
    if (atual && !$("#setor option").filter((_, o) => o.value === String(atual)).length) $("#setor").append($("<option>").val(atual).text(`Setor ${atual}`));
    $("#setor").val(atual || "");
}

// ---------- Produtos ----------

function desenharItens() {
    const leitura = modo === "view";
    $("#itens_vazio").toggleClass("d-none", itens.length > 0);
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "");
    if (leitura) {
        $("#lista_itens").html(itens.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Produto</th><th class="text-right">Quantidade</th><th class="d-none d-md-table-cell">Para</th><th class="d-none d-md-table-cell">Solicitação</th></tr></thead>
            <tbody>${itens.map((i) => `<tr>
                <td><div class="grid-titulo" style="font-size:inherit">${escapar(i.nome)}</div><div class="grid-subtitulo">${i.produto}${i.num_original ? ` · ref. ${escapar(i.num_original)}` : ""}${i.solicitacao ? `<span class="d-md-none"> · solicitação ${i.solicitacao}</span>` : ""}</div></td>
                <td class="text-right text-nowrap">${qtdTexto(i.quantidade)} ${escapar(i.unidade)}</td>
                <td class="d-none d-md-table-cell">${dataBr(i.data_previsao)}</td>
                <td class="d-none d-md-table-cell">${i.solicitacao ? `${i.solicitacao}${i.solicitante_nome ? `<div class="grid-subtitulo">${escapar(i.solicitante_nome)}</div>` : ""}` : ""}</td></tr>`).join("")}</tbody></table></div>` : "");
        return;
    }
    $("#lista_itens").html(itens.map((i, n) => `
        <div class="item-cotacao" data-indice="${n}">
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label>Produto ${n + 1}${i.solicitacao ? ` <span class="badge badge-info" title="Solicitação de compra ${i.solicitacao}${i.solicitante_nome ? ` de ${escapar(i.solicitante_nome)}` : ""}">solicitação ${i.solicitacao}</span>` : ""}</label>
                        <div class="input-group">
                            <span class="form-control text-truncate" title="${escapar(`${i.produto} - ${i.nome}`)}">${escapar(`${i.produto} - ${i.nome}`)}</span>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default item-remover" title="Remover ${escapar(i.nome)}"><i class="fas fa-trash-alt text-danger"></i></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${n}" class="obrigatorio">Quantidade (${escapar(i.unidade)})</label>
                        <input type="text" id="item_quantidade_${n}" class="form-control text-right item-quantidade" inputmode="decimal" value="${qtdTexto(i.quantidade)}">
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_previsao_${n}">Para quando</label>
                        <input type="date" id="item_previsao_${n}" class="form-control item-previsao" value="${escapar(i.data_previsao || "")}">
                    </div>
                </div>
            </div>
        </div>`).join(""));
}

function buscarProduto() {
    abrirBusca({
        titulo: "Adicionar produto",
        endpoint: "/produto/cadastro",
        params: { ativo: "S" },
        placeholder: "Nome, referência, código de barras ou código (177* = código exato)",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (p) => ({
            titulo: `${p.codigo} - ${String(p.descricao || "").trim()}`,
            subtitulo: [p.grupo_nome, p.marca_nome].filter(Boolean).join(" · "),
            detalhes: [
                { icone: "fa-barcode", texto: p.num_fabricante },
                { icone: "fa-tag", texto: p.num_original ? `Ref. ${p.num_original}` : "" },
                { icone: "fa-boxes", texto: p.estoque !== null && p.estoque !== undefined ? `Estoque atual ${qtdTexto(p.estoque)}${p.unidade ? " " + p.unidade : ""}` : "" },
                { icone: "fa-check", texto: itens.some((i) => String(i.produto) === String(p.codigo)) ? "Já está na cotação" : "" },
            ],
            selo: p.grade ? { texto: "Com grade", cor: "secondary" } : null,
        }),
        aoSelecionar: (p) => {
            if (Number(p.grade) > 0) {
                Swal.fire({ icon: "info", title: "Produto com grade", text: "Produtos com grade (tamanho, cor...) ainda são cotados pelo SAX desktop.", confirmButtonColor: "#758da6" });
                return;
            }
            const existente = itens.findIndex((i) => String(i.produto) === String(p.codigo));
            if (existente >= 0) {
                Swal.fire({ icon: "info", title: "Produto já incluído", text: `Este produto já está na linha ${existente + 1}: ajuste a quantidade nela.`, confirmButtonColor: "#758da6" });
                return;
            }
            itens.push({ produto: Number(p.codigo), nome: String(p.descricao || "").trim(), unidade: p.unidade || "UND", quantidade: 1, data_previsao: "", solicitacao: 0, num_original: p.num_original || "" });
            alterado = true;
            desenharItens();
            $(`#item_quantidade_${itens.length - 1}`).trigger("focus").trigger("select");
        },
    });
}

// ---------- Serviços ----------

const seloSolicitacoes = (s) => (s.solicitacoes || []).map((id) => {
    const info = (s.solicitacoes_info || []).find((x) => Number(x.codigo) === Number(id)) || {};
    return `<span class="badge badge-info mr-1" title="Solicitação de serviço S-${id}${info.solicitante_nome ? ` de ${escapar(info.solicitante_nome)}` : ""}">S-${id}</span>`;
}).join("");

function desenharServicos() {
    const leitura = modo === "view";
    $("#servicos_vazio").toggleClass("d-none", servicos.length > 0);
    $("#resumo_servicos").text(servicos.length ? `· ${servicos.length} ${servicos.length === 1 ? "serviço" : "serviços"}` : "");
    if (leitura) {
        $("#card_servicos").toggleClass("d-none", !servicos.length);
        $("#lista_servicos").html(servicos.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0">
            <thead><tr><th>Serviço</th><th class="text-right">Quantidade</th><th class="d-none d-md-table-cell">Para</th><th class="d-none d-md-table-cell">Solicitações</th></tr></thead>
            <tbody>${servicos.map((s) => `<tr>
                <td><div class="grid-titulo" style="font-size:inherit">${escapar(s.nome)}</div><div class="grid-subtitulo">serviço ${s.servico}${s.local_execucao ? ` · ${escapar(s.local_execucao)}` : ""}</div>
                    ${s.escopo ? `<div class="small text-muted" style="white-space:pre-line">${escapar(s.escopo)}</div>` : ""}</td>
                <td class="text-right text-nowrap">${qtdServico(s.quantidade)} ${escapar(s.unidade || "")}</td>
                <td class="d-none d-md-table-cell">${dataBr(s.data_desejada)}</td>
                <td class="d-none d-md-table-cell">${seloSolicitacoes(s)}</td></tr>`).join("")}</tbody></table></div>` : "");
        return;
    }
    $("#lista_servicos").html(servicos.map((s, n) => `
        <div class="item-cotacao" data-servico="${n}">
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label>Serviço ${n + 1} ${seloSolicitacoes(s)}</label>
                        <div class="input-group">
                            <span class="form-control text-truncate" title="${escapar(`${s.servico} - ${s.nome}`)}">${escapar(`${s.servico} - ${s.nome}`)}</span>
                            <div class="input-group-append">
                                <button type="button" class="btn btn-default servico-remover" title="Remover ${escapar(s.nome)}"><i class="fas fa-trash-alt text-danger"></i></button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="servico_quantidade_${n}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="servico_quantidade_${n}" class="form-control text-right servico-campo" data-campo="quantidade" inputmode="decimal" value="${qtdServico(s.quantidade)}">
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="servico_unidade_${n}">Unidade</label>
                        <input type="text" id="servico_unidade_${n}" class="form-control servico-campo" data-campo="unidade" maxlength="10" list="unidades_servico" value="${escapar(s.unidade || "")}">
                    </div>
                </div>
                <div class="col-12 col-lg-2">
                    <div class="form-group">
                        <label for="servico_data_${n}">Para quando</label>
                        <input type="date" id="servico_data_${n}" class="form-control servico-campo" data-campo="data_desejada" value="${escapar(s.data_desejada || "")}">
                    </div>
                </div>
                <div class="col-12 col-lg-8">
                    <div class="form-group">
                        <label for="servico_escopo_${n}">Escopo (o que o fornecedor deve fazer)</label>
                        <textarea id="servico_escopo_${n}" class="form-control servico-campo" data-campo="escopo" rows="3" maxlength="20000">${escapar(s.escopo || "")}</textarea>
                    </div>
                </div>
                <div class="col-12 col-lg-4">
                    <div class="form-group">
                        <label for="servico_local_${n}">Local de execução</label>
                        <input type="text" id="servico_local_${n}" class="form-control servico-campo" data-campo="local_execucao" maxlength="255" value="${escapar(s.local_execucao || "")}">
                        <div class="ajuda">O fornecedor vê o escopo, o local e a data no link.</div>
                    </div>
                </div>
            </div>
        </div>`).join("") + `<datalist id="unidades_servico">${UNIDADES_SERVICO.map((u) => `<option value="${u}">`).join("")}</datalist>`);
}

function adicionarServico() {
    buscarServico({
        titulo: "Adicionar serviço",
        detalhe: (s) => (servicos.some((x) => Number(x.servico) === Number(s.codigo)) ? "Já está na cotação" : ""),
        aoSelecionar: (s) => {
            const existente = servicos.findIndex((x) => Number(x.servico) === Number(s.codigo));
            if (existente >= 0) {
                Swal.fire({ icon: "info", title: "Serviço já incluído", text: `Este serviço já está na linha ${existente + 1}: a cotação tem uma linha por serviço; ajuste a quantidade e o escopo nela.`, confirmButtonColor: "#758da6" });
                return;
            }
            servicos.push({ servico: Number(s.codigo), nome: String(s.descricao || "").trim(), quantidade: 1, unidade: "", escopo: "", local_execucao: "", data_desejada: "", solicitacoes: [], solicitacoes_info: [] });
            alterado = true;
            desenharServicos();
            $(`#servico_quantidade_${servicos.length - 1}`).trigger("focus").trigger("select");
        },
    });
}

/**
 * Inclui uma solicitação de serviço: o mesmo serviço vira uma linha só (como o desktop e valor_cota aceitam), com as
 * quantidades somadas, os escopos juntados com a origem ("Solicitação S-12: …"), a menor data e o primeiro local.
 * Devolve false se a solicitação já estava ligada.
 */
function incluirSolicitacaoServico(s) {
    const codigo = Number(s.codigo);
    const info = { codigo, numero: `S-${codigo}`, solicitante_nome: s.solicitante_nome || "" };
    const escopo = String(s.escopo || "").trim();
    const existente = servicos.find((x) => Number(x.servico) === Number(s.servico));
    if (!existente) {
        servicos.push({
            servico: Number(s.servico), nome: s.descricao, quantidade: Number(s.quantidade) || 0, unidade: s.unidade || "", escopo,
            local_execucao: s.local_execucao || "", data_desejada: s.data_desejada || "", solicitacoes: [codigo], solicitacoes_info: [info], _escopoUnico: escopo,
        });
        return true;
    }
    if (existente.solicitacoes.includes(codigo)) return false;
    // A primeira solicitação ainda com o escopo original ganha a origem antes de juntar
    if (existente.solicitacoes.length === 1 && existente._escopoUnico !== undefined && existente.escopo === existente._escopoUnico) {
        existente.escopo = `Solicitação S-${existente.solicitacoes[0]}: ${existente.escopo}`;
    }
    existente.escopo = [existente.escopo, `Solicitação S-${codigo}: ${escopo}`].filter(Boolean).join("\n\n");
    delete existente._escopoUnico;
    existente.quantidade = Math.round(((Number(existente.quantidade) || 0) + (Number(s.quantidade) || 0)) * 100) / 100;
    if (!existente.unidade) existente.unidade = s.unidade || "";
    if (!existente.local_execucao) existente.local_execucao = s.local_execucao || "";
    if (s.data_desejada && (!existente.data_desejada || s.data_desejada < existente.data_desejada)) existente.data_desejada = s.data_desejada;
    existente.solicitacoes.push(codigo);
    existente.solicitacoes_info = [...(existente.solicitacoes_info || []), info];
    return true;
}

/** Solicitações de compra aguardando da empresa: o usuário marca e elas viram itens ligados à solicitação (como o desktop). */
async function trazerSolicitacoes() {
    const filial = $("#filial").val();
    if (!filial) {
        Swal.fire({ icon: "info", title: "Escolha a empresa", text: "As solicitações pendentes são as da empresa da cotação.", confirmButtonColor: "#758da6" });
        return;
    }
    const $m = janela("Solicitações de compra pendentes", `Aguardando atendimento na empresa ${escapar($("#filial option:selected").text())}`);
    const r = await api_requisicao("GET", `/cotacoes_compra/solicitacoes?filial=${encodeURIComponent(filial)}&cotacao=${cotacao ? cotacao.codigo : 0}`);
    if (!r.ok) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(r.mensagem || "Não foi possível consultar as solicitações.")}</div>`); return; }
    const jaLigadas = new Set(itens.map((i) => Number(i.solicitacao)).filter(Boolean));
    const jaLigadasServico = new Set([...servicos.flatMap((x) => x.solicitacoes || []), ...semCadastro.filter((x) => x.tipo === "S").flatMap((x) => x.solicitacoes || [])].map(Number));
    const jaLigadasN = new Set(semCadastro.filter((x) => x.tipo === "P").flatMap((x) => x.solicitacoes || []).map(Number));
    const disponiveis = r.dados.data.filter((s) => !jaLigadas.has(Number(s.codigo)));
    const servicosDisponiveis = (r.dados.servicos || []).filter((s) => !jaLigadasServico.has(Number(s.codigo)));
    const semCadastroDisponiveis = (r.dados.sem_cadastro || []).filter((s) => !jaLigadasN.has(Number(s.codigo)));
    const marcaveis = disponiveis.length + servicosDisponiveis.length + semCadastroDisponiveis.length;
    if (!disponiveis.length && !servicosDisponiveis.length && !semCadastroDisponiveis.length) { $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhuma solicitação de compra ou de serviço aguardando nesta empresa.</p>'); return; }
    const cartaoServico = (s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
            <input type="checkbox" class="sol-item mt-1" value="S-${s.codigo}" checked>
            <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(s.nao_cadastrado ? s.descricao : `${s.servico} - ${s.descricao}`)}</span>
                ${s.nao_cadastrado ? ' <span class="badge badge-warning">Sem cadastro</span>' : ""}
                <span class="d-block grid-subtitulo">${qtdServico(s.quantidade)} ${escapar(s.unidade || "")} · solicitação S-${s.codigo} de ${dataBr(s.data)}${s.solicitante_nome ? ` · ${escapar(s.solicitante_nome)}` : ""}${s.data_desejada ? ` · para ${dataBr(s.data_desejada)}` : ""}</span>
                ${textoValido(s.escopo) ? `<span class="d-block small text-muted" style="white-space:pre-line">${escapar(String(s.escopo).slice(0, 300))}</span>` : ""}
                ${s.nao_cadastrado ? '<span class="d-block small">Entra como item sem cadastro: o fornecedor cota pelo escopo e você cadastra ou associa o serviço antes do orçamento.</span>' : ""}</span></label>`;
    const cartaoSemCadastro = (s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
            <input type="checkbox" class="sol-item mt-1" value="N-${s.codigo}" checked>
            <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(s.descricao)}</span> <span class="badge badge-warning">Sem cadastro</span>
                <span class="d-block grid-subtitulo">${qtdTexto(s.quantidade)} ${escapar(s.unidade || "")} · solicitação N-${s.codigo} de ${dataBr(s.data)}${s.solicitante_nome ? ` · ${escapar(s.solicitante_nome)}` : ""}${s.data_expec_receb ? ` · para ${dataBr(s.data_expec_receb)}` : ""}${s.anexos ? ` · ${s.anexos} ${s.anexos === 1 ? "anexo" : "anexos"}` : ""}</span>
                ${textoValido(s.especificacao) ? `<span class="d-block small text-muted" style="white-space:pre-line">${escapar(String(s.especificacao).slice(0, 300))}</span>` : ""}
                ${textoValido(s.observacao) ? `<span class="d-block small text-muted">${escapar(s.observacao)}</span>` : ""}</span></label>`;
    $m.find(".modal-body").html(`
        <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="sol_todas" checked><label class="custom-control-label" for="sol_todas">Marcar todas (${marcaveis})</label></div>
        ${disponiveis.length && servicosDisponiveis.length ? '<h3 class="h6 mt-2">Produtos</h3>' : ""}
        ${disponiveis.map((s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
            <input type="checkbox" class="sol-item mt-1" value="${s.codigo}" checked>
            <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(`${s.produto} - ${s.descricao}`)}</span>
                <span class="d-block grid-subtitulo">${qtdTexto(s.quantidade)} ${escapar(s.unidade || "")} · solicitação ${s.codigo} de ${dataBr(s.data)}${s.solicitante_nome ? ` · ${escapar(s.solicitante_nome)}` : ""}${s.data_expec_receb ? ` · para ${dataBr(s.data_expec_receb)}` : ""}</span>
                ${textoValido(s.observacao) ? `<span class="d-block small text-muted">${escapar(s.observacao)}</span>` : ""}</span></label>`).join("")}
        ${servicosDisponiveis.length ? `<h3 class="h6 mt-2">Serviços</h3><p class="small text-muted mb-2">Solicitações do mesmo serviço viram uma linha só, com as quantidades somadas e os escopos juntados.</p>${servicosDisponiveis.map(cartaoServico).join("")}` : ""}
        ${semCadastroDisponiveis.length ? `<h3 class="h6 mt-2">Produtos sem cadastro</h3><p class="small text-muted mb-2">Entram como itens sem cadastro (um por solicitação; as de mesma descrição podem ser juntadas).</p>${semCadastroDisponiveis.map(cartaoSemCadastro).join("")}` : ""}`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="sol_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar marcadas</button>');
    $m.on("change", "#sol_todas", function () { $m.find(".sol-item:not(:disabled)").prop("checked", this.checked); });
    $m.on("click", "#sol_adicionar", () => {
        const marcadasTodas = $m.find(".sol-item:checked").map((_, e) => String(e.value)).get();
        const marcadas = new Set(marcadasTodas.filter((v) => !/^[SN]-/.test(v)).map(Number));
        const marcadasServico = new Set(marcadasTodas.filter((v) => v.startsWith("S-")).map((v) => Number(v.slice(2))));
        const marcadasN = new Set(marcadasTodas.filter((v) => v.startsWith("N-")).map((v) => Number(v.slice(2))));
        const avisos = [];
        let incluidas = 0;
        for (const s of servicosDisponiveis.filter((x) => marcadasServico.has(Number(x.codigo)) && !x.nao_cadastrado)) {
            if (incluirSolicitacaoServico(s)) incluidas++;
        }
        desenharServicos();
        // Sem cadastro: serviço com descrição livre e produto sem cadastro viram itens sem cadastro
        lerSemCadastroDaTela();
        const novos = [];
        for (const s of servicosDisponiveis.filter((x) => marcadasServico.has(Number(x.codigo)) && x.nao_cadastrado)) { novos.push(semCadastro.length); semCadastro.push(itemDaSolicitacao(s, "S")); incluidas++; }
        for (const s of semCadastroDisponiveis.filter((x) => marcadasN.has(Number(x.codigo)))) { novos.push(semCadastro.length); semCadastro.push(itemDaSolicitacao(s, "N")); incluidas++; }
        desenharSemCadastro();
        for (const s of disponiveis.filter((x) => marcadas.has(Number(x.codigo)))) {
            const existente = itens.find((i) => Number(i.produto) === Number(s.produto));
            if (existente && existente.solicitacao) { avisos.push(`${s.produto} - ${s.descricao}: já está na cotação ligada à solicitação ${existente.solicitacao}; a solicitação ${s.codigo} ficou de fora.`); continue; }
            if (existente) {
                // Produto já incluído à mão: liga a solicitação e soma a quantidade
                existente.solicitacao = Number(s.codigo); existente.solicitante_nome = s.solicitante_nome; existente.quantidade = (Number(existente.quantidade) || 0) + Number(s.quantidade);
            } else {
                itens.push({ produto: Number(s.produto), nome: s.descricao, unidade: s.unidade || "UND", quantidade: Number(s.quantidade), data_previsao: s.data_expec_receb || "", solicitacao: Number(s.codigo), solicitante_nome: s.solicitante_nome });
            }
            incluidas++;
        }
        alterado = alterado || incluidas > 0;
        desenharItens();
        $m.modal("hide");
        if (novos.length > 1) setTimeout(() => oferecerJuntar(novos), 400);
        if (avisos.length) Swal.fire({ icon: "info", title: `${incluidas} solicitação(ões) incluída(s)`, html: `<ul class="text-left mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" });
        else if (incluidas) toastr["success"](`${incluidas} ${incluidas === 1 ? "solicitação incluída" : "solicitações incluídas"}.`);
    });
}

/**
 * "Criar cotação com as marcadas" de Compras > Solicitações de compra: a listagem grava { filial, codigos } no
 * sessionStorage (chave cotacao_compra_solicitacoes) e abre a cotação nova, que traz esses itens ligados às solicitações.
 */
async function receberSolicitacoes() {
    let pedido = null;
    try {
        pedido = JSON.parse(sessionStorage.getItem("cotacao_compra_solicitacoes") || "null");
        sessionStorage.removeItem("cotacao_compra_solicitacoes");
    } catch (e) { pedido = null; }
    const pedidasServico = new Set(((pedido && Array.isArray(pedido.servicos)) ? pedido.servicos : []).map(Number));
    const pedidosSemCadastro = pedido && Array.isArray(pedido.itens_sem_cadastro) ? pedido.itens_sem_cadastro : [];
    if (!pedido || ((!Array.isArray(pedido.codigos) || !pedido.codigos.length) && !pedidasServico.size && !pedidosSemCadastro.length) || Date.now() - Number(pedido.em || 0) > 10 * 60000) return;
    if (pedido.filial) { $("#filial").val(pedido.filial); preencherSetores(); }
    const r = await api_requisicao("GET", `/cotacoes_compra/solicitacoes?filial=${encodeURIComponent($("#filial").val() || "")}&cotacao=0`);
    if (!r.ok) { Swal.fire({ icon: "warning", title: "Solicitações não incluídas", text: r.mensagem || "Use \"Trazer solicitações de compra pendentes\"." }); return; }
    const pedidas = new Set((pedido.codigos || []).map(Number));
    const achadasProduto = r.dados.data.filter((s) => pedidas.has(Number(s.codigo)));
    for (const s of achadasProduto) {
        if (itens.some((i) => Number(i.produto) === Number(s.produto))) continue;
        itens.push({ produto: Number(s.produto), nome: s.descricao, unidade: s.unidade || "UND", quantidade: Number(s.quantidade), data_previsao: s.data_expec_receb || "", solicitacao: Number(s.codigo), solicitante_nome: s.solicitante_nome });
    }
    const achadasServico = (r.dados.servicos || []).filter((s) => pedidasServico.has(Number(s.codigo)) && !s.nao_cadastrado);
    achadasServico.forEach(incluirSolicitacaoServico);
    // Produtos sem cadastro e serviços com descrição livre: já vêm no formato do item (um por solicitação)
    const novos = [];
    for (const it of pedidosSemCadastro) {
        novos.push(semCadastro.length);
        semCadastro.push({
            ...it, grupo_nome: "", anexos: [], solicitacoes: (it.solicitacoes || []).map(Number),
            solicitacoes_info: (it.solicitacoes || []).map((c) => ({ codigo: Number(c), numero: `${prefixoSolic(it.tipo)}-${c}` })),
        });
    }
    const achadas = achadasProduto.length + achadasServico.length + pedidosSemCadastro.length;
    const total = pedidas.size + pedidasServico.size + pedidosSemCadastro.length;
    alterado = achadas > 0;
    desenharItens();
    desenharServicos();
    desenharSemCadastro();
    if (novos.length > 1) await oferecerJuntar(novos);
    if (total - achadas) Swal.fire({ icon: "info", title: `${achadas} de ${total} solicitações incluídas`, text: "As demais deixaram de estar aguardando, já entraram em outra cotação ou o serviço não está no cadastro.", confirmButtonColor: "#758da6" });
    else toastr["success"](`${achadas} ${achadas === 1 ? "solicitação incluída" : "solicitações incluídas"}. Agora escolha os fornecedores.`);
}

// ---------- Itens sem cadastro (criar/editar) ----------

const prefixoSolic = (tipo) => (tipo === "S" ? "S" : "N");
const normalizar = (t) => String(t || "").trim().toLowerCase().replace(/\s+/g, " ");
const UNIDADES_PRODUTO = ["UN", "PC", "CX", "KG", "M", "M²", "L", "KIT"];

const seloSolicSc = (i) => (i.solicitacoes || []).map((id) => {
    const info = (i.solicitacoes_info || []).find((x) => Number(x.codigo) === Number(id)) || {};
    return `<span class="badge badge-info mr-1" title="Solicitação ${prefixoSolic(i.tipo)}-${id}${info.solicitante_nome ? ` de ${escapar(info.solicitante_nome)}` : ""}">${prefixoSolic(i.tipo)}-${id}</span>`;
}).join("");

function desenharSemCadastro() {
    $("#resumo_sem_cadastro").text(semCadastro.length ? `· ${semCadastro.length}` : "");
    if (modo === "view") {
        const todos = (cotacao && cotacao.itens_sem_cadastro) || [];
        $("#card_sem_cadastro").toggleClass("d-none", !todos.length);
        const abertos = todos.filter((i) => i.situacao === "A").length;
        $("#resumo_sem_cadastro").text(todos.length ? `· ${abertos ? `${abertos} a cadastrar` : "todos cadastrados"}` : "");
        $("#lista_sem_cadastro").html(cotacao ? desenharItensSemCadastro(cotacao) : "");
        return;
    }
    $("#sem_cadastro_vazio").toggleClass("d-none", semCadastro.length > 0);
    $("#btn_juntar_sc").toggleClass("d-none", semCadastro.length < 2);
    const lista = `<datalist id="unidades_sem_cadastro">${[...new Set([...UNIDADES_PRODUTO, "H", "DIA", "VB"])].map((u) => `<option value="${u}">`).join("")}</datalist>`;
    $("#lista_sem_cadastro").html(semCadastro.map((i, n) => {
        const servico = i.tipo === "S";
        const casas = servico ? 2 : regras.decimais_quantidade;
        return `<div class="item-cotacao" data-sc="${n}">
            <div class="sc-cabecalho">
                <label class="mb-0 d-flex align-items-center" style="gap:.4rem"><input type="checkbox" class="sc-marcar" ${i._marcado ? "checked" : ""} aria-label="Marcar para juntar">
                    <span class="font-weight-bold">${servico ? "Serviço" : "Produto"} sem cadastro ${n + 1}</span></label>
                <span>${seloSolicSc(i)}${i.anexos && i.anexos.length ? ` <span class="badge badge-light border" title="Anexos do item e das solicitações"><i class="fas fa-paperclip"></i> ${i.anexos.length}</span>` : ""}
                    <button type="button" class="btn btn-sm btn-light border sc-remover ml-1" title="Retirar da cotação"><i class="fas fa-trash-alt text-danger"></i></button></span>
            </div>
            <div class="row">
                <div class="col-12 col-lg-6"><div class="form-group">
                    <label for="sc_descricao_${n}" class="obrigatorio">Descrição</label>
                    <input type="text" id="sc_descricao_${n}" class="form-control sc-campo" data-campo="descricao" maxlength="255" value="${escapar(i.descricao)}" placeholder="${servico ? "Ex.: instalação de suportes de TV" : "Ex.: TV 50 polegadas 4K"}">
                </div></div>
                <div class="col-6 col-lg-2"><div class="form-group">
                    <label for="sc_quantidade_${n}" class="obrigatorio">Quantidade</label>
                    <input type="text" id="sc_quantidade_${n}" class="form-control text-right sc-campo" data-campo="quantidade" inputmode="decimal" value="${i.quantidade ? (parseFloat(i.quantidade) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas }) : ""}">
                </div></div>
                <div class="col-6 col-lg-2"><div class="form-group">
                    <label for="sc_unidade_${n}" class="obrigatorio">Unidade</label>
                    <input type="text" id="sc_unidade_${n}" class="form-control sc-campo" data-campo="unidade" maxlength="10" list="unidades_sem_cadastro" value="${escapar(i.unidade || "")}">
                </div></div>
                <div class="col-12 col-lg-2"><div class="form-group">
                    <label for="sc_data_${n}">Para quando</label>
                    <input type="date" id="sc_data_${n}" class="form-control sc-campo" data-campo="data_previsao" value="${escapar(i.data_previsao || "")}">
                </div></div>
                <div class="col-12 col-lg-4"><div class="form-group">
                    <label for="sc_grupo_${n}">Grupo</label>
                    <div class="input-group">
                        <span id="sc_grupo_${n}" class="form-control text-truncate sc-grupo" tabindex="0" role="button">${i.grupo ? escapar(i.grupo_nome || `Grupo ${i.grupo}`) : '<span class="text-muted">Não informado</span>'}</span>
                        <div class="input-group-append"><button type="button" class="btn btn-default sc-grupo" title="Escolher o grupo"><i class="fa fa-search"></i></button></div>
                    </div>
                </div></div>
                <div class="col-12 col-lg-8"><div class="form-group">
                    <label for="sc_especificacao_${n}">${servico ? "Escopo (o que o fornecedor deve fazer)" : "Especificação"}</label>
                    <textarea id="sc_especificacao_${n}" class="form-control sc-campo" data-campo="especificacao" rows="2" maxlength="${servico ? 20000 : 5000}">${escapar(i.especificacao || "")}</textarea>
                    <div class="ajuda">O fornecedor vê a descrição e ${servico ? "o escopo" : "a especificação"} no link e diz o que oferece (marca, modelo, descrição).</div>
                </div></div>
            </div>
        </div>`;
    }).join("") + lista);
}

/** Item sem cadastro a partir de uma solicitação (produto sem cadastro "N" ou serviço com descrição livre "S"). */
function itemDaSolicitacao(s, tipo) {
    const servico = tipo === "S";
    return {
        tipo: servico ? "S" : "P", descricao: servico ? (s.descricao_livre || s.descricao || "") : (s.descricao || ""), unidade: s.unidade || "",
        grupo: servico ? 0 : (Number(s.grupo) || 0), grupo_nome: "", especificacao: servico ? (s.escopo || "") : (s.especificacao || ""),
        quantidade: Number(s.quantidade) || 0, data_previsao: (servico ? s.data_desejada : s.data_expec_receb) || "",
        solicitacoes: [Number(s.codigo)], solicitacoes_info: [{ codigo: Number(s.codigo), numero: `${servico ? "S" : "N"}-${s.codigo}`, solicitante_nome: s.solicitante_nome || "" }],
        anexos: [],
    };
}

/**
 * Junta itens sem cadastro do mesmo tipo num só (como a API faz em `juntar`): descrição e unidade do primeiro, grupo comum,
 * especificações com a origem, quantidades somadas, a menor data e todas as solicitações. Devolve o aviso de unidades ou "".
 */
function juntarIndices(indices) {
    const lista = indices.map((n) => semCadastro[n]);
    const [primeiro] = lista;
    const servico = primeiro.tipo === "S";
    const unidades = [...new Set(lista.map((i) => String(i.unidade || "").trim().toUpperCase()).filter(Boolean))];
    const grupos = [...new Set(lista.map((i) => Number(i.grupo) || 0).filter(Boolean))];
    const datas = lista.map((i) => i.data_previsao).filter(Boolean).sort();
    const origem = (i, k) => ((i.solicitacoes || []).length ? (i.solicitacoes || []).map((c) => `${prefixoSolic(i.tipo)}-${c}`).join(", ") : `item ${indices[k] + 1}`);
    const especs = lista.map((i, k) => ({ i, k })).filter(({ i }) => String(i.especificacao || "").trim());
    const casas = servico ? 100 : 1e6;
    const juntado = {
        ...primeiro,
        grupo: grupos.length === 1 ? grupos[0] : 0,
        grupo_nome: grupos.length === 1 ? (lista.find((i) => Number(i.grupo) === grupos[0]) || {}).grupo_nome || "" : "",
        especificacao: especs.length <= 1 ? (especs[0] ? especs[0].i.especificacao : "")
            : especs.map(({ i, k }) => (/^Solicitaç(ão|ões) /.test(i.especificacao) ? i.especificacao : `Solicitação ${origem(i, k)}: ${String(i.especificacao).trim()}`)).join("\n\n"),
        quantidade: Math.round(lista.reduce((t, i) => t + (Number(i.quantidade) || 0), 0) * casas) / casas,
        data_previsao: datas[0] || "",
        solicitacoes: [...new Set(lista.flatMap((i) => i.solicitacoes || []))],
        solicitacoes_info: lista.flatMap((i) => i.solicitacoes_info || []),
        anexos: lista.flatMap((i) => i.anexos || []),
        _marcado: false,
    };
    // O primeiro já gravado (com id) mantém as ofertas e os anexos; os outros gravados são retirados ao salvar
    juntado.id = (lista.find((i) => i.id) || {}).id;
    const fora = new Set(indices);
    semCadastro = semCadastro.filter((_, n) => !fora.has(n) || n === indices[0]);
    semCadastro[semCadastro.indexOf(primeiro)] = juntado;
    return unidades.length > 1 ? `As unidades eram diferentes (${unidades.join(", ")}): confira a quantidade, que foi somada na unidade ${primeiro.unidade}.` : "";
}

/** "Juntar marcados" (botão). */
async function juntarMarcados() {
    lerSemCadastroDaTela();
    const indices = semCadastro.map((i, n) => (i._marcado ? n : -1)).filter((n) => n >= 0);
    if (indices.length < 2) { Swal.fire({ icon: "info", title: "Marque dois ou mais itens", text: "Marque os itens iguais (a caixa ao lado do nome) e use \"Juntar marcados\".", confirmButtonColor: "#758da6" }); return; }
    if (new Set(indices.map((n) => semCadastro[n].tipo)).size > 1) { Swal.fire({ icon: "warning", title: "Tipos diferentes", text: "Junte só produtos com produtos ou serviços com serviços.", confirmButtonColor: "#758da6" }); return; }
    const gravados = indices.slice(1).filter((n) => semCadastro[n].id).length;
    const r = await Swal.fire({
        icon: "question", title: `Juntar ${indices.length} itens num só?`, confirmButtonColor: "#375265",
        html: `<p class="text-left">Fica um item com a descrição de "${escapar(semCadastro[indices[0]].descricao)}", as quantidades somadas e todas as solicitações.</p>${gravados ? '<p class="text-left small text-warning mb-0">As ofertas e os anexos dos outros itens já gravados são apagados ao salvar.</p>' : ""}`,
        showCancelButton: true, confirmButtonText: "Juntar", cancelButtonText: "Voltar",
    });
    if (!r.isConfirmed) return;
    const aviso = juntarIndices(indices);
    alterado = true;
    desenharSemCadastro();
    if (aviso) Swal.fire({ icon: "info", title: "Itens juntados", text: aviso, confirmButtonColor: "#758da6" });
}

/** Depois de trazer solicitações: junta as novas iguais (mesmo tipo e descrição) se o usuário quiser. */
async function oferecerJuntar(novos) {
    const grupos = new Map();
    for (const n of novos) {
        const k = `${semCadastro[n].tipo}|${normalizar(semCadastro[n].descricao)}`;
        grupos.set(k, [...(grupos.get(k) || []), n]);
    }
    const repetidos = [...grupos.values()].filter((g) => g.length > 1);
    if (!repetidos.length) return;
    const r = await Swal.fire({
        icon: "question", title: "Juntar as solicitações iguais?", confirmButtonColor: "#375265",
        html: `<p class="text-left">Estas solicitações sem cadastro têm a mesma descrição:</p><ul class="text-left small">${repetidos.map((g) => `<li><b>${escapar(semCadastro[g[0]].descricao)}</b>: ${g.map((n) => semCadastro[n].solicitacoes.map((c) => `${prefixoSolic(semCadastro[n].tipo)}-${c}`).join(", ")).join(", ")}</li>`).join("")}</ul>
            <p class="text-left small text-muted mb-0">Juntas, viram um item só com as quantidades somadas (o fornecedor cota uma vez).</p>`,
        showCancelButton: true, confirmButtonText: "Juntar", cancelButtonText: "Deixar separadas",
    });
    if (!r.isConfirmed) return;
    // Do último grupo para o primeiro, para os índices continuarem valendo
    const avisos = [];
    for (const g of repetidos.sort((a, b) => b[0] - a[0])) { const a = juntarIndices(g); if (a) avisos.push(a); }
    desenharSemCadastro();
    if (avisos.length) Swal.fire({ icon: "info", title: "Solicitações juntadas", html: avisos.map(escapar).join("<br>"), confirmButtonColor: "#758da6" });
}

function lerSemCadastroDaTela() {
    semCadastro.forEach((i, n) => {
        const $c = $(`#lista_sem_cadastro .item-cotacao[data-sc="${n}"]`);
        if (!$c.length) return;
        i._marcado = $c.find(".sc-marcar").is(":checked");
    });
}

function adicionarSemCadastro(tipo) {
    lerSemCadastroDaTela();
    semCadastro.push({ tipo, descricao: "", unidade: tipo === "S" ? "UN" : "UN", grupo: 0, grupo_nome: "", especificacao: "", quantidade: 1, data_previsao: "", solicitacoes: [], solicitacoes_info: [], anexos: [] });
    alterado = true;
    desenharSemCadastro();
    $(`#sc_descricao_${semCadastro.length - 1}`).trigger("focus");
}

// ---------- Fornecedores ----------

const SELOS_RESPOSTA = { C: "success", D: "danger", N: "light border", E: "info", V: "info", R: "warning", X: "secondary" };

function cartaoFornecedor(f, n) {
    const leitura = modo === "view";
    const local = [f.cidade, f.uf].filter(Boolean).join("/");
    const cel = digitos(f.celular);
    const contatos = [
        textoValido(f.email) ? `<div><i class="fas fa-envelope fa-fw mr-1"></i>${escapar(f.email)}</div>` : '<div class="text-muted"><i class="fas fa-envelope fa-fw mr-1"></i>sem e-mail no cadastro</div>',
        cel.length >= 10 ? `<div><i class="fab fa-whatsapp fa-fw mr-1"></i>${escapar(f.celular)}</div>` : (digitos(f.telefone).length >= 10 ? `<div><i class="fas fa-phone fa-fw mr-1"></i>${escapar(f.telefone)}</div>` : ""),
    ].join("");
    const r = f.resposta || {};
    let selo = "";
    let detalhe = "";
    let acoes = "";
    if (leitura) {
        selo = f.orcamento
            ? `<a href="${urlBase()}/purchase/purchase_quotes/view/${f.orcamento}" class="badge badge-primary">Orçamento ${f.orcamento}</a>`
            : `<span class="badge badge-${SELOS_RESPOSTA[r.situacao] || "light border"}">${escapar(r.situacao_nome || "Aguardando resposta")}</span>`;
        const quem = r.respondido_por === "C" ? `digitada por ${escapar(r.respondido_usuario_nome || "comprador")}` : (r.respondido_por === "F" ? "pelo fornecedor" : "");
        detalhe = r.respondido_em ? `<div class="grid-subtitulo">${r.situacao === "D" ? "Recusou" : "Respondida"} em ${dataHoraBr(r.respondido_em)}${quem ? ` · ${quem}` : ""}${r.situacao === "D" && r.motivo_recusa ? ` · ${escapar(r.motivo_recusa)}` : ""}</div>` : "";
        const resumo = cotacao.mapa.fornecedores.find((x) => Number(x.fornecedor) === f.fornecedor) || {};
        if (resumo.itens_cotados) detalhe += `<div class="grid-subtitulo">${resumo.itens_cotados} de ${cotacao.mapa.itens.length} itens cotados · ${moeda(resumo.total_cotado)}</div>`;
        const podeDigitar = cotacao.situacao === "EA" && !f.orcamento;
        acoes = podeDigitar
            ? `<button type="button" class="btn btn-sm btn-outline-primary fc-digitar" data-fornecedor="${f.fornecedor}" ${avisoPermissao("respostas") ? `data-sem-permissao="${escapar(avisoPermissao("respostas"))}"` : ""}><i class="fas fa-keyboard mr-1"></i>${f.respondeu ? "Ver/alterar preços" : "Digitar preços"}</button>`
            : (f.respondeu ? `<button type="button" class="btn btn-sm btn-light border fc-ver" data-fornecedor="${f.fornecedor}"><i class="fas fa-eye mr-1"></i>Ver resposta</button>` : "");
    } else {
        acoes = f.orcamento
            ? `<span class="small text-muted">Já tem o orçamento ${f.orcamento}: não pode sair da cotação.</span>`
            : `<button type="button" class="btn btn-sm btn-light border fc-remover" data-indice="${n}"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>`;
    }
    return `<div class="fornecedor-cotacao" data-fornecedor="${f.fornecedor}">
        <div class="d-flex justify-content-between" style="gap:.5rem"><div class="grid-titulo">${escapar(f.nome)}</div><div>${selo}</div></div>
        <div class="grid-subtitulo">${[f.fornecedor, escapar(local)].filter(Boolean).join(" · ")}</div>
        <div class="fc-contato">${contatos}</div>
        ${detalhe}
        <div class="cotacao-link-acoes" data-fornecedor="${f.fornecedor}">${leitura ? htmlLink(cotacao, f) : ""}</div>
        <div class="fc-acoes">${acoes}</div>
    </div>`;
}

function desenharFornecedores() {
    $("#fornecedores_vazio").toggleClass("d-none", fornecedores.length > 0);
    const respondidos = fornecedores.filter((f) => f.respondeu).length;
    $("#resumo_fornecedores").text(fornecedores.length ? `· ${fornecedores.length}${modo === "view" ? ` · ${respondidos} ${respondidos === 1 ? "respondeu" : "responderam"}` : ""}` : "");
    $("#lista_fornecedores").html(fornecedores.map(cartaoFornecedor).join(""));
}

function nomeFornecedor(r) {
    return textoValido(r.nome_fantasia) || textoValido(r.razao_social) || textoValido(r.nome) || `Fornecedor ${r.codigo || r.fornecedor}`;
}

function incluirFornecedor(r) {
    const codigo = Number(r.codigo ?? r.fornecedor);
    if (fornecedores.some((f) => f.fornecedor === codigo)) return false;
    fornecedores.push({ fornecedor: codigo, nome: nomeFornecedor(r), cidade: r.cidade || "", uf: r.estado || r.uf || "", email: r.email || "", celular: r.celular || "", telefone: r.telefone || "" });
    alterado = true;
    return true;
}

function buscarFornecedor() {
    // Busca de fornecedor única do projeto (helpers/buscas/fornecedor.js), com o e-mail (a cotação vai por e-mail) e se já está na cotação
    abrirBusca({
        ...configBuscaFornecedor({
            titulo: "Adicionar fornecedor",
            extras: (r) => [
                { icone: "fa-envelope", texto: r.email },
                { icone: "fa-check", texto: fornecedores.some((f) => f.fornecedor === Number(r.codigo)) ? "Já está na cotação" : "" },
            ],
        }),
        aoSelecionar: (r) => {
            if (!incluirFornecedor(r)) { toastr["info"]("Este fornecedor já está na cotação."); return; }
            desenharFornecedores();
        },
    });
}

const moedaTexto = (v) => `R$ ${(parseFloat(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

/**
 * Uma linha por produto da cotação que o fornecedor já vendeu: "Produto — 12 PR a R$ 16,75 em 15/09/2026 (NF 53657)".
 * Sem nota de compra visível, vale o que está no cadastro do produto ("do cadastro"). Sem 009.11, cadeado no lugar do preço.
 */
function ultimasComprasHtml(lista, custoBloqueado) {
    if (!lista.length) return "";
    const nomes = new Map(itens.map((i) => [Number(i.produto), i.nome || ""]));
    const linhas = lista.map((u) => {
        const nome = escapar(nomes.get(Number(u.produto)) || `Produto ${u.produto}`);
        const qtd = u.quantidade ? `${qtdTexto(u.quantidade)}${u.unidade ? " " + escapar(u.unidade) : ""} ` : "";
        const preco = u.unitario !== null && u.unitario !== undefined
            ? `a ${moedaTexto(u.unitario)}${u.unidade && !u.quantidade ? "/" + escapar(u.unidade) : ""}`
            : custoBloqueado ? '<a href="#" class="sug-custo-bloqueado text-muted" title="Sem permissão para ver custos"><i class="fas fa-lock"></i></a>' : "";
        const quando = u.data ? `em ${dataBr(u.data)}` : "";
        const origem = u.origem === "nota" ? (u.nota ? `(NF ${u.nota})` : "") : "(do cadastro)";
        return `<li>${nome} — ${[qtd + preco, quando, origem].map((t) => t.trim()).filter(Boolean).join(" ")}</li>`;
    });
    return `<span class="d-block small mt-1"><span class="text-muted">Última compra:</span><ul class="mb-0 pl-3">${linhas.join("")}</ul></span>`;
}

/**
 * Serviços que o fornecedor já prestou (fornecedores do serviço, gravado pela entrada da nota do desktop): o último custo
 * aparece só como referência (não preenche o preço da cotação); sem 009.11, cadeado.
 */
function ultimosServicosHtml(lista, custoBloqueado) {
    if (!lista.length) return "";
    const nomes = new Map(servicos.map((s) => [Number(s.servico), s.nome || ""]));
    const linhas = lista.map((u) => {
        const preco = u.unitario !== null && u.unitario !== undefined ? `último preço ${moedaTexto(u.unitario)}`
            : custoBloqueado ? '<a href="#" class="sug-custo-bloqueado text-muted" title="Sem permissão para ver custos"><i class="fas fa-lock"></i></a>' : "";
        return `<li>${escapar(nomes.get(Number(u.servico)) || `Serviço ${u.servico}`)} — ${[preco, u.data ? `em ${dataBr(u.data)}` : ""].filter(Boolean).join(" ")}</li>`;
    });
    return `<span class="d-block small mt-1"><span class="text-muted">Já prestou:</span><ul class="mb-0 pl-3">${linhas.join("")}</ul></span>`;
}

/** Fornecedores ativos que já venderam os produtos ou prestaram os serviços da cotação (os que cobrem mais itens primeiro). */
async function sugerirFornecedores() {
    if (!itens.length && !servicos.length) {
        Swal.fire({ icon: "info", title: "Inclua os produtos ou serviços antes", text: "A sugestão usa os produtos e os serviços da cotação.", confirmButtonColor: "#758da6" });
        return;
    }
    const $m = janela("Fornecedores que já venderam ou prestaram estes itens", "Pelos fornecedores do produto/serviço e pelas compras dos últimos 2 anos", "modal-lg");
    const excluir = fornecedores.map((f) => f.fornecedor).join(",");
    // Produtos e serviços em consultas separadas (a de serviços usa os fornecedores do serviço); juntadas por fornecedor
    const [rp, rs] = await Promise.all([
        itens.length ? api_requisicao("GET", `/cotacoes_compra/sugestao_fornecedores?produtos=${itens.map((i) => i.produto).join(",")}&excluir=${excluir}`) : Promise.resolve({ ok: true, dados: { data: [] } }),
        servicos.length ? api_requisicao("GET", `/cotacoes_compra/sugestao_fornecedores?servicos=${servicos.map((s) => s.servico).join(",")}&excluir=${excluir}`) : Promise.resolve({ ok: true, dados: { data: [] } }),
    ]);
    const falha = [rp, rs].find((x) => !x.ok);
    if (falha) { $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${escapar(falha.mensagem || "Não foi possível consultar.")}</div>`); return; }
    const r = { dados: { custo_bloqueado: rp.dados.custo_bloqueado || rs.dados.custo_bloqueado, aviso_custo: rp.dados.aviso_custo || rs.dados.aviso_custo } };
    const porFornecedor = new Map();
    for (const s of rp.dados.data) porFornecedor.set(Number(s.fornecedor), { ...s, servicos: 0, ultimos_servicos: [] });
    for (const s of rs.dados.data) {
        const atual = porFornecedor.get(Number(s.fornecedor));
        if (atual) Object.assign(atual, { servicos: s.servicos, ultimos_servicos: s.ultimos_servicos || [], ultima_compra: [atual.ultima_compra, s.ultima_compra].filter(Boolean).sort().pop() || null });
        else porFornecedor.set(Number(s.fornecedor), { ...s, produtos: 0, ultimas_compras: [] });
    }
    const sugestoes = [...porFornecedor.values()].sort((a, b) => (b.produtos + b.servicos) - (a.produtos + a.servicos));
    if (!sugestoes.length) { $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhum outro fornecedor vendeu estes produtos ou prestou estes serviços. Use "Adicionar fornecedor".</p>'); return; }
    const cobertura = (s) => [
        itens.length ? `${s.produtos} de ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "",
        servicos.length ? `${s.servicos} de ${servicos.length} ${servicos.length === 1 ? "serviço" : "serviços"}` : "",
    ].filter(Boolean).join(" · ");
    $m.find(".modal-body").html(sugestoes.map((s) => `<label class="border rounded p-2 mb-2 d-flex" style="gap:.6rem;cursor:pointer">
        <input type="checkbox" class="sug-item mt-1" value="${s.fornecedor}">
        <span class="flex-grow-1"><span class="grid-titulo" style="font-size:inherit">${escapar(s.nome)}</span>
            <span class="d-block grid-subtitulo">${cobertura(s)}${s.ultima_compra ? ` · última compra ${dataBr(s.ultima_compra)}` : ""}${s.cidade ? ` · ${escapar([s.cidade, s.uf].filter(Boolean).join("/"))}` : ""}</span>
            <span class="d-block small text-muted">${[s.email, s.celular].filter(textoValido).map(escapar).join(" · ") || "sem e-mail e celular no cadastro"}</span>
            ${ultimasComprasHtml(s.ultimas_compras || [], r.dados.custo_bloqueado)}${ultimosServicosHtml(s.ultimos_servicos || [], r.dados.custo_bloqueado)}</span></label>`).join(""));
    // Preço sem 009.11: o cadeado mostra o caminho da liberação (sem marcar o fornecedor)
    $m.on("click", ".sug-custo-bloqueado", (e) => {
        e.preventDefault();
        e.stopPropagation();
        Swal.fire({ icon: "warning", title: "Acesso Negado", html: r.dados.aviso_custo || "Você não tem permissão para ver os custos dos produtos.", confirmButtonColor: "#758da6" });
    });
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="sug_adicionar"><i class="fas fa-plus mr-1"></i>Adicionar marcados</button>');
    $m.on("click", "#sug_adicionar", () => {
        const marcados = new Set($m.find(".sug-item:checked").map((_, e) => Number(e.value)).get());
        sugestoes.filter((s) => marcados.has(Number(s.fornecedor))).forEach((s) => incluirFornecedor({ ...s, codigo: s.fornecedor }));
        desenharFornecedores();
        $m.modal("hide");
    });
}

// ---------- Visualização: mapa, respostas e ações ----------

function desenharMapaTela() {
    if (modo !== "view") return;
    const editavel = cotacao.situacao === "EA" && !avisoPermissao("vencedores");
    $("#mapa_conteudo").html(desenharMapa(cotacao, { editavel }));
    $("#resumo_mapa").text(cotacao.mapa.itens.length && cotacao.fornecedores.length ? resumoMapa(cotacao) : "");
    $("#acoes_mapa").toggleClass("d-none", cotacao.situacao !== "EA");
}

async function gravarVencedores(vencedores) {
    if (avisoPermissao("vencedores")) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("vencedores"), confirmButtonColor: "#758da6" });
        return;
    }
    const r = await api_requisicao("PUT", `/cotacoes_compra/${cotacao.codigo}/vencedores`, { vencedores });
    if (!r.ok) await avisar(r, "Não foi possível escolher");
    await recarregar();
}

function ligarVisualizacao() {
    // Item do mapa: produto ({ produto }) ou serviço ({ servico }), pelos atributos data-tipo e data-codigo
    const itemDe = (el) => {
        const tipo = $(el).data("tipo");
        const codigo = Number($(el).data("codigo"));
        return tipo === "N" ? { sem_cadastro: codigo } : (tipo === "S" ? { servico: codigo } : { produto: codigo });
    };
    $("#mapa_conteudo").on("change", ".mc-radio", function () {
        gravarVencedores([{ ...itemDe(this), fornecedor: Number($(this).data("fornecedor")) }]);
    });
    $("#mapa_conteudo").on("click", ".mc-limpar", function (e) {
        e.preventDefault();
        gravarVencedores([{ ...itemDe(this), fornecedor: null }]);
    });
    $("#mapa_conteudo").on("click", ".mc-todos", function (e) {
        e.preventDefault();
        const fornecedor = Number($(this).data("fornecedor"));
        const lista = cotacao.mapa.itens.filter((i) => i.ofertas[fornecedor] && i.ofertas[fornecedor].cotado)
            .map((i) => (i.sem_cadastro ? { sem_cadastro: i.sem_cadastro, fornecedor } : (i.tipo === "S" ? { servico: i.servico, fornecedor } : { produto: i.produto, fornecedor })));
        gravarVencedores(lista);
    });
    $("#btn_marcar_menores").on("click", async () => {
        if (avisoPermissao("vencedores")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("vencedores"), confirmButtonColor: "#758da6" }); return; }
        const r = await api_requisicao("POST", `/cotacoes_compra/${cotacao.codigo}/marcar_menores`, {});
        if (!r.ok) await avisar(r, "Não foi possível marcar os menores preços");
        else toastr["success"](r.mensagem, "Sucesso");
        await recarregar();
    });
    $("#btn_gerar_orcamentos").on("click", () => {
        if (avisoPermissao("gerar")) { Swal.fire({ icon: "error", title: "Acesso Negado", html: avisoPermissao("gerar"), confirmButtonColor: "#758da6" }); return; }
        gerarOrcamentos(cotacao.codigo);
    });
    $("#lista_fornecedores").on("click", ".fc-digitar:not([data-sem-permissao]), .fc-ver", function () {
        const somenteVer = $(this).hasClass("fc-ver");
        if (somenteVer) return mostrarResposta(Number($(this).data("fornecedor")));
        abrirGradeRespostas(cotacao, $(this).data("fornecedor"), recarregar);
    });
    ligarAcoesCotacao({ alterou: () => recarregar(), excluiu: () => { location.href = `${urlBase()}/purchase/quotations`; } });
    ligarLinks({ obterCotacao: () => cotacao, recarregar });
    ligarItensSemCadastro({ obterCotacao: () => cotacao, recarregar });
}

/** Resposta de um fornecedor sem edição (cotação fechada ou com orçamento gerado). */
function mostrarResposta(codigo) {
    const f = cotacao.fornecedores.find((x) => x.fornecedor === codigo);
    const r = f.resposta;
    const ofertas = cotacao.ofertas.filter((o) => o.fornecedor === codigo);
    const $m = janela(`Resposta de ${escapar(f.nome)}`, `Cotação ${cotacao.codigo}`, "modal-lg");
    const linha = (rot, val) => (val ? `<div class="pd-linha"><span>${rot}</span><span>${val}</span></div>` : "");
    $m.find(".modal-body").html(`
        ${linha("Quem respondeu", escapar(r.contato_nome))}${linha("Telefone", escapar(r.contato_telefone))}${linha("E-mail", escapar(r.contato_email))}${linha("Prazos de pagamento", r.prazos_dias ? `${escapar(r.prazos_dias)} dias` : "")}
        ${linha("Condição", escapar(r.condicao_pagamento))}${linha("Frete", r.tipo_frete ? `${r.tipo_frete === "C" ? "CIF" : "FOB"}${r.valor_frete ? ` · ${moeda(r.valor_frete)}` : ""}` : "")}
        ${linha("Validade", dataBr(r.validade_proposta))}${linha("Prazo de entrega", r.prazo_entrega_dias ? `${r.prazo_entrega_dias} dias` : "")}${linha("Observação", escapar(r.observacao))}
        <div class="table-responsive mt-2"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Item</th><th class="text-right">Preço</th><th class="text-right">IPI</th><th>Marca</th></tr></thead><tbody>
        ${cotacao.itens.map((i) => { const o = ofertas.find((x) => x.tipo !== "S" && !x.sem_cadastro && x.produto === i.produto) || {}; return `<tr><td>${escapar(i.nome || i.descricao)}</td>
            <td class="text-right">${o.disponivel === "N" ? "não tem" : (o.preco ? moeda(o.preco) : "—")}</td><td class="text-right">${o.perc_ipi ? `${o.perc_ipi}%` : ""}</td><td>${escapar(o.marca || "")}</td></tr>`; }).join("")}
        ${(cotacao.itens_sem_cadastro || []).filter((i) => i.situacao === "A").map((i) => { const o = ofertas.find((x) => x.sem_cadastro === i.id) || {}; return `<tr><td>${escapar(i.descricao)} <span class="badge badge-warning">sem cadastro</span>${[o.modelo ? `modelo ${escapar(o.modelo)}` : "", o.descricao_oferta ? escapar(o.descricao_oferta) : ""].filter(Boolean).map((t) => `<div class="grid-subtitulo">${t}</div>`).join("")}</td>
            <td class="text-right">${o.disponivel === "N" ? "não tem" : (o.preco ? moeda(o.preco) : "—")}</td><td class="text-right">${o.perc_ipi ? `${o.perc_ipi}%` : ""}</td><td>${escapar(o.marca || "")}</td></tr>`; }).join("")}
        ${(cotacao.servicos || []).map((s) => { const o = ofertas.find((x) => x.tipo === "S" && !x.sem_cadastro && x.servico === s.servico) || {}; return `<tr><td>${escapar(s.descricao)} <span class="badge badge-light border">serviço</span>${o.prazo_entrega_dias ? `<div class="grid-subtitulo">execução em ${o.prazo_entrega_dias} dias</div>` : ""}</td>
            <td class="text-right">${o.disponivel === "N" ? "não faz" : (o.preco ? moeda(o.preco) : "—")}</td><td></td><td>${escapar(o.observacao || "")}</td></tr>`; }).join("")}
        </tbody></table></div>`);
}

function desenharCabecalhoVisualizacao() {
    const [nome, cor] = SITUACOES[cotacao.situacao] || [cotacao.situacao_nome, "secondary"];
    $("#selos_cotacao").html(`<span class="badge badge-${cor} p-2">${escapar(nome)}</span>`);
    $("#cotacao_subtitulo").text([cotacao.empresa || "Sem empresa", cotacao.comprador_nome ? `comprador ${cotacao.comprador_nome}` : "", cotacao.data_cadastro ? `cadastrada em ${dataBr(cotacao.data_cadastro)}` : ""].filter(Boolean).join(" · "));
    const avisos = [];
    if (cotacao.situacao === "RE") avisos.push(`<i class="fas fa-ban mr-1"></i>Cancelada${cotacao.cancelada_em ? ` em ${dataHoraBr(cotacao.cancelada_em)}` : ""}${cotacao.cancelada_por_nome ? ` por ${escapar(cotacao.cancelada_por_nome)}` : ""}${cotacao.motivo_cancelamento ? `: ${escapar(cotacao.motivo_cancelamento)}` : ""}. Use <b>Mais ações &gt; Reabrir</b> para voltar a usá-la.`);
    if (cotacao.situacao === "AP") avisos.push('<i class="fas fa-check-circle mr-1 text-success"></i>Aprovada: os orçamentos foram gerados. Para mudar preços ou escolhas, use <b>Mais ações &gt; Reabrir</b>.');
    if (cotacao.orcamentos.length) avisos.push(`Orçamentos gerados: ${cotacao.orcamentos.map((o) => `<a href="${urlBase()}/purchase/purchase_quotes/view/${o.codigo}">${o.codigo}</a> (${escapar(o.nome)})`).join(", ")}.`);
    if (cotacao.pendentes_cadastro && cotacao.situacao === "EA") avisos.push(`<i class="fas fa-exclamation-triangle mr-1 text-warning"></i>${cotacao.pendentes_cadastro === 1 ? "1 item sem cadastro precisa" : `${cotacao.pendentes_cadastro} itens sem cadastro precisam`} ser cadastrado(s) ou associado(s) antes de gerar o orçamento do fornecedor escolhido. <a href="#itens_sem_cadastro" class="ir-sem-cadastro" style="color:inherit;text-decoration:underline">Ver os itens sem cadastro</a>.`);
    if (!cotacao.filial) avisos.push('<i class="fas fa-exclamation-triangle mr-1 text-warning"></i>Cotação sem empresa (feita no SAX desktop): escolha a empresa em <b>Editar</b> antes de gerar orçamentos.');
    $("#aviso_situacao").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
    $("#btn_editar").toggleClass("d-none", cotacao.situacao !== "EA");
    $("#menu_mais_acoes").html(itensMenu({ ...cotacao, orcamentos: cotacao.orcamentos.length }));
    // Serviço que saiu do cadastro de solicitações ou solicitação que já não está ligada (o desktop regravou a cotação)
    const soltas = (cotacao.servicos || []).flatMap((s) => (s.solicitacoes_info || []).filter((x) => x.excluida || (x.situacao === "W" && !x.ligada)).map((x) => x.numero));
    if (soltas.length) avisos.push(`<i class="fas fa-exclamation-triangle mr-1 text-warning"></i>As solicitações de serviço ${soltas.map(escapar).join(", ")} não estão mais ligadas a esta cotação. Em <b>Editar</b>, salve de novo para religá-las.`);
    $("#aviso_situacao").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
}

// ---------- Carregar e preencher ----------

function preencher(c) {
    $("#filial").val(c.filial || "");
    preencherSetores(c.setor_codigo || "");
    campoBusca("comprador", { valor: c.comprador_codigo || "", texto: c.comprador_codigo ? `${c.comprador_codigo} - ${c.comprador_nome || ""}` : "" });
    campoBusca("centro_custo", { valor: c.centro_custo_codigo || "", texto: c.centro_custo_codigo ? `${c.centro_custo_codigo} - ${c.centro_custo_nome || ""}` : "" });
    $("#prazo_resposta").val(c.prazo_resposta ? String(c.prazo_resposta).replace(" ", "T").slice(0, 16) : "");
    $("#mensagem_fornecedor").val(c.mensagem_fornecedor || "");
    $("#observacoes").val(c.observacoes || "");
    itens = c.itens.map((i) => ({ ...i, nome: i.descricao }));
    servicos = (c.servicos || []).map((s) => ({ ...s, nome: s.descricao, solicitacoes: [...(s.solicitacoes || [])], solicitacoes_info: [...(s.solicitacoes_info || [])] }));
    fornecedores = c.fornecedores.map((f) => ({ ...f }));
    // Só os abertos entram na edição (os já cadastrados são itens normais da cotação)
    semCadastro = (c.itens_sem_cadastro || []).filter((i) => i.situacao === "A").map((i) => ({
        ...i, grupo_nome: i.grupo ? `${i.grupo} - ${i.grupo_nome || ""}` : "", solicitacoes: [...(i.solicitacoes || [])].map(Number), solicitacoes_info: [...(i.solicitacoes_info || [])], anexos: [...(i.anexos || [])],
    }));
}

async function recarregar() {
    const id = $("#id").val();
    const r = await api_requisicao("GET", `/cotacoes_compra/${encodeURIComponent(id)}`);
    if (!r.ok) {
        await avisar(r, "Não foi possível abrir a cotação");
        if (r.status === 404 || r.status === 403) location.href = `${urlBase()}/purchase/quotations`;
        return false;
    }
    cotacao = r.dados;
    regras = cotacao.regras || regras;
    preencher(cotacao);
    if (modo === "view") {
        desenharCabecalhoVisualizacao();
        desenharMapaTela();
    }
    desenharItens();
    desenharServicos();
    desenharSemCadastro();
    desenharFornecedores();
    alterado = false;
    return true;
}

// ---------- Gravar ----------

function validar() {
    const erros = [];
    let primeiro = null;
    const marcar = (seletor, msg) => { erros.push(msg); $(seletor).addClass("is-invalid"); if (!primeiro) primeiro = seletor; };
    $(".is-invalid").removeClass("is-invalid");
    if (!$("#filial").val()) marcar("#filial", "Empresa");
    if (!$("#comprador_id").val()) marcar("#comprador-texto", "Comprador");
    if (!$("#prazo_resposta").val()) marcar("#prazo_resposta", "Prazo para resposta");
    if (!$("#setor").val()) marcar("#setor", "Setor de estoque");
    if (!itens.length && !servicos.length && !semCadastro.length) erros.push("Ao menos um produto ou um serviço");
    semCadastro.forEach((i, n) => {
        const r = `Item sem cadastro ${n + 1}`;
        if (!String(i.descricao || "").trim()) marcar(`#sc_descricao_${n}`, `${r}: descrição`);
        if (!String(i.unidade || "").trim()) marcar(`#sc_unidade_${n}`, `${r}: unidade`);
        if (!(Number(i.quantidade) > 0)) marcar(`#sc_quantidade_${n}`, `${r}: quantidade maior que zero`);
    });
    itens.forEach((i, n) => { if (!(Number(i.quantidade) > 0)) marcar(`#item_quantidade_${n}`, `Quantidade de ${i.nome}`); });
    servicos.forEach((s, n) => { if (!(Number(s.quantidade) > 0)) marcar(`#servico_quantidade_${n}`, `Quantidade de ${s.nome}`); });
    if (erros.length) {
        Swal.fire({ icon: "warning", title: "Preencha os campos obrigatórios", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>`, confirmButtonColor: "#758da6" })
            .then(() => { if (primeiro) $(primeiro).trigger("focus"); });
        return false;
    }
    return true;
}

async function salvar() {
    if (!validar()) return;
    const corpo = {
        filial: Number($("#filial").val()), comprador: Number($("#comprador_id").val()), setor: Number($("#setor").val()),
        centro_custo: Number($("#centro_custo_id").val()) || 0, prazo_resposta: $("#prazo_resposta").val(),
        mensagem_fornecedor: $("#mensagem_fornecedor").val().trim(), observacoes: $("#observacoes").val().trim(),
        itens: itens.map((i) => ({ produto: i.produto, quantidade: i.quantidade, data_previsao: i.data_previsao || "", solicitacao: i.solicitacao || 0 })),
        servicos: servicos.map((s) => ({
            servico: s.servico, quantidade: s.quantidade, unidade: (s.unidade || "").trim(), escopo: (s.escopo || "").trim(), local_execucao: (s.local_execucao || "").trim(),
            data_desejada: s.data_desejada || "", solicitacoes: s.solicitacoes || [],
        })),
        fornecedores: fornecedores.map((f) => ({ fornecedor: f.fornecedor })),
        // Itens sem cadastro abertos: com id os já gravados (mantêm ofertas e anexos); o que não vier é retirado
        itens_sem_cadastro: semCadastro.map((i) => ({
            ...(i.id ? { id: i.id } : {}), tipo: i.tipo, descricao: String(i.descricao || "").trim(), unidade: String(i.unidade || "").trim(), grupo: Number(i.grupo) || 0,
            especificacao: String(i.especificacao || "").trim(), quantidade: Number(i.quantidade) || 0, data_previsao: i.data_previsao || "",
            solicitacoes: (i.solicitacoes || []).map((c) => `${prefixoSolic(i.tipo)}-${c}`),
        })),
    };
    if (!corpo.fornecedores.length) {
        const r = await Swal.fire({ icon: "question", title: "Sem fornecedores", text: "A cotação ainda não tem fornecedores. Salvar assim mesmo e incluir depois?", showCancelButton: true, confirmButtonText: "Salvar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!r.isConfirmed) return;
    }
    const id = $("#id").val();
    const r = await api_requisicao(id ? "PUT" : "POST", id ? `/cotacoes_compra/${id}` : "/cotacoes_compra/", corpo);
    if (!r.ok) { await avisar(r, "Não foi possível salvar a cotação"); return; }
    alterado = false;
    toastr["success"](r.mensagem || "Cotação salva.", "Sucesso");
    location.href = `${urlBase()}/purchase/quotations/view/${r.dados.codigo || id}`;
}

// ---------- Início ----------

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        await carregarListas();
        const leitura = modo === "view";
        if (modo === "create") {
            const p = await api_get("/cotacoes_compra/padroes", {}).catch(() => null);
            if (p) {
                regras = p.regras || regras;
                if (p.filial) $("#filial").val(p.filial);
                preencherSetores(p.setor_codigo || "");
                if (p.comprador_codigo) campoBusca("comprador", { valor: p.comprador_codigo, texto: `${p.comprador_codigo} - ${p.comprador_nome}` });
                if (p.centro_custo_codigo) campoBusca("centro_custo", { valor: p.centro_custo_codigo, texto: `${p.centro_custo_codigo} - ${p.centro_custo_nome}` });
                if (p.prazo_resposta) $("#prazo_resposta").val(String(p.prazo_resposta).replace(" ", "T").slice(0, 16));
            }
            desenharItens();
            desenharServicos();
            desenharSemCadastro();
            desenharFornecedores();
            await receberSolicitacoes();
        } else {
            if (!(await recarregar())) return;
            if (modo === "edit" && cotacao.situacao !== "EA") {
                await Swal.fire({ icon: "info", title: "Cotação não está em aberto", text: "Reabra a cotação para alterá-la.", confirmButtonColor: "#758da6" });
                location.href = `${urlBase()}/purchase/quotations/view/${cotacao.codigo}`;
                return;
            }
            if ($("#secao_historico").length) iniciarHistorico({ tabela: "cad_cota", registroId: cotacao.codigo });
        }

        if (leitura) {
            ligarVisualizacao();
            if (["#mapa", "#fornecedores", "#itens_sem_cadastro"].includes(location.hash)) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "smooth" }), 300);
            return;
        }

        $("#filial").on("change", () => { alterado = true; preencherSetores(); });
        $("#comprador-buscar, #comprador-texto").on("click", BUSCAS.comprador);
        $("#centro_custo-buscar, #centro_custo-texto").on("click", BUSCAS.centro_custo);
        $("#comprador-texto, #centro_custo-texto").on("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(this).trigger("click"); } });
        $("#setor, #prazo_resposta, #mensagem_fornecedor, #observacoes").on("change input", () => { alterado = true; });
        $("#btn_adicionar_item").on("click", buscarProduto);
        $("#btn_adicionar_servico").on("click", adicionarServico);
        $("#lista_servicos").on("click", ".servico-remover", function () {
            servicos.splice(Number($(this).closest(".item-cotacao").data("servico")), 1);
            alterado = true;
            desenharServicos();
        });
        $("#lista_servicos").on("change", ".servico-campo", function () {
            const s = servicos[Number($(this).closest(".item-cotacao").data("servico"))];
            const campo = $(this).data("campo");
            if (campo === "quantidade") {
                s.quantidade = Math.round(numeroDigitado($(this).val()) * 100) / 100;
                $(this).val(qtdServico(s.quantidade));
            } else {
                s[campo] = $(this).val();
                if (campo === "escopo") delete s._escopoUnico;
            }
            alterado = true;
        });
        $("#btn_solicitacoes").on("click", trazerSolicitacoes);
        $("#btn_adicionar_sc_produto").on("click", () => adicionarSemCadastro("P"));
        $("#btn_adicionar_sc_servico").on("click", () => adicionarSemCadastro("S"));
        $("#btn_juntar_sc").on("click", juntarMarcados);
        const $sc = $("#lista_sem_cadastro");
        const indiceSc = (el) => Number($(el).closest(".item-cotacao").data("sc"));
        $sc.on("change", ".sc-campo", function () {
            const i = semCadastro[indiceSc(this)];
            const campo = $(this).data("campo");
            if (campo === "quantidade") {
                const casas = i.tipo === "S" ? 2 : regras.decimais_quantidade;
                i.quantidade = Math.round(numeroDigitado($(this).val()) * 10 ** casas) / 10 ** casas;
                $(this).val(i.quantidade ? i.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: casas }) : "");
            } else {
                i[campo] = $(this).val();
            }
            alterado = true;
        });
        $sc.on("change", ".sc-marcar", function () { semCadastro[indiceSc(this)]._marcado = this.checked; });
        $sc.on("click", ".sc-remover", async function () {
            const n = indiceSc(this);
            const i = semCadastro[n];
            if (i.id || (i.solicitacoes || []).length) {
                const r = await Swal.fire({
                    icon: "warning", title: "Retirar este item da cotação?", confirmButtonColor: "#dc2626", showCancelButton: true, confirmButtonText: "Retirar", cancelButtonText: "Voltar",
                    text: `${i.id ? "Ao salvar, as ofertas dos fornecedores e os anexos do item são apagados. " : ""}${(i.solicitacoes || []).length ? "As solicitações dele voltam a ficar livres para outra cotação." : ""}`,
                });
                if (!r.isConfirmed) return;
            }
            lerSemCadastroDaTela();
            semCadastro.splice(n, 1);
            alterado = true;
            desenharSemCadastro();
        });
        $sc.on("click", ".sc-grupo", function () {
            const n = indiceSc(this);
            const i = semCadastro[n];
            (i.tipo === "S" ? buscarGrupoServico : buscarGrupoProduto)({
                aoSelecionar: (g) => { lerSemCadastroDaTela(); Object.assign(semCadastro[n], { grupo: Number(g.codigo), grupo_nome: textoGrupo(g) }); alterado = true; desenharSemCadastro(); },
                aoLimpar: () => { lerSemCadastroDaTela(); Object.assign(semCadastro[n], { grupo: 0, grupo_nome: "" }); alterado = true; desenharSemCadastro(); },
                temValor: () => !!semCadastro[n].grupo,
            });
        });
        $("#btn_adicionar_fornecedor").on("click", buscarFornecedor);
        $("#btn_sugerir_fornecedores").on("click", sugerirFornecedores);
        $("#lista_itens").on("click", ".item-remover", function () {
            itens.splice(Number($(this).closest(".item-cotacao").data("indice")), 1);
            alterado = true;
            desenharItens();
        });
        $("#lista_itens").on("change", ".item-quantidade", function () {
            const n = Number($(this).closest(".item-cotacao").data("indice"));
            itens[n].quantidade = numeroDigitado($(this).val());
            $(this).val(qtdTexto(itens[n].quantidade));
            alterado = true;
        });
        $("#lista_itens").on("change", ".item-previsao", function () {
            itens[Number($(this).closest(".item-cotacao").data("indice"))].data_previsao = $(this).val();
            alterado = true;
        });
        // Enter na quantidade desce para o próximo item
        $("#lista_itens").on("keydown", ".item-quantidade", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            $(this).trigger("change");
            const prox = $(`#item_quantidade_${Number($(this).closest(".item-cotacao").data("indice")) + 1}`);
            if (prox.length) prox.trigger("focus").trigger("select");
        });
        $("#lista_fornecedores").on("click", ".fc-remover", function () {
            fornecedores.splice(Number($(this).data("indice")), 1);
            alterado = true;
            desenharFornecedores();
        });
        $("#btn_salvar").on("click", salvar);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#filial").trigger("focus");
    });
}
