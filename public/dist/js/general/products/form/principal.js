import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero, ligarCamposNumero } from "./numeros.js";
import { iniciarUnidades, coletarUnidades } from "./unidades.js";
import { iniciarPrecos, coletarPrecos } from "./precos.js";
import { iniciarFotos } from "./fotos.js";

let alterado = false;
const marcarAlterado = () => (alterado = true);

// Campos simples da tela (id = nome na API)
const TEXTOS = ["descricao", "descr_reduz", "num_fabricante", "num_original", "outro_cod", "cest", "cbenef", "msg_produto", "observacoes", "descricao_ecommerce", "informacao_html", "url_video"];
const NUMEROS = { estoque_min: 3, estoque_max: 3, lote_economico: 3, peso: 4, cm_cubico: 3, volumes: 2, garantia: 0 };
const SELECTS = ["tipo", "subgrupo", "categoria", "origem"];
const CHAVES = { ativo: "S", mov_saldo: "S", contr_lote_serie: "N", produto_sem_gtin: "N" };

function urlBase() {
    return window.base_url || "";
}

function definir(campo, valor, texto) {
    $("#" + campo).val(valor || 0);
    $("#" + campo + "_texto").val(Number(valor) ? texto : "");
}

// ---------- Listas dependentes ----------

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
        aoSelecionar: (c) => { definir("class_fiscal", c.codigo, `${c.ncm} - ${ultimoTrecho(c.descricao)}`); marcarAlterado(); },
    }),
};

// ---------- Leitura e gravação ----------

function preencher(p) {
    TEXTOS.forEach((campo) => $("#" + campo).val(p[campo] ?? ""));
    Object.entries(NUMEROS).forEach(([campo, casas]) => $("#" + campo).val(Number(p[campo]) ? formatarNumero(p[campo], casas, 0) : ""));
    Object.entries(CHAVES).forEach(([campo, padrao]) => $("#" + campo).prop("checked", (p[campo] || padrao) === "S"));
    $("#tipo").val(String(p.tipo ?? ""));
    $("#origem").val(String(p.origem || "0"));
    definir("grupo", p.grupo, `${p.grupo} - ${p.grupo_nome || ""}`);
    definir("marca", p.marca, `${p.marca} - ${p.marca_nome || ""}`);
    definir("class_fiscal", p.class_fiscal, `${p.ncm || p.class_fiscal} - ${ultimoTrecho(p.class_fiscal_descricao)}`);

    const verCustos = !p.custos_ocultos;
    $("#ult_custo").text(verCustos ? formatarNumero(p.ult_custo, 4) : "Sem permissão");
    $("#custo_medio").text(verCustos ? formatarNumero(p.custo_medio, 4) : "Sem permissão");

    if (Number(p.grade)) {
        $("#aviso_grade").removeClass("d-none").html(
            `Produto da grade <a href="${urlBase()}/general/grades/view/${p.grade}">${p.grade} - ${escapar(p.grade_descricao || "")}</a>. Alterações feitas aqui valem só para este produto.`
        );
    }

    const estoque = Array.isArray(p.estoque) ? p.estoque : [];
    if (estoque.length) {
        $("#estoque_setores").removeClass("d-none");
        $("#lista_estoque").html(`<table class="table grid-padrao mb-0"><tbody>${estoque.map((e) => `
            <tr><td>${escapar(e.setor_nome || `Setor ${e.setor}`)}</td><td class="text-right grid-numero${Number(e.estoque) < 0 ? " text-danger" : ""}">${formatarNumero(e.estoque, 3, 0)}</td></tr>`).join("")}
        </tbody></table>`);
    }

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
    Object.keys(CHAVES).forEach((campo) => (dados[campo] = $("#" + campo).is(":checked") ? "S" : "N"));
    SELECTS.forEach((campo) => (dados[campo] = $("#" + campo).val()));
    dados.grupo = Number($("#grupo").val()) || 0;
    dados.marca = Number($("#marca").val()) || 0;
    dados.class_fiscal = Number($("#class_fiscal").val()) || 0;
    dados.subgrupo = Number(dados.subgrupo) || 0;
    dados.categoria = Number(dados.categoria) || 0;
    dados.unidades = coletarUnidades(pendencias);
    dados.precos = coletarPrecos(pendencias);
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const pendencias = [];
    if (!$("#descricao").val().trim()) pendencias.push({ campo: "#descricao", texto: "Descrição" });
    if ($("#tipo").val() === "") pendencias.push({ campo: "#tipo", texto: "Tipo" });
    if (!Number($("#grupo").val())) pendencias.push({ campo: "#grupo_texto", texto: "Grupo" });
    if (!Number($("#class_fiscal").val())) pendencias.push({ campo: "#class_fiscal_texto", texto: "Classificação fiscal (NCM)" });
    const cest = $("#cest").val().trim();
    if (cest && !/^\d{7}$/.test(cest)) pendencias.push({ campo: "#cest", texto: "CEST com 7 dígitos" });
    const dados = coletar(pendencias);
    if (dados.estoque_max && dados.estoque_min > dados.estoque_max) pendencias.push({ campo: "#estoque_min", texto: "Estoque mínimo maior que o máximo" });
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

async function salvar(modo, confirmado = false) {
    const dados = validar();
    if (!dados) return;
    if (confirmado) dados.confirmar_codigo_barras = true;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/produto/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/produto/", dados);
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    // Código de barras já usado e o parâmetro do sistema permite repetir: confirma, como no desktop
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.confirmar === "codigo_barras") {
        const r = await Swal.fire({ icon: "question", title: "Código de barras repetido", text: resultado.mensagem, showCancelButton: true, confirmButtonText: "Gravar assim mesmo", cancelButtonText: "Revisar", confirmButtonColor: "#3d5170" });
        if (r.isConfirmed) return salvar(modo, true);
        $("#num_fabricante").trigger("focus");
        return;
    }

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o produto");
        return;
    }
    alterado = false;
    const codigo = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Produto atualizado." : `Produto ${codigo} cadastrado.`, "Sucesso");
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

async function precosNovos() {
    // Novo produto: as tabelas ativas, sem preço
    const resposta = await api_get("/produto/cadastro/novo").catch(() => null);
    return resposta && Array.isArray(resposta.precos) ? resposta.precos : [];
}

export function iniciarFormulario(modo) {
    $(async function () {
        const leitura = modo === "view";
        let produto = null;
        if (modo !== "create") {
            produto = await carregar();
            if (!produto) return;
            await Promise.all([carregarSubgrupos(produto.grupo, produto.subgrupo, produto.subgrupo_nome), carregarCategorias(produto.categoria)]);
            preencher(produto);
            iniciarFotos({ produto: produto.codigo, lista: produto.fotos, modo });
            iniciarHistorico({ tabela: "cad_prod", registroId: $("#id").val() });
        } else {
            await carregarCategorias(0);
            $("#mov_saldo").prop("checked", true);
            $("#ult_custo, #custo_medio").text("—");
        }
        if ($("#form-cadastro").data("ver-custos") === 0 && modo === "create") $("#linha_custos").addClass("d-none");
        iniciarUnidades({ lista: produto ? produto.unidades : [], modo, alterou: marcarAlterado });
        iniciarPrecos({ lista: produto ? produto.precos : await precosNovos(), modo, alterou: marcarAlterado });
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

        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input:not([type=file])", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input:not(#foto_arquivo), select, textarea", marcarAlterado);
        $("#ativo").on("change", marcarAlterado);
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
