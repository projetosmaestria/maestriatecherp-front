import { CADASTROS, hoje } from "./utils/cadastros.js";
import { criarGrid } from "./utils/grid.js";
import { abrirFormulario, modoAbrir, inativar } from "./utils/formulario.js";
import { iniciarSimulacao } from "./utils/simular.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Cadastros > Alçadas de aprovação (1021): abas Níveis, Regras, Aprovadores, Substitutos,
 * Motivos de reprovação e Simular. Cadastros na API (/alcadas/{entidade}); formulários em modal.
 * ?aba=<entidade>&abrir=<id> abre a aba e o registro (links do Log de usuário).
 */

const CHAVE_ABA = "alcadas_aba";
const CHAVE_FILTROS = "alcadas_filtros";
const grids = {};
let abaAtual = "niveis";

const $painel = (aba) => $(`.aba-alcada[data-painel="${aba}"]`);

function lerFiltros(aba) {
    const $p = $painel(aba);
    return { texto: String($p.find(".filtro-texto").val() || "").trim(), situacao: String($p.find(".filtro-situacao").val() ?? "") };
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(Object.fromEntries(Object.keys(CADASTROS).map((a) => [a, lerFiltros(a)]))));
        sessionStorage.setItem(CHAVE_ABA, abaAtual);
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {};
        Object.entries(salvos).forEach(([aba, f]) => {
            if (!CADASTROS[aba] || !f) return;
            $painel(aba).find(".filtro-texto").val(f.texto || "");
            $painel(aba).find(".filtro-situacao").val(f.situacao ?? "");
        });
        return sessionStorage.getItem(CHAVE_ABA);
    } catch (e) { return null; }
}

/** Parâmetros da API: substitutos não têm "ativo" (a situação é filtrada no navegador). */
const paramsApi = (aba) => {
    const f = lerFiltros(aba);
    return aba === "substitutos" ? { texto: f.texto } : { texto: f.texto, ativo: f.situacao };
};

function filtroLocal(aba) {
    if (aba !== "substitutos") return () => true;
    return (r) => {
        const s = lerFiltros(aba).situacao;
        if (s === "abertos") return r.cancelado !== "S" && String(r.fim || "") >= hoje();
        if (s === "cancelados") return r.cancelado === "S";
        return true;
    };
}

function resumo(aba, total, resposta) {
    const f = lerFiltros(aba);
    const $r = $painel(aba).find(".tela-resumo");
    if (resposta && !resposta.ok) {
        $r.text(resposta.status === 403 ? "Sem permissão para consultar" : "Não foi possível carregar");
        if (resposta.status !== 403) avisarErroApi(resposta, "Não foi possível carregar");
        return;
    }
    const situacao = $painel(aba).find(`.filtro-situacao option[value="${f.situacao}"]`).text();
    const partes = [`${total.toLocaleString("pt-BR")} ${total === 1 ? "registro" : "registros"}`, situacao];
    if (f.texto) partes.push(`"${f.texto}"`);
    $r.text(partes.filter(Boolean).join(" · "));
}

