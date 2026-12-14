import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, botaoMaisAcoes } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Balancete (u_relBalanceteContabil.pas e relatorioBalanceteContabil.fr3 do desktop; decisões em
 * ../api/docs/contabil/balancete/01_levantamento.md). Só leitura (GET /contabil_balancete, permissão 167.01).
 *   - Mensal: cada conta com saldo anterior, débitos, créditos e saldo atual (valor e D/C) e os totais com a diferença.
 *   - Anual: o saldo de cada conta no fim de cada mês do exercício (negativo = devedor) e o total (saldo do último mês).
 * A árvore vem na ordem do código contábil, com o nome recuado pelo nível e as sintéticas em destaque. O clique numa
 * conta analítica abre o razão dela no período (tela Relatório razão, 166.01); o menu da linha também abre os
 * lançamentos da conta (164.01). Filtros salvos ao voltar, "Limpar" e a exportação (PDF, XLSX e CSV) com todas as contas.
 */

const CHAVE_FILTROS = "contabil_balancete_filtros";
let opcoes = { empresas: [], filial_inicial: 0, competencia_inicial: "", hoje: "" };
let tabela = null;
let modoDaGrid = null; // "mensal" | "anual:<último mês>" da grid montada
let ultimo = null; // última consulta

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const comDc = (v, dc, forte = false) => `<span class="grid-numero text-nowrap">${forte ? "<strong>" : ""}${valor(v)}${forte ? "</strong>" : ""} <small class="text-muted">${escapar(dc)}</small></span>`;
const dinheiro = (v) => (Number(v) ? `<span class="grid-numero">${valor(v)}</span>` : '<span class="text-muted">—</span>');
const comSinal = (v) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return `<span class="grid-numero text-nowrap${n < 0 ? " text-danger" : ""}">${valor(n)}</span>`;
};

function modo() {
    return $("#filtro_modo").val() === "anual" ? "anual" : "mensal";
}

function mostrarCamposPeriodo() {
    const anual = modo() === "anual";
    $(".campo-mensal").toggleClass("d-none", anual);
    $(".campo-anual").toggleClass("d-none", !anual);
    $(".so-mensal").toggleClass("d-none", anual);
    $("#nota_anual").toggleClass("d-none", !anual);
}

function lerFiltros() {
    const anual = modo() === "anual";
    const competencia = $("#filtro_competencia").val() || "";
    const filtros = {
        filial: $("#filtro_filial").val() || "",
        modo: anual ? "anual" : "mensal",
        exercicio: anual ? String($("#filtro_exercicio").val() || "").trim() : competencia.slice(0, 4),
        nivel: $("#filtro_nivel").val() || "analitico",
        tipo_conta: $("#filtro_tipo_conta").val() || "todas",
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
        resultado: $("#filtro_resultado").val() === "S" ? "S" : "N",
    };
    if (!anual) filtros.mes = competencia ? String(Number(competencia.slice(5, 7))) : "";
    return filtros;
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (f.modo === "mensal" && !/^\d{4}$/.test(f.exercicio)) lista.push("Informe a competência.");
    if (f.modo === "anual" && !(/^\d{4}$/.test(f.exercicio) && Number(f.exercicio) > 1900 && Number(f.exercicio) < 2100)) lista.push("Informe o exercício (ano com 4 dígitos).");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        filial: $("#filtro_filial").val() || "",
        modo: modo(),
        competencia: $("#filtro_competencia").val() || "",
        exercicio: $("#filtro_exercicio").val() || "",
        nivel: $("#filtro_nivel").val(),
        tipo_conta: $("#filtro_tipo_conta").val(),
        zeradas: $("#filtro_zeradas").val(),
        resultado: $("#filtro_resultado").val(),
        reduzido: $("#filtro_reduzido").val(),
        texto: $("#filtro_texto").val() || "",
    }));
}

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Busca de conta (só na tela): as contas cujo reduzido, código contábil ou nome têm o texto e as sintéticas acima
 * delas, para a árvore continuar legível. Os totais e a exportação continuam sendo os do balancete inteiro.
 */
function filtrarContas(linhas) {
    const texto = semAcento($("#filtro_texto").val());
    if (!texto) return linhas;
    const incluir = new Set();
    const acima = []; // sintéticas do caminho até a linha atual
    linhas.forEach((c, i) => {
        const nivel = Number(c.nivel) || 0;
        while (acima.length && (Number(linhas[acima[acima.length - 1]].nivel) || 0) >= nivel) acima.pop();
        const achou = String(c.conta) === texto || semAcento(c.cod_contabil).includes(texto) || semAcento(c.nome).includes(texto);
        if (achou) {
            acima.forEach((j) => incluir.add(j));
            incluir.add(i);
        }
        if (c.sintetica) acima.push(i);
    });
    return linhas.filter((c, i) => incluir.has(i));
}

