import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Cadastro de regra de FCP (criar, editar, visualizar e duplicar), como o SAX desktop (VENDAS/CadRegraFCP.pas):
 * condições do destinatário e da transação, aplicação nos produtos (geral; condicional por grupo, subgrupo, marca,
 * classificação fiscal e tipos de produto; ou específica por lista de classificações, grupos ou produtos) e a
 * aplicação do FCP (alíquota, base e somar no total da nota).
 * A API confere tudo de novo, inclusive a regra repetida (422 com a lista dos problemas).
 */

let alterado = false;
let leitura = false;
let seguranca = null; // simulação, data de início e aprovação (helpers/regra_imposto.js)
let itens = [];
let tiposItem = {};

const SELECTS = {
    tipo_trans: "transacoes", uf_dest: "ufs", contribuinte: "sim_nao", consumidor_final: "sim_nao", atividade_empresa: "atividades",
    aplic_prod: "aplicacoes", subaplic_prod: "tipos_item", base_aliquota: "bases",
};
const PADROES = { aplic_prod: "G", subaplic_prod: "C", base_aliquota: "BASE_ICMS" };

// Buscas dos cadastros da aplicação condicional e dos itens da específica
const BUSCAS = {
    grupo: { titulo: "Grupo de produtos", endpoint: "/regra_fcp/grupos", placeholder: "Nome do grupo ou código" },
    subgrupo: { titulo: "Subgrupo", endpoint: "/regra_fcp/subgrupos", placeholder: "Nome do subgrupo ou código" },
    marca: { titulo: "Marca", endpoint: "/regra_fcp/marcas", placeholder: "Nome da marca ou código" },
    class_fiscal: { titulo: "Classificação fiscal", endpoint: "/regra_fcp/classificacoes", placeholder: "NCM, descrição ou código" },
};
const BUSCAS_ITEM = {
    C: { ...BUSCAS.class_fiscal, titulo: "Incluir classificação fiscal", nome: "NCM", detalhe: "Descrição" },
    G: { ...BUSCAS.grupo, titulo: "Incluir grupo de produtos", nome: "Grupo", detalhe: "" },
    P: { titulo: "Incluir produto", endpoint: "/regra_fcp/produtos", placeholder: "Descrição, nº do fabricante, nº original ou código", nome: "Produto", detalhe: "Nº fabricante · nº original" },
};

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/fcp_rules");
const marcarAlterado = () => (alterado = true);
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataHoraBr = (valor) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(valor || "");
    return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? " " + m[4] : ""}` : "—";
};
const aliquotaBr = (valor) => Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const aliquotaApi = (texto) => (String(texto || "").trim() || "0").replace(/\./g, "").replace(",", ".");

/* ---------- Aplicação condicional ---------- */

function escolher(campo, codigo, texto) {
    $("#" + campo).val(codigo ?? "");
    $(`#${campo}_texto`).val(texto || "").attr("title", texto || "");
    marcarAlterado();
}

function abrirEscolha(campo) {
    const grupo = $("#grupo").val();
    if (campo === "subgrupo" && !grupo) {
        toastr["info"]("Escolha antes o grupo.");
        return;
    }
    const busca = BUSCAS[campo];
    abrirBusca({
        titulo: busca.titulo,
        endpoint: busca.endpoint,
        params: campo === "subgrupo" ? { grupo } : undefined,
        placeholder: busca.placeholder,
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe || "", detalhes: [] }),
        aoSelecionar: (r) => {
            escolher(campo, r.codigo, `${r.codigo} - ${r.nome}${r.detalhe ? ` (${r.detalhe})` : ""}`);
            // O subgrupo só vale dentro do grupo
            if (campo === "grupo") escolher("subgrupo", "", "");
        },
    });
}

function desenharTiposProduto(lista) {
    $("#tipos_produto").html(lista.map((t) => `
        <div class="col-12 col-sm-6 col-lg-4">
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input tipo-produto" id="tipo_produto_${t.valor}" value="${t.valor}" ${leitura ? "disabled" : ""}>
                <label class="custom-control-label" for="tipo_produto_${t.valor}">${escapar(t.texto)}</label>
            </div>
        </div>`).join(""));
}

const tiposMarcados = () => $(".tipo-produto:checked").map((_, el) => Number(el.value)).get();
const marcarTipos = (posicoes) => $(".tipo-produto").each((_, el) => { el.checked = posicoes.includes(Number(el.value)); });

/* ---------- Aplicação específica ---------- */

const tipoItem = () => $("#subaplic_prod").val() || "C";

