import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero, ligarCamposNumero } from "./numeros.js";
import { iniciarUnidades, coletarUnidades, conferirUnidadeBase } from "./unidades.js";
import { iniciarPrecos, coletarPrecos, coletarEdicoesPreco, aplicarNivel } from "./precos.js";
import { iniciarFotos } from "./fotos.js";
import { iniciarAnexos } from "./anexos.js";
import { iniciarSecoesDesktop } from "./secoes_desktop.js";
import { iniciarBeneficios, coletarBeneficios } from "./beneficios.js";
import { iniciarFornecedores, coletarFornecedores } from "./fornecedores.js";
import { iniciarAutores, coletarAutores } from "./autores.js";
import { iniciarEspecialidades, coletarEspecialidades } from "./especialidades.js";
import { iniciarEstrutura, coletarEstrutura, perguntarCustoComposicao, linhasDaEstrutura } from "./estrutura.js";
import { abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";

let alterado = false;
const marcarAlterado = () => (alterado = true);

/**
 * Módulos contratados à parte (saxweb-modulos) com seção no formulário: o script do módulo, carregado pela view, se registra
 * em window.SAX_EXTENSOES.produto com { iniciar(contexto), coletar(pendencias) → campos, camposEstrutura }.
 */
const extensoesProduto = () => (window.SAX_EXTENSOES && window.SAX_EXTENSOES.produto) || [];

// Campos simples da tela (id = nome na API)
const TEXTOS = ["descricao", "descr_reduz", "num_fabricante", "num_original", "outro_cod", "msg_produto", "observacoes", "observacoes2", "observacoes3", "aplicacao", "descricao_ecommerce", "informacao_html", "url_video"];
// Casas decimais: as de quantidade seguem o parâmetro da empresa (DECIMAL_PROD_QTDE), ajustadas em aplicarRegras()
// tempo_compra_dias fica fora de NUMEROS: em branco (usa o do grupo) é diferente de 0 (no mesmo dia)
const NUMEROS = { estoque_min: 3, estoque_max: 3, lote_economico: 3, peso: 4, cm_cubico: 3, volumes: 2, garantia: 0, valor_unidade_produzida: 4, prazo_dias_lote_mont: 0 };
const SELECTS = ["tipo", "subgrupo", "categoria", "origem", "nivel", "cest", "local_produto", "tipo_item_sped"];
const CHAVES = { ativo: "S", mov_saldo: "N", contr_lote_serie: "N", produto_sem_gtin: "N", usar_desc: "N", uso_consumo_pessoal: "N" };

// Parâmetros do cadastro (vêm da API com o produto): nível, M.P.T., casas decimais, rótulos, peso
let regras = { casas_qtde: 3, casas_unit: 4, niveis: [], nivel_padrao: "", mov_saldo_padrao: "N", usar_desc_padrao: "N" };

function urlBase() {
    return window.base_url || "";
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(Number(valor) ? texto : "");
}

// ---------- Parâmetros e listas dependentes ----------

/** Rótulos, casas decimais e opções de nível pelos parâmetros do sistema e da empresa. */
function aplicarRegras(r, nivelGravado = "") {
    regras = { ...regras, ...(r || {}) };
    $("#rotulo_num_original").text(regras.rotulo_identificacao_1 || "Referência");
    $("#rotulo_outro_cod").text(regras.rotulo_identificacao_2 || "Outro código");
    $("label[for=peso]").text(regras.peso_unidade ? `Peso (${regras.peso_unidade})` : "Peso");
    // Reforma tributária: a marcação só aparece com a coluna na base (a API ignora o campo sem ela)
    $("#grupo_uso_consumo_pessoal").toggleClass("d-none", !regras.tem_uso_consumo_pessoal);
    ["estoque_min", "estoque_max", "lote_economico"].forEach((campo) => {
        NUMEROS[campo] = regras.casas_qtde;
        $("#" + campo).attr("data-casas", regras.casas_qtde).data("casas", regras.casas_qtde);
    });
    const niveis = (regras.niveis || []).filter((n) => n.ativo !== "N" || n.sigla === nivelGravado);
    const rotulo = (n) => `${n.sigla}${n.descricao && n.descricao !== n.sigla ? ` - ${n.descricao}` : ""}${n.ativo === "N" ? " (inativo)" : ""}`;
    $("#nivel").html('<option value="">Selecione</option>' + niveis.map((n) => `<option value="${escapar(n.sigla)}">${escapar(rotulo(n))}</option>`).join(""));
    if (nivelGravado && !niveis.some((n) => n.sigla === nivelGravado)) $("#nivel").append(`<option value="${escapar(nivelGravado)}">${escapar(nivelGravado)} (não cadastrado)</option>`);
    if (!(regras.niveis || []).length) $("#nivel").closest(".form-group").find("label").removeClass("obrigatorio");
}

/** CEST do NCM escolhido; o gravado continua na lista mesmo fora dela (como o desktop). */
async function carregarCests(classFiscal, selecionado = "", lista = null) {
    const $cest = $("#cest").html('<option value="">Sem CEST</option>');
    $("#cest_alerta").addClass("d-none");
    let cests = lista;
    if (!cests && Number(classFiscal)) {
        const resposta = await api_get("/produto/cadastro/cest/" + classFiscal).catch(() => null);
        cests = resposta && Array.isArray(resposta.lista) ? resposta.lista : [];
    }
    cests = cests || [];
    $cest.append(cests.map((c) => `<option value="${c.cest}">${c.cest}${c.descricao ? ` - ${escapar(c.descricao.length > 90 ? c.descricao.slice(0, 90) + "…" : c.descricao)}` : ""}</option>`).join(""));
    if (selecionado && !cests.some((c) => c.cest === selecionado)) {
        $cest.append(`<option value="${escapar(selecionado)}">${escapar(selecionado)} - fora da lista do NCM</option>`);
        $("#cest_alerta").removeClass("d-none").text("O CEST gravado não está na Tabela CEST deste NCM. Ele continua valendo, mas para trocar o NCM ou o CEST escolha um da lista.");
    }
    $cest.val(selecionado || "");
}

/** Local do produto (PCP): nomes dos setores ativos, como o desktop; o gravado continua na lista. */
function carregarLocais(setores, gravado = "") {
    const nomes = (setores || []).map((s) => s.nome);
    if (gravado && !nomes.includes(gravado)) nomes.push(gravado);
    $("#local_produto").append(nomes.map((n) => `<option value="${escapar(n)}">${escapar(n)}</option>`).join("")).val(gravado || "");
}

async function carregarSubgrupos(grupo, selecionado = 0, nomeGravado = "") {
    const $sub = $("#subgrupo").html('<option value="0">Sem subgrupo</option>');
    $("#subgrupo_alerta").addClass("d-none");
    if (!Number(grupo)) return;
    const resposta = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $sub.append(lista.map((s) => `<option value="${s.codigo}">${escapar(s.descricao)}${s.ativo === "N" ? " (inativo)" : ""}</option>`).join(""));
    if (Number(selecionado) && !lista.some((s) => Number(s.codigo) === Number(selecionado))) {
        // Vínculo antigo com subgrupo que não existe no grupo: mostra para o usuário corrigir
        $sub.append(`<option value="${selecionado}">${selecionado} - subgrupo inválido${nomeGravado ? ` (${escapar(nomeGravado)})` : ""}</option>`);
        $("#subgrupo_alerta").removeClass("d-none").text("O subgrupo gravado não existe neste grupo. Escolha outro ou deixe sem subgrupo.");
    }
    $sub.val(String(selecionado || 0));
}

async function carregarCategorias(selecionada = 0) {
    const resposta = await api_get("/categoria/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#categoria").append(lista
        .filter((c) => c.ativo !== "N" || Number(c.codigo) === Number(selecionada))
        .map((c) => `<option value="${c.codigo}">${escapar(c.descricao)}</option>`).join(""));
    $("#categoria").val(String(selecionada || 0));
}

// ---------- Buscas ----------

// Descrição do NCM: o último nível da hierarquia (sem os traços), com o nível anterior quando ele é genérico ("Outros")
function ultimoTrecho(texto) {
    const niveis = String(texto || "").split(";").map((t) => t.replace(/^[\s-]+/, "").replace(/[\s:.]+$/, "").trim()).filter(Boolean);
    const ultimo = niveis.pop() || "";
    return ultimo.length < 25 && niveis.length ? `${niveis.pop()} › ${ultimo}` : ultimo;
}

const BUSCAS = {
    grupo: () => abrirBusca({
        titulo: "Grupo de produtos",
        endpoint: "/grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome, subtitulo: `${Number(g.qtd_subgrupos) || 0} subgrupo(s) · ${Number(g.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: async (g) => {
            const mudou = Number($("#grupo").val()) !== Number(g.codigo);
            definir("grupo", g.codigo, `${g.codigo} - ${g.nome}`);
            if (mudou) await carregarSubgrupos(g.codigo);
            marcarAlterado();
        },
    }),
    marca: () => abrirBusca({
        titulo: "Marca",
        endpoint: "/marca/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (m) => { definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`); marcarAlterado(); },
        aoLimpar: () => { definir("marca", 0, ""); marcarAlterado(); },
        temValor: () => !!Number($("#marca").val()),
    }),
    class_fiscal: () => abrirBusca({
        titulo: "Classificação fiscal (NCM)",
        endpoint: "/class_fiscal/",
        placeholder: "NCM (ex.: 8539.51) ou descrição",
        ordem: { campo: "ncm", ordem: "asc" },
        item: (c) => ({
            codigo: c.codigo,
            titulo: `${c.ncm}${c.ex && c.ex !== "00" ? ` ex ${c.ex}` : ""}`,
            subtitulo: ultimoTrecho(c.descricao),
        }),
        aoSelecionar: async (c) => {
            const mudou = Number($("#class_fiscal").val()) !== Number(c.codigo);
            definir("class_fiscal", c.codigo, `${c.ncm} - ${ultimoTrecho(c.descricao)}`);
            marcarAlterado();
            if (!mudou) return;
            // Como o desktop: trocar o NCM recarrega a lista de CEST; o CEST que não é do NCM novo sai
            const anterior = $("#cest").val();
            await carregarCests(c.codigo);
            if (anterior && $("#cest option[value='" + anterior + "']").length) $("#cest").val(anterior);
            else if (anterior) toastr["info"](`O CEST ${anterior} não é do NCM ${c.ncm} e foi retirado. Escolha um CEST da lista, se houver.`);
        },
    }),
};