function mostrarLinhas() {
    if (!tabela || !ultimo) return;
    const linhas = filtrarContas(ultimo.data || []);
    tabela.clear().rows.add(linhas).draw();
    resumo(ultimo.total, linhas.length);
}

function resumo(total, mostradas = null) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "conta" : "contas"}`];
    if (mostradas !== null && $("#filtro_texto").val().trim()) partes[0] = `<strong>${numero(mostradas)}</strong> de ${numero(total)} ${total === 1 ? "conta" : "contas"} na busca`;
    if (f.filial) partes.push(escapar($("#filtro_filial option:selected").text()));
    if (f.modo === "anual") partes.push(`exercício ${escapar(f.exercicio)}`);
    else if (f.mes) partes.push(`competência ${String(f.mes).padStart(2, "0")}/${escapar(f.exercicio)}`);
    partes.push(f.nivel === "sintetico" ? "só as sintéticas" : "todas as contas");
    if (f.tipo_conta !== "todas") partes.push(escapar($("#filtro_tipo_conta option:selected").text().toLowerCase()));
    if (f.zeradas === "S") partes.push("com as zeradas");
    if (f.resultado === "S") partes.push("resultado acumulando o saldo");
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_balancete").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    ultimo = d;
    if (!d) {
        $("#bal_periodo, #bal_contas, #bal_debitos, #bal_creditos, #bal_diferenca").text("—");
        $("#bal_base").text("");
        return;
    }
    const situacao = d.situacao_texto ? ` <span class="badge ${d.situacao === "E" ? "badge-success" : "badge-warning"}">${escapar(d.situacao_texto)}</span>` : "";
    $("#bal_periodo").html(`${escapar(d.periodo_texto)}${situacao}`);
    $("#bal_base").text(`${d.tipo_competencia_texto}. ${d.base_texto}`);
    $("#bal_contas").text(numero(d.total));
    $("#bal_debitos").text(valor(d.totais.debitos));
    $("#bal_creditos").text(valor(d.totais.creditos));
    const t = d.totais;
    if (t.confere === false) {
        $("#bal_diferenca").html(`<span class="text-danger font-weight-bold">${valor(Math.abs(t.diferenca))}</span>`);
    } else if (t.confere === true) {
        $("#bal_diferenca").html('<span class="text-success"><i class="fas fa-check mr-1"></i>Confere</span>');
    } else {
        $("#bal_diferenca").html('<span class="text-muted" title="Só com todas as contas os débitos e créditos precisam fechar">—</span>');
    }
}

/** Avisos do resultado: débitos e créditos que não fecham e lançamentos em contas fora do balancete. */
function avisos(d) {
    const lista = [];
    if (!d.total) lista.push("Nenhuma conta com saldo ou movimento com esses filtros. Para ver todas as contas, mostre as contas zeradas.");
    if (d.modo === "mensal" && d.totais.confere === false) {
        lista.push(`<strong>Débitos e créditos não fecham</strong>: diferença de ${valor(Math.abs(d.totais.diferenca))} na competência.`);
    }
    if (d.totais.fora) {
        const f = d.totais.fora;
        lista.push(`Há lançamentos em contas que não aparecem no balancete (conta sintética, desmarcada para o balancete no plano contábil ou fora do plano): reduzido ${f.contas.map(escapar).join(", ")} · débitos ${valor(f.debitos)} · créditos ${valor(f.creditos)}.`);
    }
    alerta(lista.join("<br>"));
}

async function consultar(caminho, params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}${caminho}?${busca.toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    // 403 vem da API com o caminho da permissão em HTML; os demais como texto
    return r.status === 403 ? texto : escapar(texto);
}

/** Célula da conta: nome recuado pelo nível (sintéticas em destaque) e, embaixo, o código contábil e o reduzido. */
function celulaConta(c) {
    const reduzido = $("#filtro_reduzido").val() !== "N" ? ` · reduzido ${escapar(c.conta)}` : "";
    const inativa = c.ativa ? "" : ' <span class="badge badge-secondary">inativa</span>';
    const nome = c.sintetica ? `<div class="grid-titulo">${escapar(c.nome)}${inativa}</div>` : `<div>${escapar(c.nome)}${inativa}</div>`;
    // No celular, recuo menor e nome com largura limitada (quebra a linha): o DataTables responsivo mede a largura
    // natural da célula e, com o nome inteiro numa linha, esconderia o saldo da conta
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const recuo = Math.min(Number(c.nivel) || 0, 8) * (estreita ? 8 : 14);
    return `<div style="padding-left: ${recuo}px${estreita ? "; max-width: 11rem" : ""}">${nome}<div class="grid-subtitulo">${escapar(c.cod_contabil)}${reduzido}</div></div>`;
}

/** Menu da linha (contas analíticas): razão e lançamentos da conta no período. */
function menuDaConta() {
    const item = (acao, icone, texto) => {
        const aviso = avisoPermissao(acao);
        const atributos = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-acao-conta="${acao}"`;
        return `<a class="dropdown-item" href="#" ${atributos}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    };
    return `<h6 class="dropdown-header">Desta conta no período</h6>${item("razao", "fa-list-ul", "Razão da conta")}${item("lancamentos", "fa-search-dollar", "Lançamentos contábeis")}`;
}

function colunasMensal() {
    return [
        { data: null, responsivePriority: 1, render: celulaConta },
        { data: null, className: "text-right", responsivePriority: 4, render: (c) => comDc(c.saldo_anterior, c.saldo_anterior_dc) },
        { data: "debitos", className: "text-right", responsivePriority: 3, render: dinheiro },
        { data: "creditos", className: "text-right", responsivePriority: 3, render: dinheiro },
        { data: null, className: "text-right", responsivePriority: 1, render: (c) => comDc(c.saldo_atual, c.saldo_atual_dc, c.sintetica) },
    ];
}

function colunasAnual(ultimoMes) {
    const colunas = [{ data: null, responsivePriority: 1, render: celulaConta }];
    for (let i = 0; i < ultimoMes; i += 1) {
        colunas.push({ data: null, className: "text-right", responsivePriority: 10 + (ultimoMes - i), render: (c) => comSinal(c.meses[i]) });
    }
    colunas.push({ data: null, className: "text-right", responsivePriority: 2, render: (c) => `<strong>${comSinal(c.saldo_atual_sinal)}</strong>` });
    return colunas;
}

function cabecalhoAnual(d) {
    const meses = d.meses.filter((m) => m.calculado);
    return meses.map((m) => `<th class="text-right" title="${escapar(m.situacao_texto)}">${escapar(m.rotulo.slice(0, 3))}${m.situacao === "E" ? "" : ' <i class="fas fa-lock-open text-warning small"></i>'}</th>`).join("") + '<th class="text-right">Total</th>';
}

/** Monta a grid do modo (a do anual muda com a quantidade de meses). */
function criarGrid(d) {
    const anual = d && d.modo === "anual";
    const chave = anual ? `anual:${d.ultimo_mes}` : "mensal";
    if (tabela && modoDaGrid === chave) return;
    if (tabela) {
        tabela.destroy();
        tabela = null;
    }
    modoDaGrid = chave;
    const cabecalho = anual
        ? `<th>Conta</th>${cabecalhoAnual(d)}`
        : '<th>Conta</th><th class="text-right">Saldo anterior</th><th class="text-right">Débitos</th><th class="text-right">Créditos</th><th class="text-right">Saldo atual</th>';
    $("#datatable-balancete").html(`
        <table id="datatable-balancete-lista" class="table grid-padrao w-100">
            <thead><tr>${cabecalho}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const colunas = anual ? colunasAnual(d.ultimo_mes) : colunasMensal();
    colunas.push({
        // Menor prioridade: no celular sai primeiro (o clique na linha já abre o razão) e o saldo fica visível
        data: null, className: "text-right text-nowrap", responsivePriority: 50,
        render: (c) => (c.sintetica ? "" : `<div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-razao" title="Ver o razão da conta no período"><i class="fas fa-list-ul mr-1"></i>Razão</button>
            ${botaoMaisAcoes(menuDaConta())}
        </div>`),
    });
    tabela = $("#datatable-balancete-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        deferRender: true,
        pageLength: 100,
        lengthMenu: [[100, 500, -1], [100, 500, "Todas"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        data: [],
        columns: colunas,
        createdRow: (linha, c) => {
            if (!c.sintetica) $(linha).css("cursor", "pointer");
            else $(linha).addClass("font-weight-bold");
        },
    });
}

