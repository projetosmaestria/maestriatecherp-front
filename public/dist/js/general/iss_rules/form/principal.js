import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";
import { avisoItensOcultos, copiaSemItensOcultos, textoItensOcultos } from "../../../helpers/itens_ocultos.js";

/*
 * Cadastro de regra de ISS (criar, editar, visualizar e duplicar), como o SAX desktop (VENDAS/CadRegraISSQN.pas):
 * condições do emitente e do destinatário, aplicação nos serviços (geral ou lista de serviços, grupos ou filiais),
 * aplicação nas cidades (geral ou lista com os códigos do município) e tributação.
 * A API confere tudo de novo, inclusive a regra repetida (422 com a lista dos problemas).
 */

let alterado = false;
let leitura = false;
let seguranca = null; // simulação, data de início e aprovação (helpers/regra_imposto.js)
let recursos = { cidades: true, tributacao: true };
let itens = [];
let cidades = [];
let ocultos = 0; // filiais não liberadas ao usuário que continuam na regra
let tiposItem = {};

const SELECTS = {
    tipo_trans: "transacoes", uf_emit: "ufs", regime_emit: "regimes", sufr_emit: "sim_nao", ativ_emit: "atividades",
    uf_dest: "ufs", consum_final: "sim_nao", contrib: "sim_nao", sufr_dest: "sim_nao", ativ_dest: "atividades",
    aplic_serv: "aplicacoes", subaplic_serv: "tipos_item", aplicacao_cidade: "aplicacoes_cidade",
    resp_retencao_iss: "responsaveis", situacao_iss_londrina: "situacoes_londrina",
};
const PADROES = { regime_emit: "S", aplic_serv: "G", subaplic_serv: "S", aplicacao_cidade: "GERAL", resp_retencao_iss: "P", situacao_iss_londrina: "TP" };
const CONDICOES = ["tipo_trans", "uf_emit", "regime_emit", "sufr_emit", "ativ_emit", "uf_dest", "consum_final", "contrib", "sufr_dest", "ativ_dest"];

const urlBase = () => window.base_url || "";
const voltar = () => (location.href = urlBase() + "/general/iss_rules");
const marcarAlterado = () => (alterado = true);
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataHoraBr = (valor) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(valor || "");
    return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? " " + m[4] : ""}` : "—";
};
const aliquotaBr = (valor) => Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- Serviços (aplicação específica) ---------- */

function tipoItem() {
    return $("#subaplic_serv").val() || "S";
}

function desenharItens() {
    const remover = (i) => (leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-item" data-indice="${i}" title="Remover"><i class="fas fa-times"></i></button></td>`);
    const linhas = itens.map((item, i) => `<tr><td class="text-nowrap">${escapar(item.codigo)}</td><td>${escapar(item.nome)}</td><td class="text-muted">${escapar(item.detalhe)}</td>${remover(i)}</tr>`);
    const colunas = leitura ? 3 : 4;
    $("#tabela_itens tbody").html(linhas.join("") || `<tr><td colspan="${colunas}" class="text-muted text-center py-3">Nenhum item. ${leitura ? "" : "Use \"Incluir\" para escolher."}</td></tr>`);
    $("#titulo_itens").html(`${escapar(tiposItem[tipoItem()] || "Itens")} da regra <span class="badge badge-light border">${itens.length + ocultos}</span>`);
    $("#aviso_itens_ocultos").toggleClass("d-none", !ocultos).text(avisoItensOcultos(ocultos, "filiais"));
}

function incluirItem(item) {
    const codigo = String(item.codigo);
    if (itens.some((i) => String(i.codigo) === codigo)) {
        toastr["info"](`${item.nome} já está na lista.`);
        return;
    }
    itens.push({ codigo: item.codigo, nome: String(item.nome || "").trim(), detalhe: String(item.detalhe || "").trim() });
    marcarAlterado();
    desenharItens();
}

async function carregarFiliais() {
    const lista = await api_get("/regra_iss/filiais", {});
    const filiais = Array.isArray(lista) ? lista : [];
    $("#filial_incluir").html('<option value="">Escolha a filial...</option>' +
        filiais.map((f) => `<option value="${escapar(f.codigo)}" data-nome="${escapar(f.nome)}" data-detalhe="${escapar(f.detalhe)}">${escapar(f.codigo)} - ${escapar(f.nome)}</option>`).join(""));
}

