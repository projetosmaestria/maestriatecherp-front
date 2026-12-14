import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Contábil > Planejamento e realização em publicidade (u_PlanejamentoRealizacaoPublicidade.pas do desktop; decisões em
 * ../api/docs/contabil/previsto_realizado/03_publicidade.md). GET /contabil_publicidade (169.02): realizado das contas
 * marcadas para a empresa, de janeiro até a competência, nos blocos de receitas e de despesas (as receitas marcadas como
 * recuperação de despesa vão para o bloco das despesas), com o saldo do mês e o acumulado a partir do saldo anterior.
 * "Contas da publicidade" marca as contas (PUT /contabil_publicidade/contas) e "Alterar" grava o saldo anterior
 * (PUT /contabil_publicidade/saldo_anterior), os dois com 169.01. O clique numa conta analítica abre o razão dela no ano
 * (166.01). Filtros salvos ao voltar, "Limpar", exportação e o histórico das alterações da empresa.
 */

const CHAVE_FILTROS = "contabil_publicidade_filtros";
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
let opcoes = { empresas: [], filial_inicial: 0, exercicio_inicial: 0, ate_inicial: 1 };
let tabela = null;
let ultimo = null;
let contasModal = null;
let historicoDaFilial = null;
const modeloHistorico = () => $("#area_historico").data("modelo");

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const dinheiro = (v, forte = false) => {
    if (v === null || v === undefined) return "";
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return `<span class="grid-numero text-nowrap${n < 0 ? " text-danger" : ""}${forte ? " font-weight-bold" : ""}">${valor(n)}</span>`;
};

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        exercicio: String($("#filtro_exercicio").val() || "").trim(),
        ate: $("#filtro_ate").val() || "",
        contas: $("#filtro_contas").val() || "todas",
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
    };
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}$/.test(f.exercicio)) lista.push("Informe o ano.");
    if (!f.ate) lista.push("Escolha até qual competência.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        ...lerFiltros(),
        reduzido: $("#filtro_reduzido").val(),
        texto: $("#filtro_texto").val() || "",
    }));
}

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const achou = (c, texto) => String(c.conta) === texto || semAcento(c.cod_contabil).includes(texto) || semAcento(c.nome).includes(texto);

/**
 * Linhas da grid: título de cada bloco, as contas e o total do bloco (as contas filtradas pela busca; os totais são
 * sempre os do relatório inteiro).
 */
function linhasDaGrid(d) {
    const texto = semAcento($("#filtro_texto").val());
    const linhas = [];
    const ate = Number(d.ate);
    const doze = (lista) => Array.from({ length: 12 }, (x, i) => (i < ate ? Number(lista[i]) || 0 : null));
    [["R", "Receitas", "receitas"], ["D", "Despesas", "despesas"]].forEach(([bloco, nome, campo]) => {
        const contas = (d.data || []).filter((c) => c.bloco === bloco && (!texto || achou(c, texto)));
        linhas.push({ tipo: "titulo", nome, meses: Array(12).fill(null), total: null });
        contas.forEach((c) => linhas.push({ ...c, tipo: "conta", meses: doze(c.meses) }));
        if (!contas.length) linhas.push({ tipo: "vazio", nome: texto ? "Nenhuma conta encontrada na busca." : "Nenhuma conta com movimento.", meses: Array(12).fill(null), total: null });
        linhas.push({ tipo: "total", nome: `Total das ${nome.toLowerCase()}`, meses: doze(d.totais.meses.map((m) => m[campo])), total: d.totais.ano[campo] });
        if (bloco === "D" && d.tem_recuperacao) {
            linhas.push({ tipo: "total", nome: "Recuperação de despesas", meses: doze(d.totais.meses.map((m) => m.recuperacoes)), total: d.totais.ano.recuperacoes });
        }
    });
    return linhas;
}