// ---------- Controle de lote/série ----------

/**
 * Como o desktop (CadProdutos.pas): a marca só muda com o estoque zerado e fora da grade (a API confere de novo e
 * também recusa desligar com lote/série cadastrado); o prazo de validade só é editável com o controle ligado.
 * Mostra os lotes com saldo, com o atalho para Compras > Estoque > Lotes e séries filtrada pelo produto.
 */
function aplicarLote(lc, produto, leitura) {
    lc = lc || {};
    const ajustarPrazo = () => $("#prazo_dias_lote_mont").prop("disabled", leitura || !$("#contr_lote_serie").is(":checked"));
    if (lc.tipo_controle === "L" && lc.exigir_validade) $("label[for=prazo_dias_lote_mont]").addClass("obrigatorio");
    if (!leitura && lc.pode_alterar === false) {
        $("#contr_lote_serie").prop("disabled", true);
        $("#lote_bloqueio").removeClass("d-none").text(lc.motivo || "O controle de lote/série não pode ser alterado.");
    }
    ajustarPrazo();
    $("#contr_lote_serie").on("change", ajustarPrazo);

    const lista = Array.isArray(lc.lotes) ? lc.lotes : [];
    if (!produto || !lista.length) return;
    const nome = (l) => [l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || "Sem identificação";
    const validade = (l) => (l.validade ? `${l.vencido ? "Venceu em" : "Validade"} ${l.validade.split("-").reverse().join("/")}` : "Sem validade");
    const mais = lc.lotes_com_saldo > lista.length ? `<p class="ajuda mb-0">Mostrando ${lista.length} de ${lc.lotes_com_saldo} lotes com saldo (os que vencem primeiro).</p>` : "";
    $("#lote_resumo").removeClass("d-none");
    $("#lista_lotes").html(`<table class="table grid-padrao mb-0"><tbody>${lista.map((l) => `
        <tr><td><div class="grid-titulo">${escapar(nome(l))}</div><div class="grid-subtitulo${l.vencido ? " text-danger" : ""}">${escapar(validade(l))}</div></td>
        <td class="text-right grid-numero">${formatarNumero(l.saldo, regras.casas_qtde, 0)}</td></tr>`).join("")}</tbody></table>${mais}`);
    $("#btn_ver_lotes").on("click", () => abrirTelaFiltrada({
        chave: "lotes_series", rota: "purchase/lot_series",
        condicao: condicaoEm("produto", produto.codigo, `${produto.codigo} - ${produto.descricao || ""}`),
        filtros: { texto: "", setor: "", saldo: "com_saldo", validade: "", divergencia: "" },
    }));
}

// ---------- Leitura e gravação ----------

function preencher(p) {
    TEXTOS.forEach((campo) => $("#" + campo).val(p[campo] ?? ""));
    Object.entries(NUMEROS).forEach(([campo, casas]) => $("#" + campo).val(Number(p[campo]) ? formatarNumero(p[campo], casas, 0) : ""));
    $("#tempo_compra_dias").val(p.tempo_compra_dias ?? "");
    Object.entries(CHAVES).forEach(([campo, padrao]) => $("#" + campo).prop("checked", (p[campo] || padrao) === "S"));
    $("#tipo").val(String(p.tipo ?? ""));
    $("#nivel").val(String(p.nivel || ""));
    $("#origem").val(String(p.origem || "0"));
    $("#tipo_item_sped").val(p.tipo_item_sped || "");
    definir("grupo", p.grupo, `${p.grupo} - ${p.grupo_nome || ""}`);
    definir("marca", p.marca, `${p.marca} - ${p.marca_nome || ""}`);
    definir("class_fiscal", p.class_fiscal, `${p.ncm || p.class_fiscal} - ${ultimoTrecho(p.class_fiscal_descricao)}`);

    if (Number(p.grade)) {
        $("#aviso_grade").removeClass("d-none").html(
            `Produto da grade <a href="${urlBase()}/general/grades/view/${p.grade}">${p.grade} - ${escapar(p.grade_descricao || "")}</a>. Alterações feitas aqui valem só para este produto.`
        );
    }

    const estoque = Array.isArray(p.estoque) ? p.estoque : [];
    if (estoque.length) {
        $("#estoque_setores").removeClass("d-none");
        $("#lista_estoque").html(`<table class="table grid-padrao mb-0"><tbody>${estoque.map((e) => `
            <tr><td>${escapar(e.setor_nome || `Setor ${e.setor}`)}</td><td class="text-right grid-numero${Number(e.estoque) < 0 ? " text-danger" : ""}">${formatarNumero(e.estoque, regras.casas_qtde, 0)}</td></tr>`).join("")}
        </tbody></table>`);
    }

    $("#roteiro_padrao_info").html(p.roteiro_padrao
        ? `Roteiro ${escapar(p.roteiro_padrao)} · altere em <a href="${urlBase()}/ppcp/routings">PPCP &gt; Roteiros de produção</a>`
        : `Sem roteiro padrão no produto (vale o de menor número ou o do grupo) · <a href="${urlBase()}/ppcp/routings">PPCP &gt; Roteiros de produção</a>`);

    const usos = Array.isArray(p.usos) ? p.usos : [];
    $("#uso").html(usos.length
        ? `<p class="mb-1">Este produto tem movimento e não pode ser excluído (para tirá-lo de uso, inative o cadastro):</p><ul class="mb-0">${usos.map((u) => `<li>${escapar(u)}</li>`).join("")}</ul>`
        : "Nenhum movimento: o produto pode ser excluído.");
}

function coletar(pendencias) {
    const dados = {};
    TEXTOS.forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor;
    });
    Object.keys(NUMEROS).forEach((campo) => {
        dados[campo] = lerNumero($("#" + campo).val());
        if (Number.isNaN(dados[campo]) || dados[campo] < 0) pendencias.push({ campo: "#" + campo, texto: $(`label[for=${campo}]`).text() + ": valor inválido" });
    });
    const tempoCompra = String($("#tempo_compra_dias").val() ?? "").trim();
    dados.tempo_compra_dias = tempoCompra === "" ? null : Number(tempoCompra);
    if (tempoCompra && !/^\d{1,3}$/.test(tempoCompra)) pendencias.push({ campo: "#tempo_compra_dias", texto: "Tempo de compra (dias): informe um número inteiro de 0 a 999 ou deixe em branco" });
    Object.keys(CHAVES).forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    SELECTS.forEach((campo) => (dados[campo] = $("#" + campo).val()));
    dados.grupo = Number($("#grupo").val()) || 0;
    dados.marca = Number($("#marca").val()) || 0;
    dados.class_fiscal = Number($("#class_fiscal").val()) || 0;
    dados.subgrupo = Number(dados.subgrupo) || 0;
    dados.categoria = Number(dados.categoria) || 0;
    dados.unidades = coletarUnidades(pendencias);
    conferirUnidadeBase(dados.unidades, pendencias);
    // Produto novo: preço e promoção por tabela; produto existente: as edições do bloco de preços (uma tabela por vez)
    dados.precos = coletarPrecos(pendencias);
    dados.precos_edicoes = coletarEdicoesPreco();
    dados.beneficios = coletarBeneficios(pendencias);
    dados.fornecedores = coletarFornecedores(pendencias);
    // Autores (módulo Editora): sem a seção, não vão no corpo e a API mantém os gravados
    const autores = coletarAutores(pendencias);
    if (autores) dados.autores = autores;
    // Especialidades (módulo Editora): idem
    const especialidades = coletarEspecialidades();
    if (especialidades) dados.especialidades = especialidades;
    dados.estrutura = coletarEstrutura(pendencias);
    extensoesProduto().forEach((e) => { if (typeof e.coletar === "function") Object.assign(dados, e.coletar(pendencias) || {}); });
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendencias = [];
    if (!$("#descricao").val().trim()) pendencias.push({ campo: "#descricao", texto: "Descrição" });
    if ($("#tipo").val() === "") pendencias.push({ campo: "#tipo", texto: "Tipo" });
    if (!Number($("#grupo").val())) pendencias.push({ campo: "#grupo_texto", texto: "Grupo" });
    if (!Number($("#class_fiscal").val())) pendencias.push({ campo: "#class_fiscal_texto", texto: "Classificação fiscal (NCM)" });
    if ((regras.niveis || []).length && !$("#nivel").val()) pendencias.push({ campo: "#nivel", texto: "Nível" });
    const dados = coletar(pendencias);
    if (dados.estoque_max && dados.estoque_min > dados.estoque_max) pendencias.push({ campo: "#estoque_min", texto: "Estoque mínimo maior que o máximo" });
    if ($("label[for=prazo_dias_lote_mont]").hasClass("obrigatorio") && dados.contr_lote_serie === "S" && !$("#contr_lote_serie").prop("disabled") && !dados.prazo_dias_lote_mont) {
        pendencias.push({ campo: "#prazo_dias_lote_mont", texto: "Prazo de validade do lote (dias)" });
    }
    if (!pendencias.length) return dados;

    pendencias.forEach((p) => $(p.campo).addClass("is-invalid"));
    // Campo dentro de seção recolhida: abre a seção para o usuário ver
    $(pendencias[0].campo).closest(".collapse").collapse("show");
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendencias[0].campo).trigger("focus"));
    return null;
}