function desenharItens() {
    const busca = BUSCAS_ITEM[tipoItem()];
    $("#cab_nome").text(busca.nome);
    $("#cab_detalhe").text(busca.detalhe).toggleClass("d-none", !busca.detalhe);
    const remover = (i) => (leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-item" data-indice="${i}" title="Remover"><i class="fas fa-times"></i></button></td>`);
    const linhas = itens.map((item, i) => `<tr><td class="text-nowrap">${escapar(item.codigo)}</td><td>${escapar(item.nome)}</td>
        <td class="text-muted${busca.detalhe ? "" : " d-none"}">${escapar(item.detalhe)}</td>${remover(i)}</tr>`);
    const colunas = (busca.detalhe ? 3 : 2) + (leitura ? 0 : 1);
    $("#tabela_itens tbody").html(linhas.join("") || `<tr><td colspan="${colunas}" class="text-muted text-center py-3">Nenhum item. ${leitura ? "" : "Use \"Incluir\" para escolher."}</td></tr>`);
    $("#titulo_itens").html(`${escapar(tiposItem[tipoItem()] || "Itens")} da regra <span class="badge badge-light border">${itens.length}</span>`);
}

function abrirInclusaoItem() {
    const busca = BUSCAS_ITEM[tipoItem()];
    abrirBusca({
        titulo: busca.titulo,
        endpoint: busca.endpoint,
        placeholder: busca.placeholder,
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe || "", detalhes: [] }),
        aoSelecionar: (r) => {
            if (itens.some((i) => String(i.codigo) === String(r.codigo))) {
                toastr["info"](`${r.nome} já está na lista.`);
                return;
            }
            itens.push({ codigo: r.codigo, nome: String(r.nome || "").trim(), detalhe: String(r.detalhe || "").trim() });
            marcarAlterado();
            desenharItens();
        },
    });
}

function atualizarAplicacao() {
    const aplicacao = $("#aplic_prod").val();
    $(".aplicacao-condicional").toggleClass("d-none", aplicacao !== "C");
    $(".aplicacao-especifica").toggleClass("d-none", aplicacao !== "E");
    desenharItens();
}

/* ---------- Carregar e salvar ---------- */