function mostrarLinhas() {
    if (!tabela) return;
    if (!ultimo || !ultimo.configurado) {
        tabela.clear().draw();
        resumo(ultimo ? ultimo.total : 0);
        return;
    }
    const linhas = linhasDaGrid(ultimo);
    tabela.clear().rows.add(linhas).draw();
    resumo(ultimo.total, linhas.filter((l) => l.tipo === "conta").length);
}

function resumo(total, mostradas = null) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "conta" : "contas"}`];
    if (mostradas !== null && $("#filtro_texto").val().trim()) partes[0] = `<strong>${numero(mostradas)}</strong> de ${numero(total)} ${total === 1 ? "conta" : "contas"} na busca`;
    if (f.filial) partes.push(escapar($("#filtro_filial option:selected").text()));
    if (f.ate && f.exercicio) partes.push(Number(f.ate) > 1 ? `janeiro a ${MESES[f.ate - 1].toLowerCase()} de ${escapar(f.exercicio)}` : `janeiro de ${escapar(f.exercicio)}`);
    partes.push(escapar($("#filtro_contas option:selected").text()).toLowerCase());
    if (f.zeradas === "S") partes.push("com as zeradas");
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_publicidade").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    if (!d) {
        $("#pb_periodo, #pb_anterior, #pb_receitas, #pb_despesas, #pb_acumulado").text("—");
        $("#pb_rotulo_anterior").text("Saldo anterior");
        $("#tabela_totais thead, #tabela_totais tbody").html("");
        return;
    }
    const abertas = d.meses.filter((m) => m.no_periodo && m.provisorio);
    const selo = abertas.length
        ? `<span class="badge badge-warning" title="Competências ainda não encerradas: os valores podem mudar">${abertas.length === 1 ? `${escapar(abertas[0].nome)} provisório` : `${abertas.length} meses provisórios`}</span>`
        : '<span class="badge badge-success">Competências encerradas</span>';
    $("#pb_periodo").html(`${escapar(d.periodo_texto)}<div class="mt-1">${selo}</div>`);
    $("#pb_rotulo_anterior").text(`Saldo anterior (até ${d.saldo_anterior.competencia})`);
    $("#pb_anterior").html(d.saldo_anterior.existe ? dinheiro(d.saldo_anterior.valor) || "0,00" : '<span class="text-muted" title="A competência 12 do ano anterior não existe">sem competência</span>');
    $("#pb_rotulo_receitas").text(d.tem_recuperacao ? "Receitas e recuperações no ano" : "Receitas no ano");
    $("#pb_receitas").html(dinheiro(d.totais.ano.receitas + d.totais.ano.recuperacoes) || "—");
    $("#pb_despesas").html(dinheiro(d.totais.ano.despesas) || "—");
    $("#pb_acumulado").html(dinheiro(d.totais.ano.acumulado, true) || "—");

    // Saldo do mês e acumulado, mês a mês (o total do acumulado é o do último mês)
    const meses = d.meses.filter((m) => m.no_periodo);
    $("#tabela_totais thead").html(`<tr><th></th>${meses.map((m) => `<th class="text-right">${escapar(m.curto)}${m.provisorio ? " *" : ""}</th>`).join("")}<th class="text-right border-left">Ano</th></tr>`);
    const linha = (rotulo, chave, forte) => `<tr${forte ? ' class="font-weight-bold"' : ""}><td>${rotulo}</td>
        ${d.totais.meses.map((m) => `<td class="text-right">${dinheiro(m[chave], forte)}</td>`).join("")}
        <td class="text-right border-left">${dinheiro(d.totais.ano[chave], forte)}</td></tr>`;
    $("#tabela_totais tbody").html(
        linha("Receitas", "receitas")
        + (d.tem_recuperacao ? linha("Recuperação de despesas", "recuperacoes") : "")
        + linha("Despesas", "despesas")
        + linha(d.tem_recuperacao ? "Saldo do mês (receitas + recuperações − despesas)" : "Saldo do mês (receitas − despesas)", "saldo", true)
        + `<tr><td>Saldo anterior (até ${escapar(d.saldo_anterior.competencia)})</td>${meses.map(() => "<td></td>").join("")}<td class="text-right border-left">${dinheiro(d.saldo_anterior.valor)}</td></tr>`
        + linha("Saldo acumulado", "acumulado", true),
    );
}

function avisos(d) {
    const lista = [];
    if (!d.configurado) {
        lista.push(`Nenhuma conta marcada para a publicidade desta empresa. Clique em <strong>Contas da publicidade</strong> para escolher as contas de receita e de despesa.`);
    } else if (!d.total) {
        lista.push("Nenhuma conta marcada com movimento nesse período. Para ver todas as contas marcadas, mostre as contas zeradas.");
    }
    if (!d.saldo_anterior.existe) {
        lista.push(`A competência ${escapar(d.saldo_anterior.competencia)} não existe para esta empresa: o saldo anterior fica zerado e não pode ser gravado até ela ser criada (Contábil > Competências).`);
    }
    if (d.provisorio) lista.push("Há competências ainda não encerradas no período (marcadas com *): os valores delas são provisórios.");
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
    return r.status === 403 ? texto : escapar(texto);
}

function celulaConta(l) {
    if (l.tipo === "titulo") return `<div class="grid-titulo text-uppercase">${escapar(l.nome)}</div>`;
    if (l.tipo === "vazio") return `<span class="text-muted">${escapar(l.nome)}</span>`;
    if (l.tipo === "total") return `<div class="font-weight-bold">${escapar(l.nome)}</div>`;
    const partes = [escapar(l.cod_contabil)];
    if ($("#filtro_reduzido").val() !== "N") partes.push(`reduzido ${escapar(l.conta)}`);
    partes.push(l.natureza === "C" ? "crédito" : "débito");
    const lista = (l.recuperacao ? '<span class="badge badge-info mr-1">recuperação de despesa</span>' : "") + (l.ativa ? "" : '<span class="badge badge-secondary">inativa</span>');
    const selos = lista ? `<div>${lista}</div>` : "";
    const nome = `${l.sintetica ? `<div class="grid-titulo">${escapar(l.nome)}</div>` : `<div>${escapar(l.nome)}</div>`}${selos}`;
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const recuo = Math.min(Math.max((Number(l.nivel) || 0) - 1, 0), 8) * (estreita ? 8 : 12);
    return `<div style="padding-left: ${recuo}px${estreita ? "; max-width: 11rem" : "; min-width: 14rem"}">${nome}<div class="grid-subtitulo">${partes.join(" · ")}</div></div>`;
}

function criarGrid() {
    if (tabela) return;
    const mesNoCabecalho = (i) => `<th class="text-right">${CURTOS[i]}</th>`;
    $("#datatable-publicidade").html(`
        <table id="datatable-publicidade-lista" class="table grid-padrao w-100">
            <thead><tr><th>Conta</th>${CURTOS.map((m, i) => mesNoCabecalho(i)).join("")}<th class="text-right border-left">Total</th></tr></thead>
            <tbody></tbody>
        </table>`);
    const forte = (l) => l.tipo === "total" || (l.tipo === "conta" && l.sintetica);
    const colunas = [{ data: null, responsivePriority: 1, render: (v, t, l) => celulaConta(l) }];
    for (let i = 0; i < 12; i += 1) {
        // Os meses mais recentes ficam visíveis por mais tempo em telas estreitas
        colunas.push({ data: null, className: "text-right", responsivePriority: 20 - i, render: (v, t, l) => dinheiro(l.meses[i], forte(l)) });
    }
    colunas.push({ data: null, className: "text-right border-left", responsivePriority: 2, render: (v, t, l) => dinheiro(l.total, forte(l)) });
    tabela = $("#datatable-publicidade-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        paging: false,
        info: false,
        language: { ...IDIOMA_DATATABLE, emptyTable: "Sem dados para mostrar com esses filtros." },
        sDom: "rt",
        data: [],
        columns: colunas,
        createdRow: (linha, l) => {
            if (l.tipo === "conta" && !l.sintetica) $(linha).css("cursor", "pointer").attr("title", "Ver o razão da conta no ano");
            if (l.tipo === "titulo" || l.tipo === "total") $(linha).addClass("bg-light");
            if (l.tipo === "total") $(linha).addClass("font-weight-bold");
        },
    });
}

/** Mostra só as colunas dos meses até a competência (os outros ficam em branco na exportação, como no desktop). */
function ajustarMeses(ate) {
    if (!tabela) return;
    for (let i = 0; i < 12; i += 1) tabela.column(i + 1).visible(i < ate, false);
    tabela.columns.adjust();
}

/** Abre o Relatório razão da conta e da empresa, de janeiro até o fim da competência. */
function abrirRazao(c) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const d = ultimo;
    const fim = Number(d.ate);
    const ultimoDia = new Date(d.exercicio, fim, 0).getDate();
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(d.empresa.filial),
        periodo: "datas",
        competencia: "",
        data_inicial: `${d.exercicio}-01-01`,
        data_final: `${d.exercicio}-${String(fim).padStart(2, "0")}-${String(ultimoDia).padStart(2, "0")}`,
        conta: { codigo: Number(c.conta), texto: [c.cod_contabil, c.nome].filter(Boolean).join(" - ") },
        contrapartidas: "N",
        ordem: "contabil",
        texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

/** Histórico das alterações da empresa (contas marcadas e saldo anterior), refeito ao trocar a empresa. */
function mostrarHistorico(filial) {
    if (!modeloHistorico() || historicoDaFilial === filial) return;
    historicoDaFilial = filial;
    $("#area_historico").html(filial ? modeloHistorico() : "");
    if (filial) iniciarHistorico({ tabela: "contabil_publicidade", registroId: filial });
}

async function recarregar() {
    salvarFiltros();
    resumo(0);
    const filtros = lerFiltros();
    mostrarHistorico(filtros.filial);
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o planejamento e realização em publicidade:</strong> ${faltando.map(escapar).join(" ")}`);
        ultimo = null;
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-publicidade").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_publicidade", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-publicidade").removeClass("opacity-50");
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar o planejamento e realização em publicidade agora. Tente novamente."));
        ultimo = null;
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    ultimo = r.dados;
    avisos(r.dados);
    mostrarCabecalho(r.dados);
    ajustarMeses(Number(r.dados.ate));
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
        url: `${window.base_url}/accounting/advertising_fund/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Planejamento e realização em publicidade",
    });
}

function semPermissaoGravar() {
    const aviso = avisoPermissao("gravar");
    if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return Boolean(aviso);
}

/* ---------- Saldo anterior ---------- */

async function alterarSaldoAnterior() {
    if (semPermissaoGravar()) return;
    const f = lerFiltros();
    if (pendencias(f).length || !ultimo) {
        Swal.fire({ icon: "warning", title: "Escolha a empresa e o ano", text: "O saldo anterior é o acumulado até dezembro do ano anterior ao escolhido." });
        return;
    }
    const d = ultimo;
    const { value, isConfirmed } = await Swal.fire({
        title: "Saldo acumulado anterior",
        html: `<p class="text-left small mb-2">Saldo da publicidade de ${escapar(d.empresa.filial)} - ${escapar(d.empresa.nome)} até <strong>${escapar(d.saldo_anterior.competencia)}</strong>.
            É o ponto de partida do acumulado de ${escapar(d.exercicio)}. Use negativo (−) quando as despesas passaram das receitas.</p>`,
        input: "text",
        inputValue: valor(d.saldo_anterior.valor),
        inputAttributes: { inputmode: "decimal", "aria-label": "Saldo acumulado anterior", autocomplete: "off" },
        showCancelButton: true,
        confirmButtonText: "Salvar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (/^\s*-?[\d.]*(,\d{0,2})?\s*$/.test(v || "") && /\d/.test(v || "") ? undefined : "Informe um valor, ex.: 12.500,00"),
    });
    if (!isConfirmed) return;
    const r = await api_requisicao("PUT", "/contabil_publicidade/saldo_anterior", { filial: Number(f.filial), exercicio: Number(f.exercicio), valor: String(value).trim() });
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar o saldo anterior");
        return;
    }
    toastr.success("Saldo anterior gravado.");
    historicoDaFilial = null;
    recarregar();
}

/* ---------- Contas da publicidade ---------- */

function itemConta(c, bloco) {
    const id = `conta_${bloco}_${c.conta}`;
    const recuo = Math.min(Math.max((Number(c.nivel) || 0) - 1, 0), 6) * 14;
    const nome = c.sintetica ? `<strong>${escapar(c.nome)}</strong>` : escapar(c.nome);
    const recuperacao = bloco === "R"
        ? `<div class="custom-control custom-switch recuperacao" title="A conta vai para o bloco das despesas e soma no saldo do mês">
               <input type="checkbox" class="custom-control-input chk-recuperacao" id="rec_${c.conta}" ${c.recuperacao ? "checked" : ""} ${c.marcada ? "" : "disabled"}>
               <label class="custom-control-label" for="rec_${c.conta}">Recuperação</label>
           </div>`
        : "";
    return `<div class="item-conta" data-busca="${escapar(semAcento(`${c.conta} ${c.cod_contabil} ${c.nome}`))}" style="padding-left: calc(.6rem + ${recuo}px)">
        <input type="checkbox" class="mt-1 chk-conta" id="${id}" value="${escapar(c.conta)}" ${c.marcada ? "checked" : ""}>
        <label for="${id}">${nome}${c.ativa ? "" : ' <span class="badge badge-secondary">inativa</span>'}
            <span class="d-block grid-subtitulo">${escapar(c.cod_contabil)} · reduzido ${escapar(c.conta)}${c.sintetica ? " · sintética" : ""}</span></label>
        ${recuperacao}
    </div>`;
}

function contarMarcadas() {
    ["R", "D"].forEach((b) => {
        const n = $(`#contas_${b} .chk-conta:checked`).length;
        $(`#contas_qtd_${b}`).text(n ? `· ${n} ${n === 1 ? "marcada" : "marcadas"}` : "");
    });
}

