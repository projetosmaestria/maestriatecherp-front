import { api_get } from "../../../helpers/api/get.js";
import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_post } from "../../../helpers/api/post.js";
import { api_put } from "../../../helpers/api/put.js";
import { api_delete } from "../../../helpers/api/delete.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { corParaHex, hexParaCor } from "../../status/utils/cores.js";
import { criarBuscas, definir, textos } from "./buscas.js";

let alterado = false;

// Campos de texto/seleção com o mesmo nome na tela e na API
const CAMPOS = [
    "placa", "uf_placa", "renavam", "frota", "ano", "combustivel", "tipo_proprietario", "peso", "tara", "controle_revisao", "observacoes",
    "tipo_rodado", "tipo_carroceria", "proprietario_rntrc", "reboque_placa", "reboque_uf", "reboque_renavam", "reboque_tipo_carroceria",
    "reboque_capacidade", "reboque_tara", "reboque_tipo_proprietario", "reboque_proprietario_rntrc",
];
const BUSCAS = ["marca_id", "modelo_id", "tipo_veiculo", "cliente_id", "transportadora_id", "device_id", "proprietario_id", "reboque_proprietario_id"];

function urlBase() {
    return window.base_url || "";
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const soAlfanumerico = (v) => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const placaValida = (p) => /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p);
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") ? d.slice(0, 10).split("-").reverse().join("/") : "");
const numero = (v) => (Number(v) ? Number(v).toLocaleString("pt-BR") : "");

// Combustível gravado por outra tela (ex.: "FLEX") continua visível até ser trocado
function definirCombustivel(valor) {
    const $c = $("#combustivel");
    if (valor && !$c.find(`option[value="${valor.replace(/"/g, "")}"]`).length) $c.append(new Option(`${valor} (valor antigo)`, valor));
    $c.val(valor || "OUTRO");
}

function preencher(v) {
    CAMPOS.forEach((c) => {
        if (v[c] !== undefined && v[c] !== null) $("#" + c).val(String(v[c]));
    });
    definirCombustivel(v.combustivel);
    ["peso", "tara", "reboque_capacidade", "reboque_tara"].forEach((c) => $("#" + c).val(Number(v[c]) ? Number(v[c]) : ""));
    $("#cor").val(corParaHex(v.cor));

    if (v.marca && v.marca_id) definir("marca_id", v.marca_id, textos.marca({ codigo: v.marca_id, descricao: v.marca.descricao }));
    if (v.modelo && v.modelo_id) definir("modelo_id", v.modelo_id, textos.modelo({ codigo: v.modelo_id, descricao: v.modelo.descricao }));
    if (v.cliente_id && v.cliente && v.cliente.nome) definir("cliente_id", v.cliente_id, textos.cliente(v.cliente));
    if (v.transportadora) definir("transportadora_id", v.transportadora.codigo, textos.fornecedor(v.transportadora));
    if (v.proprietario) definir("proprietario_id", v.proprietario.codigo, textos.fornecedor(v.proprietario));
    if (v.reboque_proprietario) definir("reboque_proprietario_id", v.reboque_proprietario.codigo, textos.fornecedor(v.reboque_proprietario));
    if (v.tipo_veiculo_dados) definir("tipo_veiculo", v.tipo_veiculo_dados.codigo, textos.simples(v.tipo_veiculo_dados));
    if (v.dispositivo) definir("device_id", v.dispositivo.codigo, textos.simples(v.dispositivo));
    $("#modelo_id_texto").attr("placeholder", "Selecione o modelo");

    // Abre "Transporte" quando há dado preenchido lá
    if (v.reboque_placa || v.proprietario || v.tipo_rodado !== "06" || v.tipo_carroceria !== "00" || v.proprietario_rntrc) $("#secao_transporte").addClass("show");

    // Manutenção (somente leitura, vem do SAX desktop)
    const manutencao = { info_ult_atendimento: dataBr(v.ult_atendimento), info_ult_km: numero(v.ult_km), info_ult_revisao: [dataBr(v.ult_revisao), v.ult_km_rev ? `${numero(v.ult_km_rev)} km` : ""].filter(Boolean).join(" · "), info_horimetro: [numero(v.ultimo_horimetro), dataBr(v.data_ultimo_horimetro)].filter(Boolean).join(" em ") };
    if (Object.values(manutencao).some(Boolean)) {
        Object.entries(manutencao).forEach(([id, texto]) => $("#" + id).text(texto || "—"));
        $("#manutencao_info").removeClass("d-none");
    }
    avisarPesos();
}

