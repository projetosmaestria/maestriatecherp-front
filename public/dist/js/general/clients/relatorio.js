import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/*
 * Relatório de clientes (botão Imprimir do SAX desktop): filtros do desktop, tipo de relatório e geração.
 * Até o limite da tela (data-limite, 1.000 clientes) o arquivo sai na hora; acima disso é gerado em segundo
 * plano (general/clients/relatorio/agendar + processar) e o sino de notificações avisa quando estiver pronto.
 * Filtros guardados em sessionStorage; a listagem pode mandar os seus em "clientes_relatorio_listagem".
 */

const CHAVE = "clientes_relatorio_filtros";
const CHAVE_LISTAGEM = "clientes_relatorio_listagem";
const base = () => window.base_url || "";
const $form = $("#form-relatorio");
const LIMITE = Number($form.data("limite")) || 1000;
const DICAS = {
    simples: "Uma linha por cliente: código, nome, CPF/CNPJ, cidade, telefone, vendedor e última compra.",
    detalhada: "Endereço completo, telefones, e-mail, vendedor, rede/grupo, atividade e datas de cada cliente.",
    ficha: "Uma ficha por cliente com todos os dados do cadastro, endereços de cobrança e entrega e veículos.",
    contatos: "Os contatos cadastrados de cada cliente: nome, setor, telefones, e-mail e nascimento.",
};
let listagem = null;
let opcoes = null;

const campos = () => $form.find("input[name], select[name]").toArray();
const data = (v) => (v ? v.split("-").reverse().join("/") : "");

function lerParametros() {
    const p = {};
    campos().forEach((el) => {
        if (el.type === "checkbox") {
            if (el.checked && !el.disabled) p[el.name] = "1";
        } else if (el.value !== "" && !el.disabled) {
            p[el.name] = el.value;
        }
    });
    if (p.nome_por === "razao") delete p.nome_por;
    if (p.ordem === "nome") delete p.ordem;
    if (!p.compra) delete p.compra_data;
    if (p.nunca_comprou) { delete p.compra; delete p.compra_data; }
    if (!p.incluir_produtos) ["produtos_de", "produtos_ate", "tabela_preco"].forEach((c) => delete p[c]);
    return { ...(listagem ? listagem.filtros : {}), ...p };
}

/** Texto dos filtros para o cabeçalho do relatório (mesmo formato dos outros relatórios). */
function descreverFiltros() {
    const partes = [];
    const texto = (id) => $(`#${id} option:selected`).text().trim();
    const periodo = (rotulo, de, ate) => {
        const d = $(`#${de}`).val(), a = $(`#${ate}`).val();
        if (d && a) partes.push(`${rotulo}: ${data(d)} a ${data(a)}`);
        else if (d) partes.push(`${rotulo} a partir de ${data(d)}`);
        else if (a) partes.push(`${rotulo} até ${data(a)}`);
    };
    const intervalo = (rotulo, de, ate) => {
        const d = $(`#${de}`).val().trim(), a = $(`#${ate}`).val().trim();
        if (d || a) partes.push(`${rotulo} ${d ? `de ${d} ` : ""}${a ? `até ${a}` : ""}`.trim());
    };
    if ($("#uf").val()) partes.push(`UF: ${$("#uf").val()}`);
    ["cidade", "vendedor", "rede_grupo", "subregiao", "atividade", "forma_pagamento", "midia", "campanha", "evento", "frota"].forEach((id) => {
        if ($(`#${id}`).val()) partes.push(`${$(`label[for=${id}]`).text().trim()}: ${texto(id)}`);
    });
    if ($("#pessoa").val()) partes.push($("#pessoa").val() === "F" ? "Pessoas físicas" : "Pessoas jurídicas");
    if ($("#ativo").val()) partes.push($("#ativo").val() === "S" ? "Ativos" : "Inativos");
    if ($("#bloqueado").val()) partes.push($("#bloqueado").val() === "S" ? "Bloqueados" : "Não bloqueados");
    intervalo("Código", "codigo_de", "codigo_ate");
    intervalo("Nome", "nome_de", "nome_ate");
    periodo("Cadastro", "cadastro_de", "cadastro_ate");
    if ($("#nunca_comprou").is(":checked")) partes.push("Nunca compraram");
    else if ($("#compra").val() && $("#compra_data").val()) partes.push(`${texto("compra")} ${data($("#compra_data").val())}`);
    if ($("#cliente_contato").is(":checked")) partes.push("Somente clientes do tipo contato");
    periodo("Último contato", "contato_de", "contato_ate");
    periodo("Envio de catálogo", "catalogo_de", "catalogo_ate");
    periodo("Falecimento", "falecimento_de", "falecimento_ate");
    if ($("#incluir_produtos").is(":checked") && !$("#incluir_produtos").prop("disabled")) {
        periodo("Produtos comprados", "produtos_de", "produtos_ate");
        if ($("#tabela_preco").val()) partes.push(`Preço da tabela: ${texto("tabela_preco")}`);
    }
    if ($("#agrupar").val()) partes.push(`Agrupado por ${texto("agrupar").toLowerCase()}`);
    if (listagem) partes.push(`Listagem: ${listagem.descricao}`);
    return partes.join(" · ");
}