async function abrirContas() {
    if ($("#btnContas").attr("data-sem-permissao") || semPermissaoGravar()) return;
    const filial = lerFiltros().filial;
    if (!filial) {
        Swal.fire({ icon: "warning", title: "Escolha a empresa", text: "As contas da publicidade são marcadas por empresa." });
        return;
    }
    let r;
    try {
        r = await consultar("/contabil_publicidade/contas", { filial });
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        Swal.fire({ icon: "error", title: "Contas da publicidade", html: textoErro(r, "Não foi possível carregar as contas agora. Tente novamente.") });
        return;
    }
    contasModal = r.dados;
    $("#contas_empresa").html(`Empresa: <strong>${escapar(contasModal.empresa.filial)} - ${escapar(contasModal.empresa.nome)}</strong>`);
    $("#contas_R").html(contasModal.receitas.length ? contasModal.receitas.map((c) => itemConta(c, "R")).join("") : '<p class="text-muted p-2 mb-0">Nenhuma conta de receita no plano de contas.</p>');
    $("#contas_D").html(contasModal.despesas.length ? contasModal.despesas.map((c) => itemConta(c, "D")).join("") : '<p class="text-muted p-2 mb-0">Nenhuma conta de despesa no plano de contas.</p>');
    $("#contas_busca").val("");
    contarMarcadas();
    $("#modal_contas").modal("show");
}