function coletar() {
    const dados = {};
    CAMPOS.forEach((c) => (dados[c] = $("#" + c).val()));
    BUSCAS.forEach((c) => (dados[c] = $("#" + c).val() || 0));
    dados.placa = soAlfanumerico(dados.placa);
    dados.reboque_placa = soAlfanumerico(dados.reboque_placa);
    dados.cor = hexParaCor($("#cor").val());
    return dados;
}

// Aviso (não bloqueia): pesos abaixo de 50 kg costumam ter sido digitados em toneladas
function avisarPesos() {
    const baixos = ["peso", "tara"].filter((c) => Number($("#" + c).val()) > 0 && Number($("#" + c).val()) < 50);
    $("#alerta_peso").toggleClass("d-none", !baixos.length)
        .text(baixos.length ? "Peso ou tara abaixo de 50 kg: confira se o valor foi digitado em quilos (e não em toneladas)." : "");
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!placaValida(d.placa)) pendentes.push({ campo: "#placa", texto: "Placa (ABC1234 ou ABC1D23)" });
    if (!d.marca_id) pendentes.push({ campo: "#marca_id_texto", texto: "Marca" });
    if (!d.modelo_id) pendentes.push({ campo: "#modelo_id_texto", texto: "Modelo" });
    const limite = new Date().getFullYear() + 1;
    if (d.ano && (!/^\d{4}$/.test(d.ano) || d.ano < 1950 || d.ano > limite)) pendentes.push({ campo: "#ano", texto: `Ano (de 1950 a ${limite})` });
    if (d.reboque_placa && !placaValida(d.reboque_placa)) pendentes.push({ campo: "#reboque_placa", texto: "Placa do reboque", secao: "#secao_transporte" });

    if (!pendentes.length) return true;

    pendentes.forEach((p) => {
        $(p.campo).addClass("is-invalid");
        if (p.secao) $(p.secao).collapse("show");
    });
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${p.texto}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const dados = JSON.stringify(coletar());
    let resposta = null;

    try {
        resposta = modo === "edit" ? await api_put("/veiculos/", $("#id").val(), dados) : await api_post("/veiculos/", dados);
    } catch (e) {
        resposta = e && e.status ? e : null;
    }

    const restaurarBotao = () => $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (resposta === "HTTP error: 403" || (resposta instanceof Error && resposta.status === 403)) {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Sem permissão", text: `Seu usuário não tem a permissão ${modo === "edit" ? "Alterar (006.03)" : "Novo (006.02)"} em Veículos.` });
        return;
    }
    if (resposta === "HTTP error: 422" || resposta instanceof Error) {
        restaurarBotao();
        Swal.fire({ icon: "warning", title: "Não foi possível salvar", text: resposta instanceof Error ? resposta.message : "Já existe um veículo com esta placa, ou há dados inválidos." });
        return;
    }
    if (!resposta || typeof resposta !== "object") {
        restaurarBotao();
        Swal.fire({ icon: "error", title: "Não foi possível salvar o veículo", text: "Os dados continuam na tela. Verifique a conexão e tente novamente." });
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Veículo atualizado." : "Veículo cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/vehicles"), 600);
}

// ---------- Observações do veículo (obs_vei) ----------

// avisoExcluir: texto do "Acesso Negado" quando falta a permissão 006.07 (o botão continua visível)
function itemObservacao(o, avisoExcluir) {
    const quando = [dataBr(o.data), o.hora].filter(Boolean).join(" às ");
    return `
        <li class="historico-item">
            <div class="historico-cabecalho">
                <strong>${escapar(o.usuario || `Usuário ${o.usuario_id}`)}</strong>
                <span class="text-muted">${escapar(quando)}</span>
                ${Number(o.contador) ? `<span class="badge badge-light border">${numero(o.contador)}</span>` : ""}
                <button type="button" class="btn btn-sm btn-link text-danger ml-auto p-0 ${avisoExcluir ? "" : "btn-excluir-obs"}" ${avisoExcluir ? `data-sem-permissao="${escapar(avisoExcluir)}"` : `data-codigo="${o.codigo}"`} title="Excluir observação"><i class="fas fa-trash-alt"></i></button>
            </div>
            <div>${escapar(o.observacao)}</div>
        </li>`;
}

