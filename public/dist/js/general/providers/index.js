import { criarListagem, ATIVIDADES } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesFornecedor, definirChamadaCapital } from "./utils/acoes.js";

const CHAVE_FILTROS = "fornecedores_filtros";
const CHAVE_AVANCADO = "fornecedores_filtro_avancado";
let filtroAvancado = null;

const escapar = (texto) => $("<div>").text(texto).html();

/** Lista os fornecedores em uso que impediram a exclusão (nenhum dos selecionados é excluído). */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhum dos selecionados foi excluído. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Fornecedor com movimento ou vínculo não pode ser excluído: desmarque-o e exclua os demais, ou abra o cadastro e marque a situação como inativo.</p>`;
    return Swal.fire({
        icon: "warning",
        title: "Fornecedor em uso",
        html,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        ativo: $("#filtro_ativo").val(),
        ativ_empr: $("#filtro_ativ_empr").val(),
        estado: $("#filtro_estado").val(),
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_ativo").val(salvos.ativo ?? "S");
        $("#filtro_ativ_empr").val(salvos.ativ_empr || "");
        $("#filtro_estado").val(salvos.estado || "");
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativos");
    if (f.ativo === "N") partes.push("inativos");
    if (f.ativ_empr) partes.push(ATIVIDADES[f.ativ_empr].toLowerCase());
    if (f.estado) partes.push(f.estado);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "fornecedor" : "fornecedores";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

$(async function () {
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do fornecedor (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "fornecedores",
        catalogo: "/fornecedor/filtros",
        nomeSingular: "fornecedor",
        nomePlural: "fornecedores",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/fornecedor/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    // Opções que dependem da base: com o módulo Shopping, o agrupamento na chamada de capital entra no "Mais ações"
    const opcoesBase = api_requisicao("GET", "/fornecedor/parametros").then((r) => definirChamadaCapital(r.ok && r.dados && r.dados.chamada_capital));
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("fornecedores"), opcoesBase]);

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#txtCopiarClientes").text(qtd ? `Copiar para clientes (${qtd})` : "Copiar filtrados para clientes");
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "fornecedores", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_ativo, #filtro_ativ_empr, #filtro_estado").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("S");
        $("#filtro_ativ_empr").val("");
        $("#filtro_estado").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do fornecedor: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesFornecedor();
    const painel = criarPainelDetalhe({ chave: "fornecedores", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-providers", grid: "#datatable-fornecedor", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/general/providers/view/" + codigo; },
    });

    $("#datatable-list-providers").on("change", "#datatable-fornecedor input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Ação do "Mais ações" que alterou o fornecedor (ex.: chamada de capital): atualiza a grid e a prévia aberta
    $(document).on("fornecedor:atualizado", (e, codigo) => {
        tabela.ajax.reload(null, false);
        if (painel.atual() === String(codigo)) painel.abrir(codigo);
    });

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se algum selecionado estiver em uso, a API não exclui nenhum e responde 409 com os que impedem
        const resultado = await api_requisicao("DELETE", "/fornecedor/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }

        toastr["success"](resultado.mensagem || "Fornecedor(es) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Cópia para o cadastro de clientes (002.19): os selecionados ou, sem seleção, os filtrados. A prévia mostra quantos
    // serão cadastrados, ligados ao cliente de mesmo CPF/CNPJ e ignorados; a API grava e, se forem muitos, segue em segundo plano
    $("#btnCopiarClientes").on("click", async () => {
        const selecionados = tabela.column(0).checkboxes.selected().toArray();
        const corpo = selecionados.length ? { codigos: selecionados } : { filtros: lerFiltros() };
        const previa = await api_requisicao("POST", "/fornecedor/copiar-clientes/previa", corpo);
        if (!previa.ok) return avisarErroApi(previa, "Não foi possível conferir os fornecedores");
        const p = previa.dados;
        const n = (v) => Number(v || 0).toLocaleString("pt-BR");
        const ignorados = p.exemplos.ignorar.map((i) => `<li>${escapar(`${i.codigo} - ${i.nome}`)}: ${escapar(i.texto)}${i.detalhe ? ` (${escapar(i.detalhe)})` : ""}</li>`).join("");
        const html = `
            <p class="text-left mb-2">${n(p.total)} fornecedor${p.total === 1 ? "" : "es"} ${selecionados.length ? "selecionado" + (p.total === 1 ? "" : "s") : "nos filtros atuais"}:</p>
            <ul class="text-left mb-2">
                <li><b>${n(p.criar)}</b> cliente${p.criar === 1 ? " novo será cadastrado" : "s novos serão cadastrados"} com os dados do fornecedor</li>
                <li><b>${n(p.ligar)}</b> ${p.ligar === 1 ? "será ligado ao cliente que já tem" : "serão ligados ao cliente que já tem"} o mesmo CPF/CNPJ</li>
                <li><b>${n(p.ignorar)}</b> ignorado${p.ignorar === 1 ? "" : "s"}${p.motivos.length ? ": " + p.motivos.map((m) => `${escapar(m.texto.toLowerCase())} (${n(m.quantidade)})`).join(", ") : ""}</li>
            </ul>
            ${ignorados ? `<details class="text-left small mb-2"><summary>Ver os ignorados${p.ignorar > p.exemplos.ignorar.length ? ` (primeiros ${p.exemplos.ignorar.length})` : ""}</summary><ul class="mb-0 mt-1">${ignorados}</ul></details>` : ""}
            ${p.criar + p.ligar ? `<p class="text-left small text-muted mb-0">A cópia não pode ser desfeita: os clientes cadastrados podem ser inativados depois.${p.segundo_plano ? " Como são muitos, ela continua em segundo plano e o sino avisa quando terminar." : ""}</p>` : ""}`;
        if (!(p.criar + p.ligar)) return Swal.fire({ icon: "info", title: "Nada a copiar", html, confirmButtonText: "Entendi" });
        const confirmacao = await Swal.fire({
            icon: "question", title: "Copiar para clientes", html, showCancelButton: true, focusCancel: true,
            confirmButtonText: `Copiar ${n(p.criar + p.ligar)}`, cancelButtonText: "Cancelar",
        });
        if (!confirmacao.isConfirmed) return;
        const r = await api_requisicao("POST", "/fornecedor/copiar-clientes", corpo);
        if (!r.ok) return avisarErroApi(r, "Não foi possível copiar os fornecedores para clientes");
        if (r.status === 202) {
            toastr["info"](r.mensagem || "A cópia continua em segundo plano; o sino avisa quando terminar.", "Copiando");
            return;
        }
        const x = r.dados;
        await Swal.fire({
            icon: x.falhas.length ? "warning" : "success",
            title: "Cópia concluída",
            html: `<ul class="text-left mb-2"><li><b>${n(x.criados)}</b> cliente(s) cadastrado(s)</li><li><b>${n(x.ligados)}</b> ligado(s) ao cliente de mesmo CPF/CNPJ</li><li><b>${n(x.ignorados)}</b> ignorado(s)</li></ul>`
                + (x.falhas.length ? `<p class="text-left small mb-1"><b>Não copiados:</b></p><ul class="text-left small mb-0">${x.falhas.slice(0, 20).map((f) => `<li>${escapar(f)}</li>`).join("")}</ul>` : "")
                + `<p class="small mb-0 mt-2"><a href="${window.base_url || ""}/general/clients">Abrir Clientes</a></p>`,
            confirmButtonText: "Entendi",
        });
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Relatório em PDF (botão Imprimir do desktop): ordem e agrupar por cidade; os filtros são os da tela
    const opcoesRelatorio = async () => {
        const r = await Swal.fire({
            title: "Relatório de fornecedores",
            html: `<div class="text-left">
                <p class="small text-muted">Sai com os fornecedores dos filtros aplicados na tela.</p>
                <div class="form-group"><label for="rel_ordem">Ordem</label>
                    <select id="rel_ordem" class="form-control">
                        <option value="grid">Como na grid</option>
                        <option value="nome">Alfabética</option>
                        <option value="codigo">Por código</option>
                    </select></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rel_agrupar_cidade">
                    <label class="custom-control-label" for="rel_agrupar_cidade">Agrupar por cidade</label></div>
            </div>`,
            showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
            preConfirm: () => ({ ordem_relatorio: $("#rel_ordem").val(), agrupar_cidade: $("#rel_agrupar_cidade").is(":checked") ? "1" : "0" }),
        });
        return r.isConfirmed ? r.value : null;
    };

    // Exporta todos os fornecedores com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", async function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const relatorio = formato === "pdf" ? await opcoesRelatorio() : {};
        if (!relatorio) return;
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), ...relatorio };
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome_exibicao", direcao });
        const url = `${window.base_url || ""}/general/providers/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