async function gravarContas() {
    const marcadas = (b) => $(`#contas_${b} .chk-conta:checked`).map((i, el) => Number(el.value)).get();
    const corpo = {
        filial: Number(contasModal.empresa.filial),
        receitas: marcadas("R"),
        despesas: marcadas("D"),
        recuperacao: $("#contas_R .item-conta").filter((i, el) => $(el).find(".chk-conta").is(":checked") && $(el).find(".chk-recuperacao").is(":checked"))
            .map((i, el) => Number($(el).find(".chk-conta").val())).get(),
    };
    const r = await api_requisicao("PUT", "/contabil_publicidade/contas", corpo);
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível gravar as contas da publicidade");
        return;
    }
    $("#modal_contas").modal("hide");
    toastr.success(r.mensagem || "Contas da publicidade gravadas.");
    historicoDaFilial = null;
    recarregar();
}

/* ---------- Filtros ---------- */

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_exercicio").val(opcoes.exercicio_inicial || "");
    $("#filtro_ate").val(String(opcoes.ate_inicial || 1));
    $("#filtro_contas").val("todas");
    $("#filtro_zeradas").val("N");
    $("#filtro_reduzido").val("S");
    $("#filtro_texto").val("");
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (salvo) {
        if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
        if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
        if (/^\d{1,2}$/.test(salvo.ate || "") && Number(salvo.ate) >= 1 && Number(salvo.ate) <= 12) $("#filtro_ate").val(String(Number(salvo.ate)));
        const opcao = (campo, valores) => { if (valores.includes(salvo[campo])) $(`#filtro_${campo}`).val(salvo[campo]); };
        opcao("contas", ["todas", "totalizadoras", "operacionais"]);
        opcao("zeradas", ["S", "N"]);
        opcao("reduzido", ["S", "N"]);
        if (typeof salvo.texto === "string") $("#filtro_texto").val(salvo.texto.slice(0, 100));
    }
    // Link do Log de usuário (?filial=): abre na empresa do registro
    const daUrl = new URLSearchParams(location.search).get("filial");
    if (daUrl && $(`#filtro_filial option[value="${daUrl}"]`).length) $("#filtro_filial").val(daUrl);
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_publicidade/opcoes", {});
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
    // Guarda a seção de histórico (vem do servidor só com 065.01) para refazê-la a cada empresa
    if ($("#area_historico #secao_historico").length) $("#area_historico").data("modelo", $("#area_historico").html());
    $("#area_historico").html("");
    criarGrid();
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    $("#filtro_filial, #filtro_exercicio, #filtro_ate, #filtro_contas, #filtro_zeradas").on("change", recarregar);
    $("#filtro_reduzido").on("change", () => {
        salvarFiltros();
        if (tabela) tabela.rows().invalidate().draw(false);
    });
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
    $("#datatable-publicidade").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("td.dtr-control").length || $(this).hasClass("child")) return;
        const linha = tabela && tabela.row(this).data();
        if (linha && linha.tipo === "conta" && !linha.sintetica) abrirRazao(linha);
    });
    $("#btnSaldoAnterior").on("click", alterarSaldoAnterior);
    $("#btnContas").on("click", abrirContas);
    $("#btnGravarContas").on("click", gravarContas);
    $("#modal_contas").on("change", ".chk-conta", function () {
        $(this).closest(".item-conta").find(".chk-recuperacao").prop("disabled", !this.checked).prop("checked", this.checked && $(this).closest(".item-conta").find(".chk-recuperacao").is(":checked"));
        contarMarcadas();
    });
    $("#modal_contas").on("shown.bs.modal", () => $("#contas_busca").trigger("focus"));
    $("#contas_busca").on("input", function () {
        const texto = semAcento(this.value);
        $("#modal_contas .item-conta").each((i, el) => $(el).toggleClass("d-none", Boolean(texto) && !String($(el).data("busca")).includes(texto)));
    });

    recarregar();
});
