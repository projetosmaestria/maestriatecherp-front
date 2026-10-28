import { api_get_id } from "../../../helpers/api/get_id.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { situacaoCnh } from "../utils/listagem.js";

let alterado = false;
let veiculos = []; // [{ codigo, placa, marca, modelo, ano, frota }]
let leitura = false;

function urlBase() {
    return window.base_url || "";
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const soDigitos = (v) => String(v || "").replace(/\D/g, "");

function formatarCpf(valor) {
    const d = soDigitos(valor).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

function cpfValido(cpf) {
    if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
    for (const tamanho of [9, 10]) {
        let soma = 0;
        for (let i = 0; i < tamanho; i++) soma += Number(cpf[i]) * (tamanho + 1 - i);
        if ((soma * 10) % 11 % 10 !== Number(cpf[tamanho])) return false;
    }
    return true;
}

// Aviso abaixo da validade: vencida ou vencendo nos próximos 30 dias
function avisarValidade() {
    const validade = $("#validade").val();
    const s = situacaoCnh(validade);
    const avisos = { danger: "CNH vencida.", warning: "A CNH vence nos próximos 30 dias." };
    $("#alerta_validade").toggleClass("d-none", !avisos[s.cor]).text(avisos[s.cor] || "");
}

function renderizarVeiculos() {
    const linhas = veiculos.map((v, i) => `
        <tr>
            <td><span class="grid-titulo grid-numero">${escapar(v.placa)}</span></td>
            <td>${escapar([v.marca, v.modelo].filter(Boolean).join(" / ")) || '<span class="grid-subtitulo">—</span>'}</td>
            <td class="grid-numero">${escapar(v.ano) || "—"}</td>
            <td>${escapar(v.frota) || "—"}</td>
            ${leitura ? "" : `<td class="text-right"><button type="button" class="btn btn-sm btn-light border btn-remover-veiculo" data-indice="${i}" title="Remover veículo"><i class="fas fa-times text-danger"></i></button></td>`}
        </tr>`);
    $("#tabela_veiculos tbody").html(linhas.join(""));
    $("#tabela_veiculos").toggleClass("d-none", !veiculos.length);
    $("#veiculos_vazio").toggleClass("d-none", veiculos.length > 0);
    $("#resumo_veiculos").text(veiculos.length ? `· ${veiculos.length}` : "");
}

function abrirBuscaVeiculo() {
    abrirBusca({
        titulo: "Adicionar veículo",
        endpoint: "/veiculos/",
        placeholder: "Placa, frota ou código",
        ordem: { campo: "placa", ordem: "asc" },
        item: (v) => ({
            codigo: v.codigo,
            titulo: v.placa,
            subtitulo: [v.marca && v.marca.descricao, v.modelo && v.modelo.descricao].filter(Boolean).join(" / "),
            detalhes: [
                v.ano ? { icone: "fa-calendar", texto: `Ano ${v.ano}` } : null,
                v.frota ? { icone: "fa-truck", texto: `Frota ${v.frota}` } : null,
            ].filter(Boolean),
        }),
        aoSelecionar: (v) => {
            if (veiculos.some((x) => String(x.codigo) === String(v.codigo))) {
                toastr["info"](`O veículo ${v.placa} já está na lista.`);
                return;
            }
            veiculos.push({
                codigo: v.codigo,
                placa: v.placa,
                marca: v.marca && v.marca.descricao,
                modelo: v.modelo && v.modelo.descricao,
                ano: v.ano,
                frota: v.frota,
            });
            veiculos.sort((a, b) => String(a.placa).localeCompare(String(b.placa)));
            alterado = true;
            renderizarVeiculos();
        },
    });
}

function preencher(m) {
    $("#nome").val(m.nome || "");
    $("#cpf").val(formatarCpf(m.cpf));
    $("#cnh").val(m.cnh || "");
    $("#categoria").val(m.categoria || "");
    $("#validade").val(m.validade || "");
    veiculos = (m.veiculos || []).map((v) => ({ ...v }));
    renderizarVeiculos();
    avisarValidade();
}

function coletar() {
    return {
        nome: $("#nome").val().trim(),
        cpf: soDigitos($("#cpf").val()),
        cnh: soDigitos($("#cnh").val()),
        categoria: $("#categoria").val(),
        validade: $("#validade").val(),
        veiculos: veiculos.map((v) => v.codigo),
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    $("#alerta_cpf").addClass("d-none");

    const d = coletar();
    if (!d.nome) pendentes.push({ campo: "#nome", texto: "Nome" });
    if (!cpfValido(d.cpf)) {
        pendentes.push({ campo: "#cpf", texto: "CPF válido" });
        if (d.cpf) $("#alerta_cpf").removeClass("d-none");
    }
    if (!/^\d{9,11}$/.test(d.cnh)) pendentes.push({ campo: "#cnh", texto: "Número da CNH (9 a 11 dígitos)" });
    if (!d.categoria) pendentes.push({ campo: "#categoria", texto: "Categoria da CNH" });
    if (!d.validade) pendentes.push({ campo: "#validade", texto: "Validade da CNH" });

    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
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
    const dados = coletar();
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/motorista/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/motorista/", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar o motorista");
        return;
    }

    alterado = false;
    toastr["success"](modo === "edit" ? "Motorista atualizado." : "Motorista cadastrado.", "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/drivers"), 600);
}

async function carregar() {
    const m = await api_get_id("/motorista/", $("#id").val());
    if (!m || typeof m !== "object" || !m.nome) {
        Swal.fire({ icon: "error", title: "Motorista não encontrado" }).then(() => (location.href = urlBase() + "/general/drivers"));
        return;
    }
    preencher(m);
}

export function iniciarFormulario(modo) {
    $(function () {
        leitura = modo === "view";
        renderizarVeiculos();

        if (modo !== "create") {
            carregar();
            iniciarHistorico({ tabela: "cad_motorista", registroId: $("#id").val() });
        }
        if (leitura) return;

        $("#cpf").on("input", function () {
            $(this).val(formatarCpf($(this).val()));
            $("#alerta_cpf").addClass("d-none");
        });
        $("#cpf").on("blur", function () {
            const cpf = soDigitos($(this).val());
            $("#alerta_cpf").toggleClass("d-none", !cpf || cpfValido(cpf));
        });
        $("#cnh").on("input", function () {
            $(this).val(soDigitos($(this).val()).slice(0, 11));
        });
        $("#validade").on("change", avisarValidade);
        $("#btn_adicionar_veiculo").on("click", abrirBuscaVeiculo);
        $("#tabela_veiculos").on("click", ".btn-remover-veiculo", function () {
            veiculos.splice(Number($(this).data("indice")), 1);
            alterado = true;
            renderizarVeiculos();
        });

        $("#form-motorista").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-motorista").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#nome").trigger("focus");
    });
}