/** Período do razão e dos lançamentos a partir dos filtros: a competência (mensal) ou o ano inteiro (anual). */
function periodo(d) {
    if (d.modo === "anual") return { inicio: `${d.exercicio}-01-01`, fim: `${d.exercicio}-12-31` };
    return { competencia: `${d.exercicio}-${String(d.mes).padStart(2, "0")}` };
}

function textoConta(c) {
    return [c.cod_contabil, c.nome].filter(Boolean).join(" - ") || `Conta ${c.conta}`;
}

/** Abre o Relatório razão filtrado pela conta, empresa e período (filtros salvos da tela do razão). */
function abrirRazao(c) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const d = ultimo;
    const p = periodo(d);
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(d.empresa.filial),
        periodo: p.competencia ? "competencia" : "datas",
        competencia: p.competencia || "",
        data_inicial: p.inicio || "",
        data_final: p.fim || "",
        conta: { codigo: Number(c.conta), texto: textoConta(c) },
        contrapartidas: "N",
        ordem: "contabil",
        texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

/** Abre Lançamentos contábeis filtrado pela conta e empresa (no mensal, também pela competência na busca). */
function abrirLancamentos(c) {
    const d = ultimo;
    const p = periodo(d);
    sessionStorage.setItem("lancamentos_contabeis_filtros", JSON.stringify({
        texto: p.competencia ? `${p.competencia.slice(5, 7)}/${p.competencia.slice(0, 4)}` : "",
        filial: String(d.empresa.filial),
        situacao: "",
        origem: "",
        data_inicial: p.inicio || "",
        data_final: p.fim || "",
        lote: "",
        titulo_pagar: "",
        titulo_receber: "",
        conta: { codigo: Number(c.conta), texto: textoConta(c) },
        valor_inicial: "",
        valor_final: "",
    }));
    sessionStorage.removeItem("lancamentos_contabeis_filtro_avancado");
    location.href = `${window.base_url}/accounting/entries`;
}