function abrirInclusaoItem() {
    const tipo = tipoItem();
    if (tipo === "F") {
        const $opcao = $("#filial_incluir option:selected");
        if (!$opcao.val()) {
            $("#filial_incluir").trigger("focus");
            toastr["info"]("Escolha a filial e clique em Incluir.");
            return;
        }
        incluirItem({ codigo: Number($opcao.val()), nome: $opcao.data("nome"), detalhe: $opcao.data("detalhe") });
        $("#filial_incluir").val("");
        return;
    }
    const servico = tipo === "S";
    abrirBusca({
        titulo: servico ? "Incluir serviço" : "Incluir grupo de serviços",
        endpoint: servico ? "/regra_iss/servicos" : "/regra_iss/grupos",
        placeholder: servico ? "Nome do serviço, grupo ou código" : "Nome do grupo ou código",
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe || "", detalhes: [] }),
        aoSelecionar: (r) => incluirItem(r),
    });
}

function atualizarAplicacaoServicos() {
    const especifica = $("#aplic_serv").val() === "E";
    $(".especifica-servicos").toggleClass("d-none", !especifica);
    $("#filial_incluir").toggleClass("d-none", tipoItem() !== "F");
    desenharItens();
}

/* ---------- Cidades (aplicação específica) ---------- */

