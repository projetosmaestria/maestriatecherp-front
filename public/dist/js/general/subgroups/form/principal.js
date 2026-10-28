import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { escapar } from "../utils/listagem.js";

let alterado = false;

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = { descricao: { rotulo: "Descrição", obrigatorio: true }, descricao_reduzida: { rotulo: "Descrição reduzida" } };

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor.toUpperCase();
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.cod_grupo = Number($("#cod_grupo").val()) || 0;
    return dados;
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
    if (!d.cod_grupo) pendentes.unshift({ campo: "#cod_grupo_texto", texto: "Grupo" });
    if (!pendentes.length) return true;

    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar(modo) {
    if (!validar()) return;

    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/subgrupo/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/subgrupo/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o subgrupo");
        return;
    }
    alterado = false;
    const id = resultado.dados.id;
    toastr["success"](modo === "edit" ? "Subgrupo atualizado." : `Subgrupo cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/subgroups/view/" + id), 600);
}

function definirGrupo(codigo, texto) {
    $("#cod_grupo").val(codigo || "");
    $("#cod_grupo_texto").val(codigo ? texto : "").removeClass("is-invalid");
}

function buscarGrupo() {
    abrirBusca({
        titulo: "Grupo de produtos",
        endpoint: "/grupo/",
        params: { ativo: "S" },
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.nome, subtitulo: `${Number(g.qtd_subgrupos) || 0} subgrupo(s) · ${Number(g.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (g) => { definirGrupo(g.codigo, `${g.codigo} - ${g.nome}`); alterado = true; },
    });
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/subgrupo/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Subgrupo não encontrado." }, "Subgrupo não disponível");
        location.href = urlBase() + "/general/subgroups";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    $("#ativo").prop("checked", r.ativo !== "N");
    const qtd = Number(r.qtd_produtos) || 0;
    $("#uso").text(qtd ? `${qtd.toLocaleString("pt-BR")} produto(s)` : "Nenhum produto");
    definirGrupo(r.cod_grupo, `${r.cod_grupo} - ${r.grupo_nome || ""}`);
    $("#codigo_grupo").text(r.codigo);
    return true;
}

export function iniciarFormulario(modo) {
    $(async function () {
        if (modo !== "create") {
            if (!(await carregar())) return;
            iniciarHistorico({ tabela: "subgrupos", registroId: $("#id").val() });
        }
        if (modo === "create" && $("#cod_grupo").val()) {
            // Aberto pelo botão "Novo subgrupo" do grupo
            const grupo = await api_get("/grupo/" + $("#cod_grupo").val(), {}).catch(() => null);
            if (grupo && grupo.codigo) definirGrupo(grupo.codigo, `${grupo.codigo} - ${grupo.nome}`);
            else definirGrupo("", "");
        }
        if (modo === "view") return;

        $("#form-cadastro").on("click", ".btn-buscar, .campo-busca", buscarGrupo);
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("keydown", "input", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar(modo);
            }
        });
        $("#form-cadastro").on("input change", "input, select", () => (alterado = true));
        $("#ativo").on("change", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $("#descricao").trigger("focus");
    });
}