async function recarregar() {
    salvarFiltros();
    resumo(0);
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o balancete:</strong> ${faltando.map(escapar).join(" ")}`);
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-balancete").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_balancete", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-balancete").removeClass("opacity-50");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar o balancete agora. Tente novamente."));
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    // Resposta de uma consulta anterior (filtros trocados no meio): descarta
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    criarGrid(r.dados);
    avisos(r.dados);
    mostrarCabecalho(r.dados);
    ultimo = r.dados;
    mostrarLinhas();
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const params = new URLSearchParams({ ...f, reduzido: $("#filtro_reduzido").val() === "N" ? "N" : "S" });
    abrirExportacao({
        url: `${window.base_url}/accounting/trial_balance/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Balancete",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_modo").val("mensal");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_exercicio").val(opcoes.hoje ? opcoes.hoje.slice(0, 4) : "");
    $("#filtro_nivel").val("analitico");
    $("#filtro_tipo_conta").val("todas");
    $("#filtro_zeradas").val("N");
    $("#filtro_resultado").val("N");
    $("#filtro_reduzido").val("S");
    $("#filtro_texto").val("");
    mostrarCamposPeriodo();
}

/** Filtros salvos ao voltar para a tela ou pedidos por outra tela (ex.: "Balancete desta competência" em Competências). */
function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (["mensal", "anual"].includes(salvo.modo)) $("#filtro_modo").val(salvo.modo);
    if (/^\d{4}-\d{2}$/.test(salvo.competencia || "")) $("#filtro_competencia").val(salvo.competencia);
    if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
    const opcao = (campo, valores) => { if (valores.includes(salvo[campo])) $(`#filtro_${campo}`).val(salvo[campo]); };
    opcao("nivel", ["analitico", "sintetico"]);
    opcao("tipo_conta", ["todas", "A", "P", "L", "patrimoniais", "R", "C"]);
    opcao("zeradas", ["S", "N"]);
    opcao("resultado", ["S", "N"]);
    opcao("reduzido", ["S", "N"]);
    if (typeof salvo.texto === "string") $("#filtro_texto").val(salvo.texto.slice(0, 100));
    mostrarCamposPeriodo();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_balancete/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    };
    $("#filtro_modo").on("change", () => {
        mostrarCamposPeriodo();
        recarregar();
    });
    $("#filtro_filial, #filtro_competencia, #filtro_nivel, #filtro_tipo_conta, #filtro_zeradas, #filtro_resultado").on("change", recarregar);
    $("#filtro_exercicio").on("input", comEspera);
    // O código reduzido só muda a exibição: redesenha sem consultar
    $("#filtro_reduzido").on("change", () => {
        salvarFiltros();
        if (tabela) tabela.rows().invalidate().draw(false);
    });
    // A busca só filtra as contas já calculadas: redesenha sem consultar
    let esperaBusca = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(esperaBusca);
        esperaBusca = setTimeout(() => {
            salvarFiltros();
            mostrarLinhas();
        }, 250);
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    const $grid = $("#datatable-balancete");
    $grid.on("click", "tbody tr", function (e) {
        // Linha de detalhe do modo responsivo, o "+" e o menu da linha não abrem o razão
        if ($(e.target).closest("td.dtr-control, .dropdown-menu, .dropdown-toggle").length || $(this).hasClass("child")) return;
        const linha = tabela && tabela.row(this).data();
        if (linha && !linha.sintetica) abrirRazao(linha);
    });
    $grid.on("click", "[data-acao-conta]", function (e) {
        e.preventDefault();
        const tr = $(this).closest("tr").hasClass("child") ? $(this).closest("tr").prev() : $(this).closest("tr");
        const linha = tabela && tabela.row(tr).data();
        if (!linha) return;
        if ($(this).attr("data-acao-conta") === "razao") abrirRazao(linha);
        else abrirLancamentos(linha);
    });

    recarregar();
});