async function carregarObservacoes() {
    const avisoExcluir = $("#secao_obs").attr("data-aviso-excluir") || "";
    const resposta = await api_get(`/veiculos/${$("#id").val()}/observacoes`, {}).catch(() => null);
    if (!resposta || !Array.isArray(resposta.data)) {
        $("#obs_status").removeClass("d-none").text("Não foi possível carregar as observações.");
        return;
    }
    $("#resumo_obs").text(resposta.data.length ? `(${resposta.data.length})` : "");
    $("#obs_status").toggleClass("d-none", resposta.data.length > 0).text("Nenhuma observação registrada.");
    $("#lista_obs").html(resposta.data.map((o) => itemObservacao(o, avisoExcluir)).join(""));
}

function iniciarObservacoes() {
    if (!$("#secao_obs").length) return;
    let carregado = false;
    $("#secao_obs").on("show.bs.collapse", () => {
        if (carregado) return;
        carregado = true;
        carregarObservacoes();
    });

    $("#btn_incluir_obs").on("click", async () => {
        const observacao = $("#nova_obs").val().trim();
        if (!observacao) {
            $("#nova_obs").addClass("is-invalid").trigger("focus");
            return;
        }
        try {
            await api_post(`/veiculos/${$("#id").val()}/observacoes`, JSON.stringify({ observacao }));
            $("#nova_obs").val("").removeClass("is-invalid");
            toastr["success"]("Observação incluída.");
            carregarObservacoes();
        } catch (e) {
            toastr["error"](e && e.status === 403 ? "Seu usuário não tem a permissão Alterar (006.03) em Veículos." : (e && e.message) || "Não foi possível incluir a observação.");
        }
    });
    $("#nova_obs").on("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            $("#btn_incluir_obs").trigger("click");
        }
    });

    $("#lista_obs").on("click", ".btn-excluir-obs", async function () {
        const confirmacao = await Swal.fire({ icon: "question", title: "Excluir esta observação?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar" });
        if (!confirmacao.isConfirmed) return;
        const resposta = await api_delete(`/veiculos/${$("#id").val()}/observacoes/`, $(this).data("codigo"));
        if (typeof resposta === "string" && resposta.startsWith("HTTP error")) {
            toastr["error"](resposta === "HTTP error: 403" ? "Seu usuário não tem a permissão Excluir observações (006.07)." : "Não foi possível excluir a observação.");
            return;
        }
        toastr["success"]("Observação excluída.");
        carregarObservacoes();
    });
}

async function carregar() {
    const v = await api_get_id("/veiculos/", $("#id").val());
    if (!v || typeof v !== "object" || !v.placa) {
        Swal.fire({ icon: "error", title: "Veículo não encontrado" }).then(() => (location.href = urlBase() + "/general/vehicles"));
        return;
    }
    preencher(v);
}

export function iniciarFormulario(modo) {
    $(function () {
        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_veic", registroId: $("#id").val() });
            iniciarObservacoes();
        }
        if (modo === "view") return;

        // Trocar a marca limpa o modelo (o modelo precisa ser da marca escolhida)
        const buscas = criarBuscas({
            aoTrocarMarca: () => {
                definir("modelo_id", "", "");
                $("#modelo_id_texto").attr("placeholder", $("#marca_id").val() ? "Selecione o modelo" : "Selecione a marca primeiro");
            },
        });
        $("#form-veiculo").on("click", ".btn-buscar, .campo-busca", function () {
            const nome = $(this).data("campo");
            if (buscas[nome]) buscas[nome]();
        });
        $("#form-veiculo").on("click", ".btn-limpar", function () {
            const nome = $(this).data("campo");
            definir(nome, "", "");
            if (nome === "marca_id") definir("modelo_id", "", "");
            alterado = true;
        });

        $("#placa, #reboque_placa").on("input", function () {
            $(this).val($(this).val().toUpperCase());
        });
        $("#renavam, #reboque_renavam, #proprietario_rntrc, #reboque_proprietario_rntrc").on("input", function () {
            $(this).val($(this).val().replace(/\D/g, ""));
        });
        $("#peso, #tara").on("change", avisarPesos);

        $("#form-veiculo").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-veiculo").on("keydown", "input:not(#nova_obs)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        if (modo === "create") {
            $("#tipo_rodado").val("06");
            $("#tipo_carroceria, #reboque_tipo_carroceria").val("00");
            $("#reboque_tipo_proprietario").val("1");
            $("#combustivel").val("OUTRO");
            $("#placa").trigger("focus");
        }
    });
}
