import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { listaPaginada, escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Relatórios gerenciais > Apuração do ICMS (ApuracaoICMS.pas do desktop): registro de apuração do
 * ICMS de um mês por CFOP, em entradas (1, 2, 3) e saídas (5, 6, 7), com subtotais por grupo, totais, créditos, débitos
 * e saldo (GET /contabil_apuracao_icms, permissão 313.01). Filtros: empresa (só as liberadas), competência e nº do livro
 * (só vai no cabeçalho do PDF); a busca filtra as linhas de CFOP na tela. O clique numa linha abre as notas do CFOP.
 */

const CHAVE_FILTROS = "contabil_apuracao_icms_filtros";
let opcoes = { empresas: [], competencia_inicial: "", hoje: "" };
let dados = null;
const tabelas = {};

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        competencia: $("#filtro_competencia").val() || "",
        livro: String($("#filtro_livro").val() || "").trim(),
    };
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}-\d{2}$/.test(f.competencia)) lista.push("Informe a competência (mês e ano).");
    else if (opcoes.hoje && f.competencia > opcoes.hoje.slice(0, 7)) lista.push("A competência não pode ser posterior ao mês atual.");
    if (f.livro !== "" && !/^\d{1,6}$/.test(f.livro)) lista.push("O número do livro deve ser um número de 0 a 999999.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), texto: $("#filtro_texto").val() }));
}

function alerta(texto) {
    $("#alerta_icms").toggleClass("d-none", !texto).html(texto || "");
}

function competenciaTexto(c) {
    return /^\d{4}-\d{2}$/.test(c) ? `${c.slice(5, 7)}/${c.slice(0, 4)}` : "";
}