/* ---------- opções das listas ---------- */

function preencherLista(id, itens, valor = "") {
    const $s = $(`#${id}`);
    const vazio = $s.data("vazio") || "Todos";
    $s.empty().append(new Option(vazio, ""));
    itens.forEach((i) => $s.append(new Option(i.texto, i.valor)));
    $s.val(valor && $s.find(`option[value="${CSS.escape(String(valor))}"]`).length ? String(valor) : "");
}

function preencherCidades(valor = "") {
    const uf = $("#uf").val();
    const cidades = (opcoes ? opcoes.cidades : []).filter((c) => !uf || c.uf === uf)
        .map((c) => ({ valor: c.cidade, texto: uf ? c.cidade : `${c.cidade} - ${c.uf}` }));
    // A mesma cidade pode existir em UFs diferentes: sem UF, a lista mostra cada nome uma vez
    const unicas = uf ? cidades : [...new Map(cidades.map((c) => [c.valor, { valor: c.valor, texto: c.valor }])).values()];
    preencherLista("cidade", unicas, valor);
}

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/cliente/relatorio/opcoes");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar os filtros");
        return;
    }
    opcoes = r.dados;
    opcoes.ufs.forEach((uf) => $("#uf").append(new Option(uf, uf)));
    const mapa = {
        vendedor: "vendedores", rede_grupo: "redes", subregiao: "subregioes", atividade: "atividades", forma_pagamento: "formas_pagamento",
        midia: "midias", campanha: "campanhas", evento: "eventos", frota: "frotas", tabela_preco: "tabelas_preco",
    };
    Object.entries(mapa).forEach(([id, chave]) => preencherLista(id, opcoes[chave] || []));
    preencherCidades();
    $(".rel-lista").each(function () {
        $(this).select2({ theme: "bootstrap4", language: "pt-BR", width: "100%" });
    });
}

/* ---------- estado da tela ---------- */

function ajustarOpcoes() {
    const tipo = $("#tipo_relatorio").val();
    $("#dica_tipo").text(DICAS[tipo]);
    // Como no desktop: produtos só na listagem simples, consultas de crédito só na ficha; contatos nos tipos com o cadastro
    $("#opcao_produtos").toggleClass("d-none", tipo !== "simples");
    $("#incluir_produtos").prop("disabled", tipo !== "simples");
    $("#opcao_credito").toggleClass("d-none", tipo !== "ficha");
    $("#incluir_credito").prop("disabled", tipo !== "ficha");
    $("#opcao_contatos").toggleClass("d-none", !["detalhada", "ficha"].includes(tipo));
    $("#incluir_contatos").prop("disabled", !["detalhada", "ficha"].includes(tipo));
    $("#produtos_periodo").toggleClass("d-none", !$("#incluir_produtos").is(":checked") || tipo !== "simples");
    const nunca = $("#nunca_comprou").is(":checked");
    $("#compra").prop("disabled", nunca);
    $("#compra_data").prop("disabled", nunca || !$("#compra").val());
}

