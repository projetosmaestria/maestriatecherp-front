import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { buscarProduto, textoProduto } from "../../helpers/buscas/produto.js";
import { buscarGrupoProduto, textoGrupo } from "../../helpers/buscas/grupo.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";

/*
 * Relatório personalizado de orçamentos e de ordens de serviço (botão Imprimir do SAX desktop, TFRM_RelatorioOrcamentos): opções, filtros e
 * geração (API GET /pedidos_venda/relatorio, arquivo montado por App\Libraries\RelatorioOrcamentos). Até o limite
 * (data-limite, 1.000 registros) o arquivo sai na hora; acima disso é gerado em segundo plano (<rota>/relatorio/agendar
 * + processar) e o sino avisa quando estiver pronto. A listagem pode mandar os filtros dela na URL (Exportar >
 * Relatório personalizado); as escolhas da página ficam no sessionStorage.
 */

const $tela = $(".tela");
const TELA = $tela.data("tela");
const ROTA = $tela.data("rota");
const PLURAL = $tela.data("plural");
const SINGULAR = $tela.data("singular");
const CHAVE = `vendas_${TELA}_relatorio`;
const base = () => window.base_url || "";
const $form = $("#form-relatorio");
const LIMITE = Number($form.data("limite")) || 1000;
const DADOS = JSON.parse(document.getElementById("rel_dados").textContent || "{}");
const DICAS = {
    analitico: "Uma linha por registro, com os produtos e serviços se marcados, subtotais por grupo e o total geral.",
    sintetico: "Uma linha por grupo (cliente, vendedor, status...), com a quantidade de registros e os totais.",
};
let listagem = DADOS.listagem && Object.keys(DADOS.listagem).length ? { ...DADOS.listagem } : null;

const campos = () => $form.find("input[name], select[name]").toArray();
const data = (v) => (v ? v.split("-").reverse().join("/") : "");

/* ---------- campos de busca ---------- */

function definirBusca(nome, valor, texto) {
    $(`#${nome}`).val(valor || "");
    $(`#${nome}_texto`).val(valor ? texto : "");
    atualizarResumo();
}

const temValor = (nome) => () => !!$(`#${nome}`).val();
const BUSCAS = {
    cliente: () => buscarCliente({ titulo: "Cliente do relatório", params: {}, aoSelecionar: (r) => definirBusca("cliente", r.codigo, textoCliente(r)), aoLimpar: () => definirBusca("cliente"), temValor: temValor("cliente") }),
    vendedor: () => buscarColaborador({ titulo: "Vendedor / técnico", params: {}, aoSelecionar: (r) => definirBusca("vendedor", r.codigo, textoColaborador(r)), aoLimpar: () => definirBusca("vendedor"), temValor: temValor("vendedor") }),
    produto: () => buscarProduto({ titulo: "Produto", params: {}, aoSelecionar: (r) => definirBusca("produto", r.codigo, textoProduto(r)), aoLimpar: () => definirBusca("produto"), temValor: temValor("produto") }),
    grupo: () => buscarGrupoProduto({ titulo: "Grupo do produto", aoSelecionar: (r) => definirBusca("grupo", r.codigo, textoGrupo(r)), aoLimpar: () => definirBusca("grupo"), temValor: temValor("grupo") }),
    transportadora: () => buscarFornecedor({ titulo: "Transportadora", params: {}, aoSelecionar: (r) => definirBusca("transportadora", r.codigo, textoFornecedor(r)), aoLimpar: () => definirBusca("transportadora"), temValor: temValor("transportadora") }),
    centro_custo: () => abrirBusca({
        titulo: "Centro de custo",
        endpoint: "/centro_custo/",
        params: {},
        placeholder: "Nome ou código",
        ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }),
        aoSelecionar: (r) => definirBusca("centro_custo", r.codigo, `${r.codigo} - ${r.nome}`),
        aoLimpar: () => definirBusca("centro_custo"),
        temValor: temValor("centro_custo"),
    }),
};

/* ---------- parâmetros ---------- */

