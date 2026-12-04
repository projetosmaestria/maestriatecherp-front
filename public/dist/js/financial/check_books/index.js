import { abrirBusca, escapar } from "../../helpers/modal_busca.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Financeiro > Cadastros > Talões de cheques (desktop: FINANCEIRO/CadCheq.pas).
 * Conta + primeiro e último cheque → "Listar cheques" mostra as folhas (destacando os números já cadastrados na conta)
 * → "Gravar talão" cadastra todas de uma vez na API (/talao_cheque), que confere permissão, conta e repetidos de novo.
 */

const LIMITE_POR_TALAO = 500;

let previaAtual = null; // última prévia listada; null quando os campos mudaram depois dela
let alterado = false;

const hojeLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const numero = (id) => parseInt($("#" + id).val(), 10) || 0;
const quantidade = () => (numero("primeiro") && numero("ultimo") >= numero("primeiro") ? numero("ultimo") - numero("primeiro") + 1 : 0);
const pedido = () => ({ conta: $("#conta").val(), primeiro: numero("primeiro"), ultimo: numero("ultimo"), data: $("#data").val() });
const textoConta = (c) => `${c.codigo} - ${c.nome}`;
const plural = (n, um, varios) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

// ---------- Conta ----------

function escolherConta() {
    abrirBusca({
        titulo: "Conta do talão",
        endpoint: "/talao_cheque/contas",
        placeholder: "Nome, banco, agência, conta ou código",
        item: (c) => ({
            titulo: c.nome,
            subtitulo: [c.banco && `Banco ${c.banco}`, c.agencia && `Ag. ${c.agencia}`, c.conta_corrente && `C/C ${c.conta_corrente}`].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-building", texto: c.empresa }, { icone: "fa-hashtag", texto: `cód. ${c.codigo}` }],
        }),
        aoSelecionar: (c) => {
            $("#conta").val(c.codigo);
            $("#conta-texto").text(textoConta(c)).removeClass("is-invalid");
            camposMudaram();
            $("#primeiro").trigger("focus");
        },
        aoLimpar: () => {
            $("#conta").val("");
            $("#conta-texto").text("");
            camposMudaram();
        },
        temValor: () => !!$("#conta").val(),
    });
}

// ---------- Validação ----------

function validar() {
    const pendencias = [];
    $(".is-invalid").removeClass("is-invalid");
    const marcar = (id, texto) => {
        $("#" + id).addClass("is-invalid");
        pendencias.push(texto);
    };

    if (!$("#conta").val()) marcar("conta-texto", "Conta");
    if (!$("#data").val()) marcar("data", "Data de cadastro");
    if (!numero("primeiro")) marcar("primeiro", "Primeiro cheque");
    if (!numero("ultimo")) marcar("ultimo", "Último cheque");
    if (numero("primeiro") && numero("ultimo") && numero("ultimo") < numero("primeiro")) marcar("ultimo", "O último cheque deve ser maior ou igual ao primeiro");
    if (quantidade() > LIMITE_POR_TALAO) marcar("ultimo", `No máximo ${LIMITE_POR_TALAO} cheques por vez (a sequência tem ${quantidade()})`);

    if (pendencias.length) {
        Swal.fire({
            icon: "warning",
            title: "Confira os campos",
            html: "<ul class='text-left mb-0'>" + pendencias.map((p) => `<li>${escapar(p)}</li>`).join("") + "</ul>",
        }).then(() => {
            const primeiro = $(".is-invalid").first();
            if (primeiro.length) {
                primeiro[0].scrollIntoView({ behavior: "smooth", block: "center" });
                primeiro.trigger("focus");
            }
        });
    }
    return pendencias.length === 0;
}

// ---------- Prévia ----------

function camposMudaram() {
    alterado = true;
    previaAtual = null;
    $("#quantidade").val(quantidade() ? quantidade().toLocaleString("pt-BR") : "");
    $("#grid_talao").prop("hidden", true).find("tbody").empty();
    $("#resumo_talao").text('Clique em "Listar cheques" para conferir antes de gravar.');
}