function guardar() {
    try {
        const valores = {};
        campos().forEach((el) => { valores[el.name] = el.type === "checkbox" ? el.checked : el.value; });
        sessionStorage.setItem(CHAVE, JSON.stringify(valores));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurar() {
    let valores = null;
    try { valores = JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch (e) { valores = null; }
    if (!valores) return;
    campos().forEach((el) => {
        if (!(el.name in valores)) return;
        if (el.type === "checkbox") el.checked = !!valores[el.name];
        else if (el.name !== "cidade") $(el).val(valores[el.name]);
    });
    preencherCidades(valores.cidade || "");
    $(".rel-lista").trigger("change.select2");
}

function lerListagem() {
    try { listagem = JSON.parse(sessionStorage.getItem(CHAVE_LISTAGEM) || "null"); } catch (e) { listagem = null; }
    $("#rel_listagem").toggleClass("d-none", !listagem);
    if (listagem) $("#rel_listagem_texto").text(listagem.descricao || "busca e filtros da grid");
}

/** Mensagem da validação (vazia se estiver tudo certo) e o primeiro campo a corrigir. */
function validar() {
    const problemas = [];
    let primeiro = null;
    const marcar = (id, texto) => { problemas.push(texto); if (!primeiro) primeiro = id; };
    [["codigo", "Código"], ["cadastro", "Cadastro"], ["contato", "Último contato"], ["catalogo", "Envio de catálogo"], ["falecimento", "Falecimento"], ["produtos", "Produtos comprados"]].forEach(([c, rotulo]) => {
        const de = $(`#${c}_de`).val(), ate = $(`#${c}_ate`).val();
        const numerico = c === "codigo";
        if (de && ate && (numerico ? Number(de) > Number(ate) : de > ate)) marcar(`${c}_de`, `${rotulo}: o início é depois do fim.`);
    });
    if ($("#compra").val() && !$("#compra").prop("disabled") && !$("#compra_data").val()) marcar("compra_data", "Compras: informe a data.");
    return { mensagem: problemas.join("<br>"), primeiro };
}

/* ---------- contagem e geração ---------- */

async function contar() {
    const r = await api_requisicao("GET", `/cliente/relatorio?${new URLSearchParams({ ...lerParametros(), somente_total: 1 })}`);
    if (!r.ok) return { erro: r };
    return { total: Number(r.dados.total) || 0 };
}

let atraso = null;
function atualizarResumo() {
    guardar();
    clearTimeout(atraso);
    atraso = setTimeout(async () => {
        if (validar().mensagem) { $("#rel_resumo").text("Corrija os filtros para ver a quantidade."); return; }
        $("#rel_resumo").text("Contando os clientes…");
        const r = await contar();
        if (r.erro) { $("#rel_resumo").text(r.erro.mensagem ? r.erro.mensagem.replace(/<[^>]+>/g, " ") : "Não foi possível contar os clientes agora."); return; }
        const texto = r.total === 1 ? "1 cliente" : `${r.total.toLocaleString("pt-BR")} clientes`;
        $("#rel_resumo").html(`<strong>${texto}</strong> com os filtros${r.total > LIMITE ? ` · acima de ${LIMITE.toLocaleString("pt-BR")}, o arquivo é gerado em segundo plano e o sino <i class="fas fa-bell"></i> avisa quando estiver pronto` : ""}.`);
    }, 400);
}

async function gerar(formato) {
    const { mensagem, primeiro } = validar();
    if (mensagem) {
        await Swal.fire({ icon: "warning", title: "Confira os filtros", html: mensagem, confirmButtonColor: "#758da6" });
        $(`#${primeiro}`).trigger("focus");
        return;
    }
    const r = await contar();
    if (r.erro) { avisarErroApi(r.erro, "Não foi possível gerar o relatório"); return; }
    if (!r.total) {
        Swal.fire({ icon: "info", title: "Nenhum cliente encontrado", text: "Nenhum cliente atende aos filtros escolhidos. Ajuste os filtros e tente de novo.", confirmButtonColor: "#758da6" });
        return;
    }
    const parametros = lerParametros();
    const descricao = descreverFiltros();

    if (r.total <= LIMITE) {
        const url = `${base()}/general/clients/relatorio/gerar/${formato}?${new URLSearchParams({ ...parametros, descricao })}`;
        if (formato === "pdf") window.open(url, "_blank");
        else { toastr["info"]("Gerando o arquivo. O download começa em instantes."); location.href = url; }
        return;
    }

    const confirmacao = await Swal.fire({
        icon: "info",
        title: "Relatório em segundo plano",
        html: `O relatório tem <strong>${r.total.toLocaleString("pt-BR")} clientes</strong> e será gerado em segundo plano.<br>Você pode continuar usando o sistema: o sino <i class="fas fa-bell"></i> no alto da tela avisa quando o arquivo estiver pronto para baixar (ele fica disponível por 2 dias).`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#3d5170",
    });
    if (!confirmacao.isConfirmed) return;

    let resposta;
    try {
        resposta = await fetch(`${base()}/general/clients/relatorio/agendar`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({ formato, parametros, descricao, total: r.total }),
        });
    } catch (e) { resposta = null; }
    const dados = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !dados || !dados.id) {
        Swal.fire({ icon: "error", title: "Não foi possível iniciar", html: (dados && dados.message) || "Tente novamente em instantes.", confirmButtonColor: "#758da6" });
        return;
    }
    // keepalive: a geração continua mesmo que o usuário saia da página; o servidor avisa pelo sino
    fetch(`${base()}/general/clients/relatorio/processar/${dados.id}`, { method: "POST", keepalive: true, headers: { "X-Requested-With": "XMLHttpRequest" } })
        .catch(() => null)
        .finally(() => window.atualizarNotificacoes && window.atualizarNotificacoes());
    if (window.atualizarNotificacoes) window.atualizarNotificacoes();
    toastr["success"]("O relatório está sendo gerado. O sino avisa quando o arquivo estiver pronto.", "Relatório em segundo plano");
}

/* ---------- início ---------- */

$(async function () {
    lerListagem();
    await carregarOpcoes();
    restaurar();
    ajustarOpcoes();
    atualizarResumo();

    $form.on("change", "input, select", function () {
        if (this.id === "uf") preencherCidades();
        ajustarOpcoes();
        atualizarResumo();
    });
    $form.on("input", "input[type=text], input[type=number]", atualizarResumo);

    $("#rel_listagem_remover").on("click", () => {
        try { sessionStorage.removeItem(CHAVE_LISTAGEM); } catch (e) { /* armazenamento indisponível */ }
        lerListagem();
        atualizarResumo();
    });

    $("#btn_limpar").on("click", () => {
        campos().forEach((el) => {
            if (el.type === "checkbox") el.checked = false;
            else if (el.tagName === "SELECT") el.selectedIndex = 0;
            else el.value = "";
        });
        preencherCidades();
        $(".rel-lista").trigger("change.select2");
        ajustarOpcoes();
        atualizarResumo();
    });

    $(document).on("click", ".btn-gerar", function (e) {
        e.preventDefault();
        gerar($(this).data("formato"));
    });
});