function desenharCidades() {
    const campo = (i, nome, tamanho) => `<input type="text" class="form-control form-control-sm campo-cidade" data-indice="${i}" data-campo="${nome}" maxlength="${tamanho}"
        value="${escapar(cidades[i][nome])}" ${leitura ? "disabled" : ""} aria-label="${nome === "codigo_servico_municipio" ? "Código de serviço no município" : "Código de benefício no município"}">`;
    const remover = (i) => (leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-cidade" data-indice="${i}" title="Remover"><i class="fas fa-times"></i></button></td>`);
    const linhas = cidades.map((c, i) => `<tr><td class="text-nowrap">${escapar(c.codigo_ibge)}</td><td>${escapar(c.nome)}${c.uf ? ` / ${escapar(c.uf)}` : ""}</td>
        <td>${campo(i, "codigo_servico_municipio", 10)}</td><td>${campo(i, "codigo_beneficio_municipio", 20)}</td>${remover(i)}</tr>`);
    const colunas = leitura ? 4 : 5;
    $("#tabela_cidades tbody").html(linhas.join("") || `<tr><td colspan="${colunas}" class="text-muted text-center py-3">Nenhuma cidade. ${leitura ? "" : "Use \"Incluir cidade\" para escolher."}</td></tr>`);
    $("#qtd_cidades").text(cidades.length);
}

function abrirInclusaoCidade() {
    abrirBusca({
        titulo: "Incluir cidade",
        endpoint: "/regra_iss/municipios",
        placeholder: "Nome da cidade, UF ou código IBGE",
        item: (r) => ({ codigo: r.codigo_ibge, titulo: r.nome, subtitulo: r.uf, detalhes: [] }),
        aoSelecionar: (r) => {
            if (cidades.some((c) => c.codigo_ibge === r.codigo_ibge)) {
                toastr["info"](`${r.nome} já está na lista.`);
                return;
            }
            cidades.push({ codigo_ibge: r.codigo_ibge, nome: r.nome, uf: r.uf, codigo_servico_municipio: "", codigo_beneficio_municipio: "" });
            marcarAlterado();
            desenharCidades();
        },
    });
}

function atualizarAplicacaoCidades() {
    $(".especifica-cidades").toggleClass("d-none", $("#aplicacao_cidade").val() !== "ESPECIFICA");
    desenharCidades();
}

/* ---------- Tributação ---------- */

function atualizarRetencao() {
    // Como no desktop: tomador recolhe = ISS retido
    $("#reter_issqn").html($("#resp_retencao_iss").val() === "T" ? '<span class="badge badge-warning">Sim</span>' : "Não");
}

async function carregarTributacoes(item, selecionada = 0) {
    const $select = $("#tributacao_municipio_id");
    const lista = recursos.tributacao && Number(item) ? await api_get("/regra_iss/tributacoes", { item }) : [];
    const opcoes = Array.isArray(lista) ? lista : [];
    $select.html('<option value="0">Nenhuma</option>' + opcoes.map((t) => `<option value="${t.id}">${escapar(t.codigo)} - ${escapar(t.descricao)}</option>`).join(""));
    $select.val(opcoes.some((t) => Number(t.id) === Number(selecionada)) ? String(selecionada) : "0");
    $("#grupo_tributacao").toggleClass("d-none", !opcoes.length);
}

function escolherItemLista(item) {
    $("#item_lista_servico").val(item ? item.codigo : 0);
    $("#item_lista_texto").val(item ? `${item.codigo_servico} - ${item.descricao}` : "").attr("title", item ? item.descricao : "");
    marcarAlterado();
    carregarTributacoes(item ? item.codigo : 0);
}

function abrirBuscaItemLista() {
    abrirBusca({
        titulo: "Item da lista de serviços (LC 116)",
        endpoint: "/regra_iss/lista_servicos",
        placeholder: "Código (ex.: 14.01) ou palavras da descrição",
        item: (r) => ({ codigo: r.codigo_servico, titulo: r.descricao, subtitulo: "", detalhes: [] }),
        aoSelecionar: (r) => escolherItemLista(r),
    });
}

/* ---------- Carregar e salvar ---------- */

async function carregarOpcoes() {
    const opcoes = await api_get("/regra_iss/opcoes", {});
    if (!opcoes || typeof opcoes !== "object" || !opcoes.ufs) {
        const semTabela = opcoes === "HTTP error: 409";
        await Swal.fire({ icon: "error", title: semTabela ? "Cadastro indisponível" : "Não foi possível abrir a regra de ISS",
            text: semTabela ? "O banco desta empresa não tem o cadastro de regras de ISS. Atualize o banco pelo SAX desktop e tente de novo." : "Tente novamente." });
        voltar();
        return false;
    }
    recursos = opcoes.recursos || recursos;
    tiposItem = Object.fromEntries(opcoes.tipos_item.map((o) => [o.valor, o.texto]));
    Object.entries(SELECTS).forEach(([campo, lista]) => {
        $("#" + campo).html(opcoes[lista].map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
        $("#" + campo).val(PADROES[campo] || opcoes[lista][0].valor);
    });
    // Banco sem as cidades por regra: tudo é aplicação geral nas cidades
    $("#secao_cidades").toggleClass("d-none", !recursos.cidades);
    return true;
}

function preencher(r, duplicando) {
    $("#descricao").val(duplicando ? `${r.descricao}`.slice(0, 92) + " (CÓPIA)" : r.descricao);
    Object.keys(SELECTS).forEach((campo) => $("#" + campo).val(r[campo]));
    $("#aliq_issqn").val(aliquotaBr(r.aliq_issqn));
    $("#data_regra").text(dataHoraBr(r.data_regra));
    itens = (r.itens || []).map((i) => ({ ...i }));
    ocultos = duplicando ? 0 : Number(r.itens_ocultos) || 0;
    cidades = (r.cidades || []).map((c) => ({ ...c }));
    $("#item_lista_servico").val(r.item_lista_servico || 0);
    $("#item_lista_texto").val(r.item_lista_servico ? `${r.item_lista_codigo || r.item_lista_servico} - ${r.item_lista_descricao || ""}` : "").attr("title", r.item_lista_descricao || "");
    carregarTributacoes(r.item_lista_servico, r.tributacao_municipio_id);
    atualizarAplicacaoServicos();
    atualizarAplicacaoCidades();
    atualizarRetencao();
}

async function carregar(codigo, duplicando = false) {
    const r = await api_get_id("/regra_iss/", codigo);
    if (!r || typeof r !== "object" || !r.descricao) {
        Swal.fire({ icon: "error", title: "Regra de ISS não encontrada" }).then(voltar);
        return;
    }
    preencher(r, duplicando);
    if (duplicando) {
        alterado = true;
        toastr["info"](`Altere as condições, os serviços ou as cidades: não pode haver duas regras iguais.${copiaSemItensOcultos({ filiais: r.itens_ocultos })}`, "Nova regra a partir da nº " + codigo, { timeOut: 8000 });
    }
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const problemas = [];
    if (!$("#descricao").val().trim()) {
        $("#descricao").addClass("is-invalid");
        problemas.push("Informe a descrição.");
    }
    const aliquota = Number(($("#aliq_issqn").val().trim() || "0").replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(aliquota) || aliquota < 0 || aliquota > 100) {
        $("#aliq_issqn").addClass("is-invalid");
        problemas.push("A alíquota do ISS deve ficar entre 0 e 100%.");
    }
    if ($("#aplic_serv").val() === "E" && !itens.length) problemas.push(`Inclua ao menos um item em ${(tiposItem[tipoItem()] || "itens").toLowerCase()} (aplicação específica).`);
    if (ocultos && ($("#aplic_serv").val() !== "E" || tipoItem() !== "F")) problemas.push(`A regra também vale para ${textoItensOcultos(ocultos, "filiais")}: mantenha a aplicação específica por filiais.`);
    if (recursos.cidades && $("#aplicacao_cidade").val() === "ESPECIFICA" && !cidades.length) problemas.push("Inclua ao menos uma cidade (aplicação específica nas cidades).");
    if (!problemas.length) return true;
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` })
        .then(() => $(".is-invalid").first().trigger("focus"));
    return false;
}

function dadosDaTela() {
    const dados = Object.fromEntries(Object.keys(SELECTS).map((campo) => [campo, $("#" + campo).val()]));
    return {
        ...dados,
        descricao: $("#descricao").val().trim(),
        aliq_issqn: ($("#aliq_issqn").val().trim() || "0").replace(/\./g, "").replace(",", "."),
        item_lista_servico: Number($("#item_lista_servico").val()) || 0,
        tributacao_municipio_id: Number($("#tributacao_municipio_id").val()) || 0,
        itens: dados.aplic_serv === "E" ? itens.map((i) => String(i.codigo)) : [],
        cidades: dados.aplicacao_cidade === "ESPECIFICA" ? cidades.map(({ codigo_ibge, codigo_servico_municipio, codigo_beneficio_municipio }) => ({ codigo_ibge, codigo_servico_municipio, codigo_beneficio_municipio })) : [],
    };
}

async function salvar(modo) {
    if (!validar() || !seguranca.podeSalvar()) return;
    const dados = { ...dadosDaTela(), ...seguranca.extras() };

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os problemas, inclusive regra repetida); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/regra_iss/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/regra_iss/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a regra de ISS");
        return;
    }

    alterado = false;
    if (await seguranca.concluir(resultado)) return;
    toastr["success"](modo === "edit" ? "Regra de ISS atualizada." : "Regra de ISS cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

function ligarEventos(modo) {
    $("#form-regra-iss").on("input change", "input, select", marcarAlterado);
    $("#aplic_serv").on("change", atualizarAplicacaoServicos);
    $("#subaplic_serv").data("anterior", $("#subaplic_serv").val()).on("change", async function () {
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
        atualizarAplicacaoServicos();
    });
    $("#aplicacao_cidade").on("change", atualizarAplicacaoCidades);
    $("#resp_retencao_iss").on("change", atualizarRetencao);
    $("#btn_incluir_item").on("click", abrirInclusaoItem);
    $("#btn_incluir_cidade").on("click", abrirInclusaoCidade);
    $("#btn_item_lista").on("click", abrirBuscaItemLista);
    $("#item_lista_texto").on("click", () => !leitura && abrirBuscaItemLista());
    $("#btn_limpar_item_lista").on("click", () => escolherItemLista(null));
    $("#tabela_itens").on("click", ".btn-remover-item", function () {
        itens.splice(Number($(this).data("indice")), 1);
        marcarAlterado();
        desenharItens();
    });
    $("#tabela_cidades").on("click", ".btn-remover-cidade", function () {
        cidades.splice(Number($(this).data("indice")), 1);
        marcarAlterado();
        desenharCidades();
    });
    $("#tabela_cidades").on("input", ".campo-cidade", function () {
        cidades[Number($(this).data("indice"))][$(this).data("campo")] = this.value.trim();
    });
    $("#btn_salvar").on("click", () => salvar(modo));
    $("#descricao, #aliq_issqn").on("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            salvar(modo);
        }
    });
    $("#aliq_issqn").on("blur", function () {
        const valor = Number(this.value.trim().replace(/\./g, "").replace(",", "."));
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
        if (!leitura) await carregarFiliais();

        const origem = $("#form-regra-iss").data("origem");
        if (modo !== "create") {
            await carregar($("#id").val());
            iniciarHistorico({ tabela: "regras_issqn", registroId: $("#id").val() });
        } else if (origem) {
            await carregar(origem, true);
        } else {
            $("#aliq_issqn").val(aliquotaBr(0));
            CONDICOES.forEach((campo) => $("#" + campo).val(PADROES[campo] || "*"));
            atualizarAplicacaoServicos();
            atualizarAplicacaoCidades();
            atualizarRetencao();
            carregarTributacoes(0);
        }
        if (modo !== "create") avisarPendente({ imposto: "ISS", regra: $("#id").val(), antesDe: "#form-regra-iss" });
        if (leitura) return;

        seguranca = await iniciarRegraImposto({
            imposto: "ISS", codigo: modo === "edit" ? $("#id").val() : null, tela: "general/iss_rules", coletar: dadosDaTela, validar, salvar: () => salvar(modo),
        });
        ligarEventos(modo);
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