async function carregarOpcoes() {
    const opcoes = await api_get("/regra_fcp/opcoes", {});
    if (!opcoes || typeof opcoes !== "object" || !opcoes.ufs) {
        const semTabela = opcoes === "HTTP error: 409";
        await Swal.fire({ icon: "error", title: semTabela ? "Cadastro indisponível" : "Não foi possível abrir a regra de FCP",
            text: semTabela ? "O banco desta empresa não tem o cadastro de regras de FCP. Atualize o banco pelo SAX desktop e tente de novo." : "Tente novamente." });
        voltar();
        return false;
    }
    tiposItem = Object.fromEntries(opcoes.tipos_item.map((o) => [o.valor, o.texto]));
    Object.entries(SELECTS).forEach(([campo, lista]) => {
        $("#" + campo).html(opcoes[lista].map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
        $("#" + campo).val(PADROES[campo] || opcoes[lista][0].valor);
    });
    desenharTiposProduto(opcoes.tipos_produto);
    return true;
}

function preencher(r, duplicando) {
    $("#descricao").val(duplicando ? `${r.descricao}`.slice(0, 92) + " (CÓPIA)" : r.descricao);
    Object.keys(SELECTS).forEach((campo) => $("#" + campo).val(r[campo]));
    $("#aliquota").val(aliquotaBr(r.aliquota));
    $("#somar_total_nota").prop("checked", r.somar_total_nota === "S");
    $("#data_regra").text(dataHoraBr(r.data_regra));
    escolher("grupo", r.grupo, r.grupo ? `${r.grupo} - ${r.grupo_nome}` : "");
    escolher("subgrupo", r.subgrupo || "", r.subgrupo ? `${r.subgrupo} - ${r.subgrupo_nome}` : "");
    escolher("marca", r.marca, r.marca ? `${r.marca} - ${r.marca_nome}` : "");
    escolher("class_fiscal", r.class_fiscal, r.class_fiscal ? `${r.class_fiscal} - ${r.class_fiscal_nome}` : "");
    marcarTipos(r.aplic_prod === "C" ? r.tipos_produto || [] : $(".tipo-produto").map((_, el) => Number(el.value)).get());
    itens = (r.itens || []).map((i) => ({ ...i }));
    alterado = false;
    atualizarAplicacao();
}

async function carregar(codigo, duplicando = false) {
    const r = await api_get_id("/regra_fcp/", codigo);
    if (!r || typeof r !== "object" || !r.descricao) {
        Swal.fire({ icon: "error", title: "Regra de FCP não encontrada" }).then(voltar);
        return;
    }
    preencher(r, duplicando);
    if (duplicando) {
        alterado = true;
        toastr["info"]("Altere as condições ou os produtos: não pode haver duas regras iguais.", "Nova regra a partir da nº " + codigo, { timeOut: 8000 });
    }
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        problemas.push("Informe a descrição.");
    }
    const aliquota = Number(aliquotaApi($("#aliquota").val()));
    if (!Number.isFinite(aliquota) || aliquota < 0 || aliquota > 99.99) {
        $("#aliquota").addClass("is-invalid");
        problemas.push("A alíquota do FCP deve ficar entre 0 e 99,99%.");
    }
    const aplicacao = $("#aplic_prod").val();
    if (aplicacao === "C" && !tiposMarcados().length) problemas.push("Marque ao menos um tipo de produto (aplicação condicional).");
    if (aplicacao === "E" && !itens.length) problemas.push(`Inclua ao menos um item em ${(tiposItem[tipoItem()] || "itens").toLowerCase()} (aplicação específica).`);
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

function dadosDaTela() {
    const dados = Object.fromEntries(Object.keys(SELECTS).map((campo) => [campo, $("#" + campo).val()]));
    const condicional = dados.aplic_prod === "C";
    return {
        ...dados,
        descricao: $("#descricao").val().trim(),
        aliquota: aliquotaApi($("#aliquota").val()),
        somar_total_nota: $("#somar_total_nota").is(":checked") ? "S" : "N",
        grupo: condicional ? $("#grupo").val() : "",
        subgrupo: condicional ? $("#subgrupo").val() : "",
        marca: condicional ? $("#marca").val() : "",
        class_fiscal: condicional ? $("#class_fiscal").val() : "",
        tipo_prod: condicional ? tiposMarcados() : [],
        itens: dados.aplic_prod === "E" ? itens.map((i) => String(i.codigo)) : [],
    };
}

async function salvar(modo) {
    if (!validar() || !seguranca.podeSalvar()) return;
    const dados = { ...dadosDaTela(), ...seguranca.extras() };

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os problemas, inclusive regra repetida); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/regra_fcp/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/regra_fcp/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a regra de FCP");
        return;
    }

    alterado = false;
    if (await seguranca.concluir(resultado)) return;
    toastr["success"](modo === "edit" ? "Regra de FCP atualizada." : "Regra de FCP cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

function ligarEventos(modo) {
    $("#form-regra-fcp").on("input change", "input, select", marcarAlterado);
    $("#aplic_prod").on("change", atualizarAplicacao);
    $("#subaplic_prod").data("anterior", $("#subaplic_prod").val()).on("change", async function () {
        const anterior = $(this).data("anterior");
        if (itens.length && anterior !== this.value) {
            const { isConfirmed } = await Swal.fire({
                icon: "question", title: "Trocar o tipo de aplicação?", text: `Os ${itens.length} item(ns) da lista atual serão retirados.`,
                showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Manter",
            });
            if (!isConfirmed) {
                $(this).val(anterior);
                return;
            }
            itens = [];
        }
        $(this).data("anterior", this.value);
        desenharItens();
    });
    $(".btn-escolher").on("click", function () { abrirEscolha($(this).data("campo")); });
    $("[id$=_texto][readonly]").on("click", function () { abrirEscolha(this.id.replace(/_texto$/, "")); });
    $(".btn-limpar-escolha").on("click", function () {
        const campo = $(this).data("campo");
        escolher(campo, "", "");
        if (campo === "grupo") escolher("subgrupo", "", "");
    });
    $("#btn_marcar_tipos").on("click", () => {
        marcarTipos($(".tipo-produto").map((_, el) => Number(el.value)).get());
        marcarAlterado();
    });
    $("#btn_incluir_item").on("click", abrirInclusaoItem);
    $("#tabela_itens").on("click", ".btn-remover-item", function () {
        itens.splice(Number($(this).data("indice")), 1);
        marcarAlterado();
        desenharItens();
    });
    $("#btn_salvar").on("click", () => salvar(modo));
    $("#descricao, #aliquota").on("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            salvar(modo);
        }
    });
    $("#aliquota").on("blur", function () {
        const valor = Number(aliquotaApi(this.value));
        if (this.value.trim() && Number.isFinite(valor)) this.value = aliquotaBr(valor);
    });
    $(window).on("beforeunload", (e) => {
        if (!alterado) return undefined;
        e.preventDefault();
        return "";
    });
}

export function iniciarFormulario(modo) {
    leitura = modo === "view";
    $(async function () {
        if (!(await carregarOpcoes())) return;

        const origem = $("#form-regra-fcp").data("origem");
        if (modo !== "create") {
            await carregar($("#id").val());
            iniciarHistorico({ tabela: "regras_fcp", registroId: $("#id").val() });
        } else if (origem) {
            await carregar(origem, true);
        } else {
            // Como no desktop: tudo indiferente, aplicação geral e, na condicional, todos os tipos de produto marcados
            $("#aliquota").val(aliquotaBr(0));
            marcarTipos($(".tipo-produto").map((_, el) => Number(el.value)).get());
            atualizarAplicacao();
        }
        if (modo !== "create") avisarPendente({ imposto: "FCP", regra: $("#id").val(), antesDe: "#form-regra-fcp" });
        if (leitura) return;

        seguranca = await iniciarRegraImposto({
            imposto: "FCP", codigo: modo === "edit" ? $("#id").val() : null, tela: "general/fcp_rules", coletar: dadosDaTela, validar, salvar: () => salvar(modo),
        });
        ligarEventos(modo);
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