function lerParametros() {
    const p = {};
    campos().forEach((el) => {
        if (el.type === "checkbox") {
            if (el.checked && !el.disabled) p[el.name] = "S";
        } else if (el.value !== "" && !el.disabled) {
            p[el.name] = el.value;
        }
    });
    if (p.tipo === "sintetico") { delete p.exibir_produtos; delete p.exibir_servicos; }
    if (!p.data_inicio && !p.data_fim) delete p.data_tipo;
    // Sem a permissão de outros vendedores, o relatório é só do usuário (a API confere de novo)
    if (!DADOS.pode_outros) delete p.vendedor;
    // Os filtros trazidos da listagem entram por baixo dos da página (a busca, o filtro avançado e os selecionados)
    const daListagem = listagem ? { ...listagem } : {};
    delete daListagem.avancado_texto;
    return { ...daListagem, ...p };
}

const textoOpcao = (id) => $(`#${id} option:selected`).text().trim();

/** Texto dos filtros para o cabeçalho do relatório. */
function descreverFiltros() {
    const partes = [`Situação: ${textoOpcao("situacao").toLowerCase()}`];
    const d = $("#data_inicio").val(), a = $("#data_fim").val();
    if (d || a) partes.push(`${textoOpcao("data_tipo")}: ${d ? data(d) : "…"} a ${a ? data(a) : "…"}`);
    ["filial", "status", "tipo_pedido", "itens"].forEach((id) => { if ($(`#${id}`).val()) partes.push(`${$(`label[for=${id}]`).text().trim()}: ${textoOpcao(id)}`); });
    ["cliente", "vendedor", "produto", "grupo", "transportadora", "centro_custo"].forEach((id) => {
        if ($(`#${id}`).val()) partes.push(`${$(`label[for=${id}_texto]`).text().trim()}: ${$(`#${id}_texto`).val()}`);
    });
    if (!DADOS.pode_outros) partes.push(`Vendedor: ${DADOS.usuario.nome || "o usuário"} (somente os próprios)`);
    if ($("#destacados").is(":checked")) partes.push("somente destacados");
    if ($("#pronta_entrega").is(":checked")) partes.push("somente pronta-entrega");
    if (listagem) partes.push(`Listagem: ${descreverListagem()}`);
    return partes.join(" · ");
}

function descreverListagem() {
    if (!listagem) return "";
    const partes = [];
    if (listagem.codigos) {
        const n = listagem.codigos.split(",").filter(Boolean).length;
        partes.push(n === 1 ? `${SINGULAR} ${listagem.codigos}` : `${n} ${PLURAL} selecionados`);
    }
    if (listagem.texto) partes.push(`busca "${listagem.texto}"`);
    if (listagem.avancado) partes.push(listagem.avancado_texto ? `filtro avançado: ${listagem.avancado_texto}` : "filtro avançado");
    return partes.join(" · ") || "filtros da grid";
}

/* ---------- opções das listas ---------- */

async function carregarOpcoes() {
    const [empresas, status, tipos] = await Promise.all([
        api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null),
        api_get("/status/", { situacao: "", limit: 200, offset: 0 }).catch(() => null),
        api_get("/tipo_pedido/", { limit: -1, ordem: JSON.stringify([{ campo: "codigo", ordem: "asc" }]) }).catch(() => null),
    ]);
    const listaEmpresas = empresas && Array.isArray(empresas.data) ? empresas.data : [];
    listaEmpresas.forEach((e) => $("#filial").append(new Option(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`, e.codigo)));
    // A OS entra nas duas fases (em aberto e já como pedido): vale o status exibido em qualquer uma das telas
    const doRelatorio = (s) => (TELA === "os" ? s.exibir_em_orcamentos !== "N" || s.exibir_em_pedidos !== "N"
        : s[TELA === "pedidos" ? "exibir_em_pedidos" : "exibir_em_orcamentos"] !== "N");
    (status && Array.isArray(status.data) ? status.data : []).filter(doRelatorio)
        .forEach((s) => $("#status").append(new Option(s.situacao === "False" ? `${s.descricao} (inativo)` : s.descricao, s.codigo)));
    (tipos && Array.isArray(tipos.data) ? tipos.data : []).forEach((t) => $("#tipo_pedido").append(new Option(`${t.codigo} - ${t.descricao || t.tipo}`, t.codigo)));
}

/* ---------- estado da tela ---------- */

function ajustarOpcoes() {
    const tipo = $("#tipo").val();
    $("#dica_tipo").text(DICAS[tipo]);
    const sintetico = tipo === "sintetico";
    $("#exibir_produtos, #exibir_servicos").prop("disabled", sintetico);
    if (sintetico && $("#agrupar").val() === "nenhum") $("#agrupar").val("cliente");
    $("#agrupar option[value=nenhum]").prop("disabled", sintetico);
}

function guardar() {
    try {
        const valores = {};
        campos().forEach((el) => { valores[el.name] = el.type === "checkbox" ? el.checked : el.value; });
        $form.find(".rel-busca-texto").each(function () { valores[this.id] = this.value; });
        sessionStorage.setItem(CHAVE, JSON.stringify(valores));
    } catch (e) { /* armazenamento indisponível */ }
}

/** OS: como no desktop, o relatório abre no mês atual (sem filtros guardados nem trazidos da listagem). */
function periodoInicial() {
    if (TELA !== "os" || listagem || sessionStorage.getItem(CHAVE)) return;
    const hoje = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    $("#data_inicio").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#data_fim").val(iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)));
}

function restaurar() {
    let valores = null;
    try { valores = JSON.parse(sessionStorage.getItem(CHAVE) || "null"); } catch (e) { valores = null; }
    if (!valores) return;
    campos().forEach((el) => {
        if (!(el.name in valores) || el.disabled) return;
        if (el.type === "checkbox") el.checked = !!valores[el.name];
        else $(el).val(valores[el.name]);
    });
    $form.find(".rel-busca-texto").each(function () { if (valores[this.id] !== undefined && !$(this).is("[data-sem-permissao]")) this.value = valores[this.id]; });
    // Filtros que vieram da listagem valem mais que os guardados
    if (listagem) ["situacao", "filial", "status", "data_tipo", "data_inicio", "data_fim"].forEach((k) => { if (listagem[k] !== undefined) $(`#${k}`).val(listagem[k]); });
}

/** Os filtros da listagem que têm campo na página vão para o campo; os demais ficam no aviso "Filtros trazidos". */
function aplicarListagem() {
    if (!listagem) return;
    ["situacao", "filial", "status", "data_tipo", "data_inicio", "data_fim"].forEach((k) => {
        if (listagem[k] === undefined) return;
        const $c = $(`#${k}`);
        if ($c.is("select") && !$c.find(`option[value="${CSS.escape(String(listagem[k]))}"]`).length) return;
        $c.val(listagem[k]);
        delete listagem[k];
    });
    if (!Object.keys(listagem).filter((k) => k !== "avancado_texto" && k !== "origem").length) listagem = null;
    mostrarListagem();
}

function mostrarListagem() {
    $("#rel_listagem").toggleClass("d-none", !listagem);
    if (listagem) $("#rel_listagem_texto").text(descreverListagem());
}

function validar() {
    const d = $("#data_inicio").val(), a = $("#data_fim").val();
    if (d && a && d > a) return { mensagem: "Período: o início é depois do fim.", primeiro: "data_inicio" };
    return { mensagem: "", primeiro: null };
}

/* ---------- contagem e geração ---------- */

async function contar() {
    const r = await api_requisicao("GET", `/pedidos_venda/relatorio?${new URLSearchParams({ tela: TELA, ...lerParametros(), somente_total: 1 })}`);
    if (!r.ok) return { erro: r };
    return { total: Number(r.dados.total) || 0 };
}

let atraso = null;
function atualizarResumo() {
    guardar();
    clearTimeout(atraso);
    atraso = setTimeout(async () => {
        if (validar().mensagem) { $("#rel_resumo").text("Corrija os filtros para ver a quantidade."); return; }
        $("#rel_resumo").text(`Contando os ${PLURAL}…`);
        const r = await contar();
        if (r.erro) { $("#rel_resumo").text(r.erro.mensagem ? r.erro.mensagem.replace(/<[^>]+>/g, " ") : `Não foi possível contar os ${PLURAL} agora.`); return; }
        const texto = r.total === 1 ? `1 ${SINGULAR}` : `${r.total.toLocaleString("pt-BR")} ${PLURAL}`;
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
        Swal.fire({ icon: "info", title: `Nenhum ${SINGULAR} encontrado`, text: "Nenhum registro atende aos filtros escolhidos. Ajuste os filtros e tente de novo.", confirmButtonColor: "#758da6" });
        return;
    }
    const parametros = lerParametros();
    const descricao = descreverFiltros();

    if (r.total <= LIMITE) {
        const url = `${base()}/${ROTA}/relatorio/gerar/${formato}?${new URLSearchParams({ ...parametros, descricao })}`;
        if (formato === "pdf") window.open(url, "_blank");
        else { toastr["info"]("Gerando o arquivo. O download começa em instantes."); location.href = url; }
        return;
    }

    const confirmacao = await Swal.fire({
        icon: "info",
        title: "Relatório em segundo plano",
        html: `O relatório tem <strong>${r.total.toLocaleString("pt-BR")} ${PLURAL}</strong> e será gerado em segundo plano.<br>Você pode continuar usando o sistema: o sino <i class="fas fa-bell"></i> no alto da tela avisa quando o arquivo estiver pronto para baixar (ele fica disponível por 2 dias).`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#3d5170",
    });
    if (!confirmacao.isConfirmed) return;

    let resposta;
    try {
        resposta = await fetch(`${base()}/${ROTA}/relatorio/agendar`, {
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
    fetch(`${base()}/${ROTA}/relatorio/processar/${dados.id}`, { method: "POST", keepalive: true, headers: { "X-Requested-With": "XMLHttpRequest" } })
        .catch(() => null)
        .finally(() => window.atualizarNotificacoes && window.atualizarNotificacoes());
    if (window.atualizarNotificacoes) window.atualizarNotificacoes();
    toastr["success"]("O relatório está sendo gerado. O sino avisa quando o arquivo estiver pronto.", "Relatório em segundo plano");
}

/* ---------- início ---------- */

$(async function () {
    await carregarOpcoes();
    periodoInicial();
    restaurar();
    aplicarListagem();
    // Sem 017.47 / 019.26: o vendedor é o usuário logado, fixo
    if (!DADOS.pode_outros) $("#vendedor_texto").val(`${DADOS.usuario.codigo} - ${DADOS.usuario.nome}`);
    ajustarOpcoes();
    atualizarResumo();

    $form.on("change", "input, select", () => { ajustarOpcoes(); atualizarResumo(); });
    $form.on("click", "[data-busca]", function (e) {
        e.preventDefault();
        const nome = $(this).data("busca");
        if (BUSCAS[nome]) BUSCAS[nome]();
    });
    $form.on("click", "[data-limpar]", function (e) {
        e.preventDefault();
        definirBusca($(this).data("limpar"));
    });

    $("#rel_listagem_remover").on("click", () => {
        listagem = null;
        mostrarListagem();
        atualizarResumo();
    });

    $("#btn_limpar").on("click", () => {
        campos().forEach((el) => {
            if (el.disabled && el.type === "checkbox") return;
            if (el.type === "checkbox") el.checked = false;
            else if (el.type === "hidden") el.value = "";
            else if (el.tagName === "SELECT") el.selectedIndex = 0;
            else el.value = "";
        });
        $form.find(".rel-busca-texto").not("[data-sem-permissao]").val("");
        $("#situacao").val($("#situacao option[selected]").val() || $("#situacao option:first").val());
        ajustarOpcoes();
        atualizarResumo();
    });

    $(document).on("click", ".btn-gerar", function (e) {
        e.preventDefault();
        gerar($(this).data("formato"));
    });
});
