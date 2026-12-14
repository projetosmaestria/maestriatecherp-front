import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { listaPaginada, escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Relatórios gerenciais > Apuração do NCM (ApuracaoNCM.pas do desktop): quantidade, total,
 * descontos e total com desconto dos itens das notas do período por NCM do produto e CFOP (GET /contabil_apuracao_ncm,
 * permissão 1050.01). Filtros: empresa (só as liberadas), período, entradas/saídas e a busca (NCM, CFOP ou descrição,
 * aplicada na tela e repassada à exportação). A API devolve todas as linhas; a grid ordena e pagina aqui. O clique na
 * linha abre as notas do NCM nesse CFOP.
 */

const CHAVE_FILTROS = "contabil_apuracao_ncm_filtros";
const ORDENS = { 0: "ncm", 1: "cfop", 2: "quantidade", 5: "total" };
let opcoes = { empresas: [], hoje: "" };
let dados = null;
let tabela = null;

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantidade = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const negativo = (v) => (Number(v) < 0 ? " text-danger" : "");

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        inicio: $("#filtro_inicio").val() || "",
        fim: $("#filtro_fim").val() || "",
        tipo: $("#filtro_tipo").val() || "A",
    };
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.inicio)) lista.push("Informe a data inicial do período.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fim)) lista.push("Informe a data final do período.");
    if (f.inicio && f.fim && f.inicio > f.fim) lista.push("A data inicial não pode ser posterior à data final.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), texto: $("#filtro_texto").val() }));
}

function alerta(texto) {
    $("#alerta_ncm").toggleClass("d-none", !texto).html(texto || "");
}

/** Mesma busca da API: início do NCM ou do CFOP (só os dígitos) ou palavras da descrição do NCM. */
function filtradas() {
    if (!dados) return [];
    const texto = $("#filtro_texto").val().trim().toLowerCase();
    if (!texto) return dados.data;
    const digitos = texto.replace(/\D/g, "");
    return dados.data.filter((l) => String(l.descricao).toLowerCase().includes(texto)
        || (digitos !== "" && (String(l.ncm).replace(/\D/g, "").startsWith(digitos) || String(l.cfop).replace(/\D/g, "").startsWith(digitos))));
}

function mostrarCabecalho(linhas) {
    if (!dados) {
        $("#ncm_ncms, #ncm_qtde, #ncm_descontos, #ncm_totliq").text("—");
        return;
    }
    const soma = linhas.reduce((s, l) => ({ qtde: s.qtde + l.qtde, descontos: s.descontos + l.descontos, totliq: s.totliq + l.totliq }), { qtde: 0, descontos: 0, totliq: 0 });
    $("#ncm_ncms").text(numero(new Set(linhas.map((l) => l.ncm)).size));
    $("#ncm_qtde").html(`<span class="${negativo(soma.qtde)}">${quantidade(soma.qtde)}</span>`);
    $("#ncm_descontos").text(moeda(soma.descontos));
    $("#ncm_totliq").html(`<strong class="${negativo(soma.totliq)}">${moeda(soma.totliq)}</strong>`);
}

function resumo(linhas) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(linhas.length)}</strong> ${linhas.length === 1 ? "linha" : "linhas"}`];
    const empresa = $("#filtro_filial option:selected").val() ? $("#filtro_filial option:selected").text() : "";
    if (empresa) partes.push(escapar(empresa));
    if (f.inicio && f.fim) partes.push(`${dataBr(f.inicio)} até ${dataBr(f.fim)}`);
    partes.push(escapar($("#filtro_tipo option:selected").text().toLowerCase()));
    const texto = $("#filtro_texto").val().trim();
    if (texto) partes.push(`busca "${escapar(texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function criarGrid() {
    $("#datatable-ncm").html(`
        <table id="datatable-ncm-lista" class="table grid-padrao w-100">
            <thead>
                <tr>
                    <th>NCM</th>
                    <th>CFOP</th>
                    <th class="text-right">Quantidade</th>
                    <th class="text-right">Total</th>
                    <th class="text-right">Descontos</th>
                    <th class="text-right">Total com desconto</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-ncm-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        order: [[0, "asc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum item de nota no período com estes filtros." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columns: [
            { data: "ncm", render: (v, tipo, l) => (tipo === "display"
                ? `<div class="grid-titulo grid-numero">${escapar(v === "0" ? "Sem NCM" : v)}</div><div class="grid-subtitulo text-truncate" style="max-width: min(32rem, 62vw)" title="${escapar(l.descricao)}">${escapar(l.descricao || "—")}</div>`
                : v) },
            { data: "cfop", render: (v, tipo, l) => (tipo === "display"
                ? `<span class="grid-numero">${escapar(v || "—")}</span><div class="grid-subtitulo">${numero(l.notas)} ${l.notas === 1 ? "nota" : "notas"}</div>`
                : v) },
            { data: "qtde", className: "text-right text-nowrap", render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero${negativo(v)}">${quantidade(v)}</span>` : v) },
            { data: "total", className: "text-right text-nowrap", orderable: false, render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero${negativo(v)}">${moeda(v)}</span>` : v) },
            { data: "descontos", className: "text-right text-nowrap", orderable: false, render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero">${moeda(v)}</span>` : v) },
            { data: "totliq", className: "text-right text-nowrap", render: (v, tipo) => (tipo === "display" ? `<strong class="grid-numero${negativo(v)}">${moeda(v)}</strong>` : v) },
        ],
        columnDefs: [
            { targets: 0, responsivePriority: 1 },
            { targets: 1, responsivePriority: 2, className: "text-nowrap" },
            { targets: 2, responsivePriority: 4 },
            { targets: [3, 4], responsivePriority: 6 },
            { targets: 5, responsivePriority: 1 },
        ],
        createdRow: (tr) => $(tr).attr({ role: "button", tabindex: "0", title: "Ver as notas deste NCM e CFOP" }).css("cursor", "pointer"),
    });
}

