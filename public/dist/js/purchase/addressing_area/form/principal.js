import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { abrirTelaFiltrada, condicaoEm, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Formulário da área de endereçamento (criar, editar e visualizar), API /enderecamento_area.
 * A empresa vem do setor de estoque (a API confere: 422 se não bater); descrição única por setor de estoque;
 * com endereços, o setor de estoque não pode ser trocado. Avisos da API (ex.: inativar com setores ativos) aparecem
 * depois de salvar.
 */

let alterado = false;
const setores = new Map(); // código -> { nome, ativo, empresa }

const urlBase = () => window.base_url || "";

// Setores de estoque das empresas liberadas; a empresa com o nome pelo parâmetro "Nome das empresas nas listas"
// (o mesmo da listagem, vindo do catálogo do filtro avançado)
async function carregarSetores() {
    const [r, catalogo] = await Promise.all([
        api_get("/setor/", { limit: 500, offset: 0 }).catch(() => null),
        api_get("/enderecamento_area/filtros", {}).catch(() => null),
    ]);
    const campoEmpresa = ((catalogo && catalogo.campos) || []).find((c) => c.campo === "empresa");
    const nomes = new Map(((campoEmpresa && campoEmpresa.opcoes) || []).map((o) => [String(o.valor), o.texto]));
    const lista = r && Array.isArray(r.data) ? r.data : [];
    lista.sort((a, b) => String(a.nome).localeCompare(String(b.nome)));
    for (const s of lista) {
        const f = s.filial && typeof s.filial === "object" ? s.filial : null;
        const empresa = f ? nomes.get(String(f.codigo)) || `${f.codigo} - ${String(f.nome_fantasia || f.razao_social || "").trim()}` : (s.empresa_nome || "");
        setores.set(String(s.codigo), { nome: String(s.nome || "").trim(), ativo: s.ativo, empresa });
        const texto = `${String(s.nome || "").trim()}${empresa ? ` — ${empresa}` : ""}${s.ativo === "N" ? " (inativo)" : ""}`;
        $("#setor_id").append(new Option(texto, s.codigo));
    }
}

function mostrarEmpresa() {
    const s = setores.get(String($("#setor_id").val()));
    $("#empresa_nome").val(s ? s.empresa : "");
}

function preencher(a) {
    $("#descricao").val(a.descricao || "");
    if (a.setor_id && !setores.has(String(a.setor_id))) {
        // Setor de outra empresa ou fora da lista: mostra o gravado
        setores.set(String(a.setor_id), { nome: a.setor_nome || "", ativo: "S", empresa: a.empresa_nome || "" });
        $("#setor_id").append(new Option(`${a.setor_nome || `Setor ${a.setor_id}`}${a.empresa_nome ? ` — ${a.empresa_nome}` : ""}`, a.setor_id));
    }
    $("#setor_id").val(a.setor_id ? String(a.setor_id) : "");
    $("#empresa_nome").val(a.empresa_nome || "");
    $("#exige_qtd_min_max").prop("checked", a.exige_qtd_min_max === "S");
    $("#ativo").prop("checked", a.ativo !== "N");

    const n = (v) => (Number(v) || 0).toLocaleString("pt-BR");
    const link = (acao, texto, qtd) => (qtd
        ? `<a href="#" data-ver="${acao}" ${avisoPermissao(acao) ? `data-sem-permissao="${escapar(avisoPermissao(acao))}"` : ""}>${texto}</a>`
        : texto);
    $("#uso_setores").html(`<i class="fas fa-th text-muted mr-1"></i>${link("setores", `${n(a.qtd_setores)} setor(es) de endereçamento`, a.qtd_setores)}`);
    $("#uso_enderecos").html(`<i class="fas fa-map-marker-alt text-muted mr-1"></i>${link("enderecos", `${n(a.qtd_enderecos)} endereço(s)`, a.qtd_enderecos)}`);
    $("#uso_area").off("click").on("click", "[data-ver]", function (e) {
        e.preventDefault();
        if ($(this).data("sem-permissao")) return;
        const condicao = condicaoEm("area", a.codigo, a.descricao);
        if ($(this).data("ver") === "enderecos") abrirTelaFiltrada({ chave: "enderecos", rota: "purchase/addressing", condicao, filtros: { ativo: "" } });
        else abrirTelaFiltrada({ chave: "setores_enderecamento", rota: "purchase/addressing_sector", condicao, filtros: { ativo: "" } });
    });
    // Com endereços, o setor de estoque não muda (a API recusa): fica travado e explicado
    if (Number(a.qtd_enderecos) > 0) {
        $("#setor_id").prop("disabled", true);
        $("#ajuda_setor").text("A área já tem endereços: o setor de estoque não pode ser trocado (crie outra área).");
    }
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(),
        setor_id: $("#setor_id").val(),
        exige_qtd_min_max: $("#exige_qtd_min_max").is(":checked") ? "S" : "N",
        ativo: $("#ativo").is(":checked") ? "S" : "N",
    };
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (!d.setor_id) pendentes.push({ campo: "#setor_id", texto: "Setor de estoque" });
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
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/enderecamento_area/" + $("#id").val(), dados)
        : await api_requisicao("POST", "/enderecamento_area", dados);
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a área");
        return;
    }
    alterado = false;
    const voltar = () => (location.href = urlBase() + "/purchase/addressing_area");
    const avisos = (resultado.dados && resultado.dados.avisos) || [];
    if (avisos.length) {
        Swal.fire({ icon: "info", title: "Área salva", html: avisos.map((a) => `<p class="mb-1">${escapar(a)}</p>`).join("") }).then(voltar);
        return;
    }
    toastr["success"](modo === "edit" ? "Área atualizada." : "Área cadastrada.", "Sucesso");
    setTimeout(voltar, 600);
}

async function carregar() {
    const r = await api_requisicao("GET", "/enderecamento_area/" + $("#id").val());
    if (!r.ok || !r.dados || !r.dados.codigo) {
        Swal.fire({ icon: "error", title: "Área não encontrada", text: r.mensagem || "" }).then(() => (location.href = urlBase() + "/purchase/addressing_area"));
        return;
    }
    preencher(r.dados);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarSetores();
        if (modo !== "create") {
            await carregar();
            iniciarHistorico({ tabela: "enderecamento_area", registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#setor_id").on("change", mostrarEmpresa);
        $("#form-area").on("input change", () => (alterado = true));
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-area").on("keydown", "input", (e) => {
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
        if (modo === "create") $("#descricao").trigger("focus");
    });
}