function desenharPrevia(previa) {
    const linhas = previa.cheques.map((c) => `
        <tr class="${c.codigo_existente ? "table-warning" : ""}">
            <td class="grid-numero"><span class="grid-titulo">${escapar(c.numero)}</span></td>
            <td class="grid-numero">${escapar(c.banco)}</td>
            <td class="grid-numero">${escapar(c.agencia)}</td>
            <td class="grid-numero">${escapar(c.conta_corrente)}</td>
            <td>${c.codigo_existente
                ? `<span class="badge badge-warning">Já cadastrado</span> <span class="grid-subtitulo">cód. ${escapar(c.codigo_existente)}</span>`
                : '<span class="badge badge-success">Novo</span>'}</td>
        </tr>`);
    $("#grid_talao").prop("hidden", false).find("tbody").html(linhas.join(""));

    const repetidos = previa.repetidos
        ? ` · <b>${plural(previa.repetidos, "número já cadastrado", "números já cadastrados")}</b> nesta conta (destacados)`
        : "";
    $("#resumo_talao").html(`${plural(previa.quantidade, "cheque", "cheques")} na conta ${escapar(previa.conta.nome)}${repetidos}.`);
}

async function listar() {
    if (!validar()) return null;
    const resultado = await api_requisicao("GET", "/talao_cheque/previa?" + new URLSearchParams(pedido()).toString());
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível listar os cheques");
        return null;
    }
    previaAtual = resultado.dados;
    desenharPrevia(previaAtual);
    return previaAtual;
}

// ---------- Gravação ----------

async function confirmarGravacao(previa) {
    const { isConfirmed } = await Swal.fire({
        icon: "question",
        title: "Gravar talão",
        html: `Cadastrar <b>${plural(previa.quantidade, "cheque", "cheques")}</b> na conta <b>${escapar(previa.conta.nome)}</b>?`,
        showCancelButton: true,
        confirmButtonText: "Gravar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
    });
    if (!isConfirmed || !previa.repetidos) return isConfirmed;

    // Como o desktop (chamado 47551), número repetido pode ser gravado, mas com uma confirmação a mais
    const segunda = await Swal.fire({
        icon: "warning",
        title: "Números já cadastrados",
        html: `${plural(previa.repetidos, "número já está cadastrado", "números já estão cadastrados")} nesta conta (destacados na lista).<br><br>Gravar mesmo assim? Eles ficarão repetidos em Cheques emitidos.`,
        showCancelButton: true,
        confirmButtonText: "Gravar com repetidos",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
    });
    return segunda.isConfirmed;
}

async function gravar() {
    if (!validar()) return;
    const previa = previaAtual || (await listar());
    if (!previa || !(await confirmarGravacao(previa))) return;

    const $botao = $("#btn_gravar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const resultado = await api_requisicao("POST", "/talao_cheque", { ...pedido(), confirmar_repetidos: previa.repetidos > 0 });
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Gravar talão');

    if (!resultado.ok) {
        // 409: alguém cadastrou números da sequência depois da prévia; lista de novo para mostrar quais
        if (resultado.status === 409) await listar();
        avisarErroApi(resultado, "Não foi possível gravar o talão");
        return;
    }

    toastr["success"](resultado.dados.message, "Sucesso");
    limpar();
}

function limpar() {
    $("#conta").val("");
    $("#conta-texto").text("");
    $("#primeiro, #ultimo").val("");
    $("#data").val(hojeLocal());
    camposMudaram();
    alterado = false;
    $("#conta-buscar").trigger("focus");
}

// ---------- Início ----------

$(function () {
    $("#data").val(hojeLocal());

    $("#conta-buscar").on("click", escolherConta);
    $("#conta-texto").on("click", escolherConta).on("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            escolherConta();
        }
    });
    $("#primeiro, #ultimo").on("input", function () {
        $(this).val($(this).val().replace(/\D/g, ""));
        camposMudaram();
    });
    $("#data").on("change", camposMudaram);
    $("#btn_listar").on("click", listar);
    $("#btn_gravar").on("click", gravar);

    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
});