function desenhar() {
    const linhas = filtradas();
    tabela.clear().rows.add(linhas).draw();
    mostrarCabecalho(linhas);
    resumo(linhas);
    $("#ajuda_ambas").toggleClass("d-none", lerFiltros().tipo !== "A");
    requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc());
}

async function carregar() {
    salvarFiltros();
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        dados = null;
        alerta(`<strong>Para ver a apuração:</strong> ${faltando.map(escapar).join(" ")}`);
        desenhar();
        return;
    }
    try {
        const resposta = await fetch(`${api_url}/contabil_apuracao_ncm/?${new URLSearchParams(f)}`, { headers });
        const corpo = await resposta.json().catch(() => null);
        if (!resposta.ok || !corpo) {
            dados = null;
            const erros = corpo && Array.isArray(corpo.erros) ? corpo.erros : [];
            const texto = erros.length ? erros.join(" ") : (corpo && corpo.message) || "Não foi possível calcular a apuração agora. Tente novamente.";
            alerta(resposta.status === 403 ? texto : escapar(texto));
        } else {
            dados = corpo;
            alerta("");
        }
    } catch (e) {
        dados = null;
        toastr["error"]("Não foi possível calcular a apuração por NCM. Tente novamente.");
    }
    desenhar();
}

function abrirNotas(linha) {
    const f = lerFiltros();
    const params = new URLSearchParams({ ...f, ncm: linha.ncm, cfop: linha.cfop });
    listaPaginada({
        titulo: `Notas do NCM ${escapar(linha.ncm === "0" ? "(sem NCM)" : linha.ncm)} · CFOP ${escapar(linha.cfop || "—")}`,
        subtitulo: `${escapar($("#filtro_filial option:selected").text())} · ${dataBr(f.inicio)} até ${dataBr(f.fim)} · ${escapar($("#filtro_tipo option:selected").text().toLowerCase())}`,
        url: `/contabil_apuracao_ncm/notas?${params}`,
        vazio: "Nenhuma nota com este NCM e CFOP no período.",
        resumo: (d) => `${numero(d.total)} ${d.total === 1 ? "nota" : "notas"}`,
        cabecalho: [["Nota"], ["Cliente / fornecedor"], ["Quantidade", true], ["Total", true], ["Descontos", true], ["Total com desconto", true]],
        desenhar: (n) => `<tr>
            <td class="text-nowrap"><div class="grid-titulo grid-numero">${escapar(n.numero || n.nota)}${n.serie ? `<span class="grid-subtitulo"> série ${escapar(n.serie)}</span>` : ""}</div>
                <div class="grid-subtitulo">${dataBr(n.data) || "—"} · ${n.ent_sai === "E" ? "entrada" : "saída"}</div></td>
            <td><div>${escapar(n.pessoa || "—")}</div><div class="grid-subtitulo">${escapar(n.transacao || "")}</div></td>
            <td class="text-right text-nowrap grid-numero${negativo(n.qtde)}">${quantidade(n.qtde)}</td>
            <td class="text-right text-nowrap grid-numero${negativo(n.total)}">${moeda(n.total)}</td>
            <td class="text-right text-nowrap grid-numero">${moeda(n.descontos)}</td>
            <td class="text-right text-nowrap grid-numero${negativo(n.totliq)}"><strong>${moeda(n.totliq)}</strong></td>
        </tr>`,
    });
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const ordem = tabela ? tabela.order()[0] : [0, "asc"];
    const params = new URLSearchParams({
        ...f,
        texto: $("#filtro_texto").val().trim(),
        ordem: ORDENS[ordem[0]] || "ncm",
        direcao: ordem[1] === "desc" ? "desc" : "asc",
    });
    abrirExportacao({
        url: `${window.base_url}/accounting/ncm_assessment/exportar/${formato}?${params.toString()}`,
        formato,
        total: filtradas().length,
        titulo: "Apuração do NCM",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_inicio").val(opcoes.inicio_inicial || "");
    $("#filtro_fim").val(opcoes.fim_inicial || "");
    $("#filtro_tipo").val("A");
    $("#filtro_texto").val("");
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (salvo.inicio) $("#filtro_inicio").val(salvo.inicio);
    if (salvo.fim) $("#filtro_fim").val(salvo.fim);
    if (["A", "E", "S"].includes(salvo.tipo)) $("#filtro_tipo").val(salvo.tipo);
    $("#filtro_texto").val(salvo.texto || "");
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_apuracao_ncm/opcoes`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !corpo) {
        const texto = (corpo && corpo.message) || "Não foi possível carregar as empresas. Recarregue a página.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        return false;
    }
    opcoes = corpo;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(corpo.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    criarGrid();
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    $("#filtro_filial, #filtro_fim, #filtro_tipo").on("change", carregar);
    $("#filtro_inicio").on("change", function () {
        // Como o desktop: a data final vai para o fim do mês da inicial quando ficaria antes dela
        const inicio = $(this).val();
        if (/^\d{4}-\d{2}-\d{2}$/.test(inicio) && (!$("#filtro_fim").val() || $("#filtro_fim").val() < inicio)) {
            const [a, m] = inicio.split("-").map(Number);
            $("#filtro_fim").val(new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10));
        }
        carregar();
    });
    $("#filtro_texto").on("input", () => {
        clearTimeout(espera);
        espera = setTimeout(() => { salvarFiltros(); desenhar(); }, 300);
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#datatable-ncm").on("click", "tbody tr:not(.child)", function (e) {
        if ($(e.target).closest("td.dtr-control").length) return;
        const linha = tabela.row(this).data();
        if (linha) abrirNotas(linha);
    });
    $("#datatable-ncm").on("keydown", "tbody tr:not(.child)", function (e) {
        const linha = tabela.row(this).data();
        if (e.key === "Enter" && linha) abrirNotas(linha);
    });

    carregar();
});
