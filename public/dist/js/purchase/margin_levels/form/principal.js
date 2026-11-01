import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;
// Nível em uso: a sigla não pode mudar (os produtos guardam a letra)
let siglaTravada = false;

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    return {
        sigla: $("#sigla").val().trim().toUpperCase(),
        descricao: $("#descricao").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.sigla) pendentes.push({ campo: "#sigla", texto: "Sigla" });
    else if (!/^[A-Z]$/.test(d.sigla)) pendentes.push({ campo: "#sigla", texto: "Sigla: use uma única letra, de A a Z" });
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/nivel/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/nivel/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o nível de margem");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Nível de margem atualizado." : `Nível ${resultado.dados.sigla} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/purchase/margin_levels/view/" + resultado.dados.codigo), 600);
}

const quantidade = (n, singular, plural) => {
    const q = Number(n) || 0;
    return q ? `${q.toLocaleString("pt-BR")} ${q === 1 ? singular : plural}` : "Nenhum";
};
const percentual = (v) => `${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%`;

async function carregar(modo) {
    const resultado = await api_requisicao("GET", "/nivel/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Nível de margem não encontrado." }, "Nível de margem não disponível");
        location.href = urlBase() + "/purchase/margin_levels";
        return false;
    }
    const r = resultado.dados;
    $("#sigla").val(r.sigla || "");
    $("#descricao").val(r.descricao || "");
    $("#ativo").prop("checked", r.ativo !== "N");

    $("#uso_produtos").text(quantidade(r.qtd_produtos, "produto", "produtos"));
    $("#uso_precos").text(quantidade(r.qtd_precos, "preço", "preços"));
    $("#uso_tabelas").text(Number(r.qtd_tabelas) ? quantidade(r.qtd_tabelas, "tabela", "tabelas") : "Nenhuma");
    const tabelas = Array.isArray(r.tabelas) ? r.tabelas : [];
    if (tabelas.length) {
        $("#lista_tabelas").html(tabelas.map((t) => `<tr><td><div class="grid-titulo">${escapar(t.descricao || "Tabela " + t.tabela)}</div><div class="grid-subtitulo">Tabela nº ${escapar(t.tabela)}</div></td><td class="text-right grid-numero">${percentual(t.lbv)}</td></tr>`).join(""));
        $("#bloco_tabelas").removeClass("d-none");
    }
    const emUso = ["qtd_produtos", "qtd_precos", "qtd_tabelas"].some((c) => Number(r[c]) > 0);
    $("#uso_aviso").text(emUso
        ? "Em uso: este nível não pode ser excluído nem ter a sigla trocada. Se não for mais usado, desmarque \"Nível ativo\" para que ele deixe de ser oferecido no cadastro de produtos. O LBV padrão de cada tabela é definido no cadastro da tabela de preços."
        : "Sem uso: pode ser excluído pela listagem.");

    // Em uso: a API recusa a troca da sigla; a tela já avisa e trava o campo
    siglaTravada = emUso;
    if (siglaTravada && modo === "edit") {
        $("#sigla").prop("readonly", true);
        $("#sigla_alerta").removeClass("d-none").text("Nível em uso: a sigla não pode ser alterada.");
    }
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar(modo))) return;
            iniciarHistorico({ tabela: "niveis", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        // Sigla é um código padronizado: só letras, sempre maiúscula
        $("#sigla").on("input", function () {
            if (siglaTravada) return;
            const letra = $(this).val().replace(/[^a-zA-Z]/g, "").slice(0, 1).toUpperCase();
            if ($(this).val() !== letra) $(this).val(letra);
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input", function () {
            alterado = true;
            // Campo corrigido deixa de ficar vermelho
            $(this).removeClass("is-invalid");
        });
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $(siglaTravada ? "#descricao" : "#sigla").trigger("focus");
    });
}
