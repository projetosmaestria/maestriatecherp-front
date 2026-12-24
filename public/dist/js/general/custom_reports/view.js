import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { iniciarHistorico } from "../../helpers/historico.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";
import { API, ROTA, ligarAcoes, itensMenu } from "./utils/acoes.js";
import { mostrarResultado, linhasDoArquivo } from "./utils/resultado.js";
import { desenharPeriodo, lerPeriodo, periodoIncompleto } from "./utils/periodo.js";

/*
 * Relatório aberto: pergunta o período e os valores marcados com "perguntar ao usar", mostra o resultado (até 200 linhas)
 * e exporta tudo em XLSX, CSV ou PDF com as mesmas respostas. Sem perguntas em aberto, gera ao entrar.
 */

const LIMITE_PDF = 5000;

/** Condições com "perguntar", na mesma ordem em que a API as numera (services/relatorios/definicao.js). */
function perguntas(g) {
    return ((g && g.itens) || []).flatMap((i) => (Array.isArray(i.itens) ? perguntas(i) : i.perguntar ? [i] : []));
}

$(async function () {
    const id = $("#id").val();
    const sair = () => { location.href = `${base()}/${ROTA}`; };
    const resposta = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
    if (!resposta.ok) { await avisarErroApi(resposta, "Relatório não disponível"); sair(); return; }
    let r = resposta.dados;
    let filtro = null;
    let usado = null;      // respostas do resultado na tela: a exportação sai igual a ele
    let resultado = null;

    const cabecalho = () => {
        $("#titulo_relatorio").text(r.nome);
        $("#subtitulo_relatorio").text(r.descricao || r.fonte_nome);
        $("#menu_relatorio").html(itensMenu(r));
    };
    cabecalho();
    document.title = r.nome;
    iniciarHistorico({ tabela: "relatorio_personalizado", registroId: id });
    ligarAcoes("body", {
        registro: () => r,
        aoConcluir: async (acao) => {
            if (acao === "excluir") { sair(); return; }
            const novo = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
            if (novo.ok) { r = novo.dados; cabecalho(); }
        },
    });
    if (r.bloqueado) {
        $("#resultado_relatorio").html(`<div class="alert alert-warning mb-0">${r.bloqueado}</div>`);
        return;
    }

    /* ---------------- perguntas */

    const condicoes = perguntas(r.definicao.filtro);
    const perguntaPeriodo = r.definicao.periodo && r.definicao.periodo.perguntar === "S";
    if (condicoes.length || perguntaPeriodo) {
        const cat = await api_requisicao("GET", `${API}/fontes/${encodeURIComponent(r.fonte)}`);
        if (!cat.ok) { await avisarErroApi(cat, "Não foi possível abrir o relatório"); sair(); return; }
        if (perguntaPeriodo) {
            desenharPeriodo($("#pergunta_periodo"), r.definicao.periodo, { periodos: cat.dados.periodos, aoMudar: () => {} });
            const data = cat.dados.datas.find((d) => d.valor === r.definicao.periodo.data);
            $(".cr-nome-data").text(data ? `(${data.texto.toLowerCase()})` : "");
        }
        if (condicoes.length) {
            filtro = criarFiltroAvancado({ painel: "#pergunta_filtro", embutido: true, fixo: true, carregar: async () => ({ campos: cat.dados.filtros }) });
            await filtro.usar({ op: "E", itens: condicoes });
        }
        $("#card_perguntas").removeClass("d-none");
    }

    function lerRespostas() {
        const falta = [];
        const saida = {};
        if (perguntaPeriodo) {
            saida.periodo = lerPeriodo($("#pergunta_periodo"));
            if (periodoIncompleto(saida.periodo)) falta.push("Informe as datas do período");
        }
        if (filtro) {
            falta.push(...filtro.pendencias(true));
            const def = filtro.rascunho();
            saida.respostas = Object.fromEntries(((def && def.itens) || []).map((c, i) => [i, c.valor]));
        }
        return { falta, saida };
    }

    async function gerar({ avisar = true } = {}) {
        const { falta, saida } = lerRespostas();
        if (falta.length) {
            if (avisar) {
                filtro && filtro.pendencias(true, true);
                Swal.fire({ icon: "warning", title: "Complete as perguntas", html: `<ul class="text-left mb-0">${falta.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
            } else $("#resultado_relatorio").html('<p class="cr-vazio">Responda acima e clique em <b>Gerar relatório</b>.</p>');
            return;
        }
        $("#btn_gerar").prop("disabled", true);
        $("#resultado_relatorio").html('<p class="cr-vazio"><span class="spinner-border spinner-border-sm mr-1"></span> Gerando o relatório…</p>');
        const x = await api_requisicao("POST", `${API}/executar`, { id: Number(id), ...saida }, { silencioso: true });
        $("#btn_gerar").prop("disabled", false);
        resultado = x.ok ? x.dados : null;
        usado = x.ok ? saida : null;
        $("#btn_exportar").prop("disabled", !x.ok || !x.dados.geral.quantidade);
        if (x.ok) mostrarResultado($("#resultado_relatorio"), x.dados);
        else $("#resultado_relatorio").html(`<div class="alert alert-warning mb-0">${[403, 422, 503].includes(x.status) && x.mensagem ? x.mensagem : "Não foi possível gerar o relatório agora. Tente de novo em instantes."}</div>`);
    }
    $("#form-perguntas").on("submit", (e) => { e.preventDefault(); gerar(); });

    /* ---------------- exportação */

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (this.hasAttribute("data-sem-permissao") || !resultado) return;
        const formato = $(this).data("formato");
        const total = linhasDoArquivo(resultado);
        if (formato === "pdf" && total > LIMITE_PDF) {
            Swal.fire({ icon: "info", title: "Relatório grande para PDF", text: `O PDF comporta até ${LIMITE_PDF.toLocaleString("pt-BR")} linhas e este relatório tem ${total.toLocaleString("pt-BR")}. Use a planilha Excel ou o CSV, ou reduza o período.`, confirmButtonText: "Entendi" });
            return;
        }
        const params = new URLSearchParams({ relatorio: id });
        if (usado.periodo) params.set("periodo", JSON.stringify(usado.periodo));
        if (usado.respostas) { params.set("respostas", JSON.stringify(usado.respostas)); params.set("respostas_texto", filtro.descreverRascunho()); }
        abrirExportacao({ url: `${base()}/${ROTA}/exportar/${formato}?${params}`, formato, total, titulo: r.nome });
    });

    gerar({ avisar: false });
});