async function excluir(aba, r) {
    const cfg = CADASTROS[aba];
    const confirmacao = await Swal.fire({
        icon: "warning", title: `Excluir ${cfg.singular}?`, text: cfg.rotulo(r),
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!confirmacao.isConfirmed) return;
    const resultado = await api_requisicao("DELETE", `/alcadas/${aba}/${r.id}`);
    if (resultado.ok) {
        toastr["success"]("Registro excluído.", "Alçadas de aprovação");
        grids[aba].recarregar();
        return;
    }
    // Em uso: a API lista os vínculos (409); o caminho é inativar
    const temAtivo = cfg.campos.some((c) => c.id === "ativo");
    if (resultado.status === 409 && temAtivo && r.ativo !== "N") {
        const usos = resultado.dados && Array.isArray(resultado.dados.usos) ? resultado.dados.usos : [];
        const escolha = await Swal.fire({
            icon: "warning", title: "Não foi possível excluir",
            html: `${escapar(resultado.mensagem)}${usos.length ? `<ul class="text-left mt-2 mb-0">${usos.map((u) => `<li>${escapar(u)}</li>`).join("")}</ul>` : ""}`,
            showCancelButton: true, confirmButtonText: "Inativar", cancelButtonText: "Fechar",
        });
        if (!escolha.isConfirmed) return;
        const inat = await inativar({ entidade: aba, cfg, id: r.id });
        if (!inat.ok) { avisarErroApi(inat, "Não foi possível inativar"); return; }
        toastr["success"]("Registro inativado.", "Alçadas de aprovação");
        grids[aba].recarregar();
        return;
    }
    avisarErroApi(resultado, "Não foi possível excluir");
}

function abrir(aba, id, modo = modoAbrir()) {
    abrirFormulario({ entidade: aba, cfg: CADASTROS[aba], id, modo, aoGravar: () => grids[aba].recarregar() });
}

function mostrarAba(aba) {
    abaAtual = aba;
    $("#abas_alcadas .nav-link").each(function () {
        const ativa = $(this).data("aba") === aba;
        $(this).toggleClass("active", ativa).attr("aria-selected", ativa ? "true" : "false");
    });
    $(".aba-alcada").addClass("d-none");
    $painel(aba).removeClass("d-none");
    const cadastro = !!CADASTROS[aba];
    $(".so-cadastro").toggleClass("d-none", !cadastro);
    if (cadastro) {
        $("#btnNovo span").text(CADASTROS[aba].novo);
        grids[aba].recarregar().then(() => grids[aba].tabela.columns.adjust().responsive.recalc());
    } else {
        $("#sim_valor").trigger("focus");
    }
    guardarFiltros();
}

$(function () {
    const salva = restaurarFiltros();

    Object.entries(CADASTROS).forEach(([aba, cfg]) => {
        const $p = $painel(aba);
        grids[aba] = criarGrid({
            entidade: aba, cfg, $tabela: $(`#grid_${aba}`),
            filtros: () => paramsApi(aba),
            filtrarLocal: filtroLocal(aba),
            aoCarregar: (total, resposta) => resumo(aba, total, resposta),
            aoAbrir: (id) => abrir(aba, id),
            aoEditar: (id) => abrir(aba, id, "editar"),
            aoExcluir: (r) => excluir(aba, r),
        });
        let temporizador = null;
        const recarregar = () => { guardarFiltros(); grids[aba].recarregar(); };
        $p.find(".filtro-texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
        $p.find(".filtro-situacao").on("change", recarregar);
        $p.find(".btn-limpar").on("click", () => {
            $p.find(".filtro-texto").val("");
            const $s = $p.find(".filtro-situacao");
            $s.val($s.find("option").first().val());
            recarregar();
            $p.find(".filtro-texto").trigger("focus");
        });
    });

    iniciarSimulacao();

    $("#abas_alcadas").on("click", ".nav-link", function (e) {
        e.preventDefault();
        mostrarAba($(this).data("aba"));
    });

    // O botão sem a permissão 1021.02 tem data-sem-permissao (o template mostra o aviso antes deste clique)
    $("#btnNovo").on("click", () => abrir(abaAtual, null, "novo"));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!CADASTROS[abaAtual]) return;
        const formato = $(this).data("formato");
        const f = lerFiltros(abaAtual);
        const ids = grids[abaAtual].selecionados();
        const params = new URLSearchParams({ aba: abaAtual, texto: f.texto, [abaAtual === "substitutos" ? "situacao" : "ativo"]: f.situacao });
        if (ids.length) params.set("ids", ids.join(","));
        abrirExportacao({
            url: `${window.base_url || ""}/financial/approval_levels/exportar/${formato}?${params}`,
            formato, total: ids.length || grids[abaAtual].total(),
            titulo: `Alçadas de aprovação - ${$(`#abas_alcadas [data-aba="${abaAtual}"]`).text().trim()}`,
        });
    });

    $("#btnSincronizar").on("click", async () => {
        const ok = await Swal.fire({
            icon: "question", title: "Sincronizar a aprovação agora?",
            html: "Inclui na aprovação os títulos a pagar lançados desde a data de corte das empresas com a alçada ativa e refaz as cadeias que aguardam a primeira decisão.<br><small class=\"text-muted\">A rotina automática faz o mesmo a cada 2 minutos.</small>",
            showCancelButton: true, confirmButtonText: "Sincronizar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
        const r = await api_requisicao("POST", "/alcadas/sincronizar", {});
        if (!r.ok) { avisarErroApi(r, "Não foi possível sincronizar"); return; }
        const { incluidos = 0, montados = 0, erros = [] } = r.dados || {};
        const lista = Array.isArray(erros) ? erros : [];
        Swal.fire({
            icon: lista.length ? "warning" : "success",
            title: "Sincronização concluída",
            html: `<p class="mb-1">Títulos incluídos na aprovação: <strong>${Number(incluidos) || 0}</strong></p>
                <p class="mb-${lista.length ? 2 : 0}">Cadeias montadas ou refeitas: <strong>${Number(montados) || 0}</strong></p>
                ${lista.length ? `<p class="mb-1">Títulos com problema (${lista.length}):</p><ul class="text-left small mb-0">${lista.slice(0, 10).map((x) => `<li>Título ${escapar(x.titulo)}: ${escapar(x.erro)}</li>`).join("")}${lista.length > 10 ? `<li>e mais ${lista.length - 10}…</li>` : ""}</ul>` : ""}`,
        });
        if (CADASTROS[abaAtual]) grids[abaAtual].recarregar();
    });

    // Aba inicial: a do link (?aba=), a última usada ou Níveis; ?abrir= abre o registro (links do Log de usuário)
    const url = new URLSearchParams(location.search);
    const pedida = url.get("aba");
    const inicial = [pedida, salva].find((a) => a && (CADASTROS[a] || a === "simular")) || "niveis";
    // As grids das abas escondidas são montadas sem largura: carregam ao abrir a aba
    mostrarAba(inicial);
    if (CADASTROS[inicial] && Number(url.get("abrir"))) abrir(inicial, Number(url.get("abrir")));
});