async function salvar(modo, confirmados = {}) {
    const dados = validar();
    if (!dados) return;
    Object.assign(dados, confirmados);

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/produto/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/produto/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // Código de barras (com o parâmetro que permite repetir) ou referência já usados: confirma, como no desktop
    const confirmar = !resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar;
    if (confirmar) {
        const r = await Swal.fire({ icon: "question", title: resultado.dados.titulo || "Confirme a gravação", text: resultado.mensagem, showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Revisar", confirmButtonColor: "#3d5170" });
        if (r.isConfirmed) return salvar(modo, { ...confirmados, ["confirmar_" + confirmar]: true });
        $(confirmar === "referencia" ? "#num_original" : "#num_fabricante").trigger("focus");
        return;
    }

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o produto");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Produto atualizado." : `Produto ${codigo} cadastrado.`, "Sucesso");
    // Estrutura alterada: como o desktop, pergunta se atualiza o custo médio pela composição (009.24)
    if (resultado.dados.estrutura_alterada && Number($("#form-cadastro").data("pode-custo-composicao")) === 1) await perguntarCustoComposicao(codigo);
    setTimeout(() => (location.href = urlBase() + "/general/products/view/" + codigo), 600);
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/produto/cadastro/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Produto não encontrado." }, "Produto não disponível");
        location.href = urlBase() + "/general/products";
        return null;
    }
    return resultado.dados;
}