function resumo() {
    const f = lerFiltros();
    const partes = [];
    if (dados) {
        const linhas = dados.entradas.length + dados.saidas.length + dados.outros.length;
        partes.push(`<strong>${numero(linhas)}</strong> ${linhas === 1 ? "CFOP" : "CFOPs"}`);
    }
    const empresa = $("#filtro_filial option:selected").val() ? $("#filtro_filial option:selected").text() : "";
    if (empresa) partes.push(escapar(empresa));
    if (f.competencia) partes.push(`competência ${competenciaTexto(f.competencia)}`);
    if (f.livro) partes.push(`livro nº ${escapar(f.livro)}`);
    const texto = $("#filtro_texto").val().trim();
    if (texto) partes.push(`busca "${escapar(texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function mostrarCabecalho() {
    if (!dados) {
        $("#icms_creditos, #icms_debitos, #icms_saldo, #icms_notas").text("—");
        $("#icms_saldo_rotulo").text("Saldo");
        $("#aviso_rateio, #aviso_espelho").addClass("d-none");
        return;
    }
    $("#icms_creditos").text(moeda(dados.creditos));
    $("#icms_debitos").text(moeda(dados.debitos));
    $("#icms_saldo_rotulo").text(dados.saldo_texto);
    $("#icms_saldo").html(`<strong class="${dados.saldo < 0 ? "text-danger" : "text-success"}">${moeda(Math.abs(dados.saldo))}</strong>`);
    $("#icms_notas").text(numero(dados.notas));
    const espelho = dados.espelho && dados.espelho.mensagem ? dados.espelho.mensagem : "";
    $("#aviso_espelho").toggleClass("d-none", !espelho).html(espelho
        ? `<i class="fas fa-exclamation-triangle mr-1"></i>${escapar(espelho)} <a href="${window.base_url}/accounting/tax_mirror">Abrir o Espelho fiscal</a>`
        : "");
    $("#aviso_rateio").toggleClass("d-none", !dados.notas_rateadas).html(dados.notas_rateadas
        ? `<i class="fas fa-info-circle mr-1"></i><strong>${numero(dados.notas_rateadas)}</strong> ${dados.notas_rateadas === 1 ? "nota tem" : "notas têm"} itens gravados sem os impostos por item: a base e o ICMS desses itens foram rateados do total da nota, pelo valor de cada item.`
        : "");
}

/** Linha da grid: CFOP (clicável), natureza e os cinco valores. */
function linhaCfop(r) {
    return [
        `<span class="grid-numero">${escapar(r.cfop || "(vazio)")}</span>`,
        `<div class="grid-titulo">${escapar(r.descricao || "Sem descrição do CFOP")}</div><div class="grid-subtitulo">${numero(r.notas)} ${r.notas === 1 ? "nota" : "notas"}</div>`,
        `<span class="grid-numero">${moeda(r.valor)}</span>`,
        `<span class="grid-numero">${moeda(r.base)}</span>`,
        `<span class="grid-numero">${moeda(r.imposto)}</span>`,
        `<span class="grid-numero">${moeda(r.isento)}</span>`,
        `<span class="grid-numero">${moeda(r.outras)}</span>`,
    ];
}

function linhaSoma(rotulo, descricao, s) {
    return [
        `<strong class="grid-numero">${escapar(rotulo)}</strong>`,
        `<strong>${escapar(descricao)}</strong>`,
        ...["valor", "base", "imposto", "isento", "outras"].map((c) => `<strong class="grid-numero">${moeda(s[c])}</strong>`),
    ];
}

function filtrar(linhas) {
    const texto = $("#filtro_texto").val().trim().toLowerCase();
    if (!texto) return linhas;
    const digitos = texto.replace(/\D/g, "");
    return linhas.filter((r) => String(r.descricao).toLowerCase().includes(texto)
        || (digitos && String(r.cfop).replace(/\D/g, "").startsWith(digitos)));
}

function criarTabela(id, entradaSaida) {
    const imposto = entradaSaida === "E" ? "Imposto creditado" : entradaSaida === "S" ? "Imposto debitado" : "Imposto";
    $(`#grid_${id}`).html(`
        <table id="tabela_${id}" class="table grid-padrao w-100">
            <thead>
                <tr>
                    <th>CFOP</th>
                    <th>Natureza da operação</th>
                    <th class="text-right">Valor contábil</th>
                    <th class="text-right">Base de cálculo</th>
                    <th class="text-right">${imposto}</th>
                    <th class="text-right">Isentas ou não trib.</th>
                    <th class="text-right">Outras</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabelas[id] = $(`#tabela_${id}`).DataTable({
        responsive: true,
        autoWidth: false,
        paging: false,
        searching: false,
        ordering: false,
        info: false,
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma nota com estes CFOPs na competência." },
        sDom: "rt",
        columnDefs: [
            { targets: 0, responsivePriority: 1, className: "text-nowrap" },
            { targets: 1, responsivePriority: 3 },
            { targets: 2, responsivePriority: 2, className: "text-right text-nowrap" },
            { targets: [3, 5, 6], responsivePriority: 5, className: "text-right text-nowrap" },
            { targets: 4, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        createdRow: (tr, _dados, indice) => {
            const meta = tabelas[id] && tabelas[id].metas ? tabelas[id].metas[indice] : null;
            if (meta && meta.soma) $(tr).addClass("table-active");
            else if (meta) $(tr).attr({ "data-cfop": meta.cfop, role: "button", tabindex: "0", title: "Ver as notas deste CFOP" }).css("cursor", "pointer");
        },
    });
}

/** Desenha um bloco: linhas dos CFOPs (filtradas pela busca), subtotais dos grupos e o total. */
function desenharBloco(id, linhas, grupos, total) {
    const t = tabelas[id];
    const metas = [];
    const corpo = [];
    for (const r of filtrar(linhas)) {
        metas.push({ cfop: r.cfop });
        corpo.push(linhaCfop(r));
    }
    if (dados && grupos) {
        for (const g of grupos) {
            const s = dados.subtotais[g];
            metas.push({ soma: true });
            corpo.push(linhaSoma(`${g}.000`, s.descricao, s));
        }
        metas.push({ soma: true });
        corpo.push(linhaSoma("", "Totais", total));
    }
    t.metas = metas;
    t.clear().rows.add(corpo).draw();
}

function desenhar() {
    const vazio = { valor: 0, base: 0, imposto: 0, isento: 0, outras: 0 };
    desenharBloco("entradas", dados ? dados.entradas : [], dados ? [1, 2, 3] : null, dados ? dados.total_entradas : vazio);
    desenharBloco("saidas", dados ? dados.saidas : [], dados ? [5, 6, 7] : null, dados ? dados.total_saidas : vazio);
    const outros = dados ? dados.outros : [];
    $("#bloco_outros").toggleClass("d-none", !outros.length);
    desenharBloco("outros", outros, null, vazio);
    mostrarCabecalho();
    resumo();
    requestAnimationFrame(() => Object.values(tabelas).forEach((t) => t.columns.adjust().responsive.recalc()));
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
    const params = new URLSearchParams({ filial: f.filial, competencia: f.competencia, ...(f.livro ? { livro: f.livro } : {}) });
    $("#cabecalho_icms").addClass("opacity-50");
    try {
        const resposta = await fetch(`${api_url}/contabil_apuracao_icms/?${params}`, { headers });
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
        toastr["error"]("Não foi possível calcular a apuração do ICMS. Tente novamente.");
    } finally {
        $("#cabecalho_icms").removeClass("opacity-50");
    }
    desenhar();
}

function abrirNotas(cfop) {
    const f = lerFiltros();
    const params = new URLSearchParams({ filial: f.filial, competencia: f.competencia, cfop });
    listaPaginada({
        titulo: `Notas do CFOP ${escapar(cfop || "(vazio)")}`,
        subtitulo: `${escapar($("#filtro_filial option:selected").text())} · competência ${competenciaTexto(f.competencia)}`,
        url: `/contabil_apuracao_icms/notas?${params}`,
        vazio: "Nenhuma nota com este CFOP na competência.",
        resumo: (d) => `${numero(d.total)} ${d.total === 1 ? "nota" : "notas"}`,
        cabecalho: [["Nota"], ["Cliente / fornecedor"], ["Valor contábil", true], ["Base", true], ["Imposto", true], ["Isentas", true], ["Outras", true]],
        desenhar: (n) => `<tr>
            <td class="text-nowrap"><div class="grid-titulo grid-numero">${escapar(n.numero || n.nota)}${n.serie ? `<span class="grid-subtitulo"> série ${escapar(n.serie)}</span>` : ""}</div>
                <div class="grid-subtitulo">${dataBr(n.data) || "—"}${n.rateio ? ' · <span class="badge badge-info" title="Base e ICMS rateados do total da nota">rateio</span>' : ""}</div></td>
            <td><div>${escapar(n.pessoa || "—")}</div><div class="grid-subtitulo">${escapar(n.transacao || "")}</div></td>
            ${["valor", "base", "imposto", "isento", "outras"].map((c) => `<td class="text-right text-nowrap grid-numero">${moeda(n[c])}</td>`).join("")}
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
    const params = new URLSearchParams({ filial: f.filial, competencia: f.competencia, ...(f.livro ? { livro: f.livro } : {}) });
    abrirExportacao({
        url: `${window.base_url}/accounting/icms_assessment/exportar/${formato}?${params.toString()}`,
        formato,
        // A apuração é sempre de um mês, agrupada por CFOP: o arquivo sai na hora
        total: dados ? dados.entradas.length + dados.saidas.length + dados.outros.length : 0,
        titulo: "Apuração do ICMS",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_livro").val("");
    $("#filtro_texto").val("");
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (salvo.competencia) $("#filtro_competencia").val(salvo.competencia);
    $("#filtro_livro").val(salvo.livro || "");
    $("#filtro_texto").val(salvo.texto || "");
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_apuracao_icms/opcoes`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !corpo) {
        const texto = (corpo && corpo.message) || "Não foi possível carregar as empresas. Recarregue a página.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        return false;
    }
    opcoes = corpo;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(corpo.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    if (corpo.hoje) $("#filtro_competencia").attr("max", corpo.hoje.slice(0, 7));
    return true;
}

$(async function () {
    criarTabela("entradas", "E");
    criarTabela("saidas", "S");
    criarTabela("outros", "");
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = (acao) => {
        clearTimeout(espera);
        espera = setTimeout(acao, 400);
    };
    $("#filtro_filial, #filtro_competencia").on("change", carregar);
    // O livro só vai no cabeçalho do PDF: não precisa calcular de novo
    $("#filtro_livro").on("input", () => comEspera(() => { salvarFiltros(); resumo(); }));
    $("#filtro_texto").on("input", () => comEspera(() => { salvarFiltros(); desenhar(); }));
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    // Linha de CFOP: clique ou Enter abre as notas (a célula de expandir do modo responsivo não conta)
    $(".tela").on("click", "tr[data-cfop]", function (e) {
        if ($(e.target).closest("td.dtr-control").length) return;
        abrirNotas($(this).attr("data-cfop"));
    });
    $(".tela").on("keydown", "tr[data-cfop]", function (e) {
        if (e.key === "Enter") abrirNotas($(this).attr("data-cfop"));
    });

    carregar();
});
