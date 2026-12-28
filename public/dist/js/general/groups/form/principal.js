import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { iniciarFotosCadastro } from "../../../helpers/fotos_cadastro.js";
import { escapar } from "../utils/listagem.js";
import { itensMenu, ligarAcoes, abrirSecaoFotos } from "../utils/acoes.js";

/*
 * Cadastro de grupo (criar, editar e visualizar). Site = NO_SITE (fila das integrações ao gravar, na API);
 * fotos em seção recolhível (helpers/fotos_cadastro.js), gravadas na hora pela API (/grupo/:id/fotos);
 * o código no MaestriaTech Marketplace só aparece e só é enviado com a integração ligada (GET /grupo/contexto).
 */

let alterado = false;
let integracoes = {};

// Campos de texto gravados pela tela; os marcados como obrigatórios entram na validação
const CAMPOS = { nome: { rotulo: "Nome", obrigatorio: true }, nome_reduzido: { rotulo: "Nome reduzido" } };

function urlBase() {
    return window.base_url || "";
}

function coletar() {
    const dados = {};
    Object.keys(CAMPOS).forEach((campo) => {
        const valor = String($("#" + campo).val() ?? "").trim();
        dados[campo] = valor;
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    dados.categoria_produto_id = Number($("#categoria_produto_id").val()) || 0;
    // Em branco usa o padrão da empresa; 0 = no mesmo dia
    const tempo = String($("#tempo_compra_dias").val() ?? "").trim();
    dados.tempo_compra_dias = tempo === "" ? null : tempo;
    dados.no_site = $("#no_site").is(":checked") ? "S" : "N";
    dados.gerar_loteproducao = $("#gerar_loteproducao").is(":checked") ? "S" : "N";
    if (integracoes.plug4market) dados.plug4market_id = String($("#plug4market_id").val() ?? "").trim();
    return dados;
}

// Categorias ativas (e a gravada no grupo, mesmo inativa)
async function carregarCategorias(selecionada = 0) {
    const resposta = await api_get("/categoria/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#categoria_produto_id").append(lista
        .filter((c) => c.ativo !== "N" || Number(c.codigo) === Number(selecionada))
        .map((c) => `<option value="${c.codigo}">${escapar(c.descricao)}</option>`).join(""));
    $("#categoria_produto_id").val(String(selecionada || 0));
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = Object.entries(CAMPOS).filter(([campo, c]) => c.obrigatorio && !d[campo]).map(([campo, c]) => ({ campo: "#" + campo, texto: c.rotulo }));
    if (d.tempo_compra_dias !== null && !/^\d{1,3}$/.test(d.tempo_compra_dias)) pendentes.push({ campo: "#tempo_compra_dias", texto: "Tempo de compra (dias): número inteiro de 0 a 999 ou em branco" });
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
        ? await api_requisicao("PUT", "/grupo/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/grupo/", coletar());
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');

    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar o grupo");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Grupo atualizado." : `Grupo ${id} cadastrado.`, "Sucesso");
    setTimeout(() => (location.href = urlBase() + "/general/groups/view/" + id), 600);
}

// Subgrupos do grupo (somente consulta)
async function carregarSubgrupos() {
    const resposta = await api_get("/subgrupo/", { cod_grupo: $("#id").val(), limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    $("#resumo_lista").text(lista.length ? `(${lista.length})` : "");
    if (!lista.length) {
        $("#lista_status").text(resposta ? "Nenhum subgrupo neste grupo." : "Não foi possível carregar os subgrupos.");
        return;
    }
    $("#lista_status").addClass("d-none");
    $("#lista_vinculos").html(`
        <table class="table grid-padrao mb-0">
            <thead><tr><th>Cód.</th><th>Subgrupo</th><th>Produtos</th><th>Situação</th></tr></thead>
            <tbody>${lista.map((s) => `
                <tr class="linha-link" data-href="${urlBase()}/general/subgroups/view/${s.id}" style="cursor:pointer">
                    <td class="grid-numero">${escapar(s.codigo)}</td>
                    <td><div class="grid-titulo">${escapar(s.descricao)}</div></td>
                    <td class="grid-numero">${Number(s.qtd_produtos) || 0}</td>
                    <td>${s.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'}</td>
                </tr>`).join("")}
            </tbody>
        </table>`);
    $("#lista_vinculos").on("click", ".linha-link", function () { location.href = $(this).data("href"); });
}

async function carregar() {
    const resultado = await api_requisicao("GET", "/grupo/" + $("#id").val());
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Grupo não encontrado." }, "Grupo não disponível");
        location.href = urlBase() + "/general/groups";
        return false;
    }
    const r = resultado.dados;
    Object.keys(CAMPOS).forEach((campo) => $("#" + campo).val(r[campo] ?? ""));
    $("#tempo_compra_dias").val(r.tempo_compra_dias ?? "");
    $("#ativo").prop("checked", r.ativo !== "N");
    $("#no_site").prop("checked", r.no_site === "S");
    $("#gerar_loteproducao").prop("checked", r.gerar_loteproducao === "S");
    $("#plug4market_id").val(r.plug4market_id || "");
    $("#menu_mais_acoes").html(itensMenu(r));
    await carregarCategorias(r.categoria_produto_id);
    const produtos = Number(r.qtd_produtos) || 0;
    const subgrupos = Number(r.qtd_subgrupos) || 0;
    $("#uso").text(`${produtos.toLocaleString("pt-BR")} produto(s) · ${subgrupos} subgrupo(s)`);
    return true;
}

/** Integrações ligadas: o código no MaestriaTech Marketplace só com ela ativa. */
async function carregarContexto() {
    const r = await api_requisicao("GET", "/grupo/contexto");
    integracoes = (r.ok && r.dados && r.dados.integracoes) || {};
    $("#card_integracoes").toggleClass("d-none", !integracoes.plug4market);
}

export function iniciarFormulario(modo) {
    $(async function () {
        await carregarContexto();
        if (modo !== "create") {
            if (!(await carregar())) return;
            ligarAcoes();
            carregarSubgrupos();
            iniciarHistorico({ tabela: "cad_pgru", registroId: $("#id").val() });
            // Fotos do grupo: gravam na hora (também na visualização), conforme a permissão 011.03 conferida na API
            iniciarFotosCadastro({
                caminho: `/grupo/${$("#id").val()}/fotos`,
                ids: { lista: "#lista_fotos_grupo", qtd: "#fotos_grupo_qtd", situacao: "#fotos_grupo_situacao", aviso: "#fotos_grupo_aviso", botao: "#btn_incluir_foto_grupo", arquivo: "#foto_grupo_arquivo" },
                avisoPermissao: () => $("#grupo_fotos").attr("data-aviso-fotos") || "",
                texto: "Foto do grupo",
            });
            if (location.hash === "#fotos") abrirSecaoFotos();
        } else {
            await carregarCategorias(0);
        }
        if (modo === "view") return;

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
        $("#nome").trigger("focus");
    });
}