async function dadosNovos() {
    // Novo produto: as tabelas ativas (sem preço), os parâmetros do cadastro e as empresas
    const resposta = await api_get("/produto/cadastro/novo").catch(() => null);
    return resposta || {};
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        let produto = null;
        let novo = {};
        if (modo !== "create") {
            produto = await carregar();
            if (!produto) return;
            aplicarRegras(produto.regras, produto.nivel);
            await Promise.all([carregarSubgrupos(produto.grupo, produto.subgrupo, produto.subgrupo_nome), carregarCategorias(produto.categoria),
                carregarCests(produto.class_fiscal, produto.cest, produto.cests)]);
            preencher(produto);
            iniciarFotos({ produto: produto.codigo, lista: produto.fotos, modo, situacao: produto.fotos_situacao });
            iniciarAnexos(modo, produto.codigo);
            iniciarSecoesDesktop(modo, produto.codigo);
            aplicarLote(produto.lote_controle, produto, leitura);
            carregarLocais(produto.setores, produto.local_produto);
            iniciarHistorico({ tabela: "cad_prod", registroId: $("#id").val() });
        } else {
            novo = await dadosNovos();
            aplicarRegras(novo.regras);
            await carregarCategorias(0);
            carregarLocais(novo.setores);
            // Valores iniciais do produto novo como o desktop: tipo "Produto para revenda", nível e M.P.T. pelos parâmetros
            $("#tipo").val(String($("#form-cadastro").data("tipo-padrao") ?? 8));
            $("#nivel").val(regras.nivel_padrao || "");
            $("#mov_saldo").prop("checked", regras.mov_saldo_padrao === "S");
            $("#usar_desc").prop("checked", regras.usar_desc_padrao === "S");
            aplicarLote(novo.lote_controle, null, leitura);
        }
        const podePrecos = (produto || novo).pode_precos !== false && $("#form-cadastro").data("pode-precos") !== 0;
        iniciarUnidades({ lista: produto ? produto.unidades : [], modo, alterou: marcarAlterado });
        iniciarPrecos({
            produto: produto ? $("#id").val() : "novo", modo, alterou: marcarAlterado, casasValor: regras.casas_unit, bloqueado: !podePrecos,
            verCustos: produto ? !produto.custos_ocultos : $("#form-cadastro").data("ver-custos") !== 0,
        });
        iniciarBeneficios({ lista: produto ? produto.beneficios : [], empresas: (produto || novo).empresas || [], modo, alterou: marcarAlterado });
        iniciarFornecedores({ lista: produto ? produto.fornecedores : [], modo, alterou: marcarAlterado, casasValor: regras.casas_unit });
        iniciarAutores({ lista: produto ? produto.autores || [] : [], editora: !!(produto || novo).editora, modo, alterou: marcarAlterado });
        iniciarEspecialidades({ lista: produto ? produto.especialidades || [] : [], editora: !!(produto || novo).editora, modo, alterou: marcarAlterado });
        iniciarEstrutura({
            lista: produto ? produto.estrutura || [] : [], modo, produto: produto ? produto.codigo : 0, descricao: produto ? produto.descricao : "",
            alterou: marcarAlterado, casasQuantidade: regras.casas_qtde, casasUnitario: regras.casas_unit, ocultos: produto ? !!produto.custos_ocultos : $("#form-cadastro").data("ver-custos") === 0,
            usadoEm: produto ? produto.usado_em : 0,
        });
        // Módulos contratados à parte: preenchem a seção deles e acompanham a estrutura
        extensoesProduto().forEach((e) => {
            if (typeof e.iniciar === "function") e.iniciar({ produto, modo, leitura, alterou: marcarAlterado, estrutura: linhasDaEstrutura });
        });
        // Sem permissão de preços (009.17 ou 009.22): nível e desconto máximo ficam para consulta (a API confere de novo)
        if (!podePrecos && modo === "edit") $("#nivel, #usar_desc").prop("disabled", true);
        if (leitura) return;

        ligarCamposNumero($("#form-cadastro"));
        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca:not(.un-buscar)", function () {
            const nome = $(this).data("campo");
            if (BUSCAS[nome]) BUSCAS[nome]();
        });
        $("#form-cadastro").on("click", ".btn-limpar", function () {
            definir($(this).data("campo"), 0, "");
            marcarAlterado();
        });
        $("#subgrupo").on("change", () => $("#subgrupo_alerta").addClass("d-none"));
        // Como o desktop: trocar o nível aplica o LBV padrão do nível na tabela de preço escolhida
        $("#nivel").on("change", function () { aplicarNivel($(this).val()); });

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input:not([type=file]):not(.pr-outras-busca)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input:not(#foto_arquivo):not(.pr-outras-busca), select, textarea", marcarAlterado);
        $("#ativo").on("change", marcarAlterado);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
