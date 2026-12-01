import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { moeda, dataBr, escapar } from "../../../helpers/acoes_registro.js";
import { historico } from "./acoes.js";

/*
 * Aba "Saldos" da Conciliação bancária: saldo do banco x saldo do sistema dia a dia (GET /conciliacao_bancaria/saldos).
 * Uma linha por dia (mais recentes primeiro), colunas escolhidas pelo usuário (tela "conciliacao_saldos"), prévia do dia
 * com as causas da diferença e atalhos para as abas Extrato e Lançamentos, saldo informado à mão, "Saldo do Open Finance" (o que a sincronização automática trouxe)
 * (Open Finance) e o aviso do saldo conciliado gravado divergente com "Recalcular saldos" (131.01).
 * Sem filtro avançado (decisão 11): a grid é calculada por dia. Permissões sem ocultar nada (data-aviso-* da .tela).
 */

const SELOS = {
    informado: ["badge-success", "Informado", "Saldo informado pelo banco (ou digitado) neste dia"],
    calculado: ["badge-light border", "Calculado", "Saldo informado mais as transações do extrato, sem buraco no caminho"],
    estimado: ["badge-warning", "Estimado", "Há dia sem extrato ou extrato incompleto entre este dia e o saldo informado"],
    sem_dado: ["badge-secondary", "Sem saldo", "A conta não tem saldo informado: importe o OFX, sincronize o Open Finance ou informe o saldo"],
};
const ORIGEM = { O: "OFX", F: "Open Finance", M: "à mão" };
const TIPO = { C: "contábil", D: "disponível" };
const CATEGORIAS = {
    sem_par: ["No banco e não no sistema", "badge-danger"],
    sugerida: ["Sugerida, não confirmada", "badge-info"],
    so_sistema: ["No sistema e não no banco", "badge-light border"],
    sem_extrato: ["Conciliado sem extrato", "badge-warning"],
    valor: ["Valor diferente", "badge-danger"],
    data: ["Data trocada", "badge-warning"],
    ignorada: ["Ignorada", "badge-secondary"],
    pendente: ["Pendente no banco", "badge-light border"],
    incompleto: ["Extrato incompleto", "badge-warning"],
    anterior: ["Diferença anterior", "badge-light border"],
};
const DIREITA = new Set(["moeda", "diferenca", "saldo_banco"]);
const PRIORIDADE = { banco_saldo: 1, diferenca: 2, conc_saldo: 3 };
const zero = (v) => Math.abs(Number(v) || 0) < 0.005;

export const selo = (d) => {
    const [classe, texto, dica] = SELOS[d.selo] || SELOS.sem_dado;
    const origem = d.ponto && d.selo === "informado" ? ` · ${ORIGEM[d.ponto.origem]} ${TIPO[d.ponto.tipo]}` : "";
    return `<span class="badge ${classe}" title="${escapar(dica)}">${texto}${escapar(origem)}</span>`;
};
const valorDif = (v) => (v === null || v === undefined ? '<span class="grid-subtitulo">—</span>'
    : `<span class="grid-numero font-weight-bold ${zero(v) ? "text-success" : "text-danger"}">${zero(v) ? "0,00" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`);
const pendencias = (p) => {
    const itens = Object.entries(p || {}).filter(([k]) => CATEGORIAS[k]);
    return itens.length ? itens.map(([k, n]) => `<span class="badge ${CATEGORIAS[k][1]} mr-1 mb-1" title="${escapar(CATEGORIAS[k][0])}">${escapar(CATEGORIAS[k][0])}${n > 1 ? ` (${n})` : ""}</span>`).join("") : '<span class="grid-subtitulo">—</span>';
};

function celula(c, d) {
    if (c.coluna === "data") return `<span class="grid-titulo text-nowrap">${dataBr(d.data)}</span><div class="grid-subtitulo">${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][new Date(`${d.data}T12:00:00`).getDay()]}${d.coberto ? "" : " · sem extrato"}</div>`;
    if (c.tipo === "saldo_banco") return d.banco_saldo === null ? selo(d) : `<span class="grid-numero">${formatarValor({ tipo: "moeda" }, d.banco_saldo).replace(/<[^>]+>/g, "")}</span><div>${selo(d)}</div>`;
    if (c.tipo === "diferenca") return valorDif(d[c.dado]);
    if (c.tipo === "pendencias") return pendencias(d.pendencias);
    if ((c.coluna.endsWith("entradas") || c.coluna.endsWith("saidas")) && zero(d[c.dado])) return '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, d[c.dado]);
}

/** Aba Saldos. ctx: { contaAtual(), filtros(), irPara(aba, { data, situacao }), aoCarregar(resposta) } */
export function criarAbaSaldos(ctx) {
    let tabela = null;
    let colunas = [];
    let ultima = null;
    const dias = new Map();

    const painel = criarPainelDetalhe({
        chave: "conciliacao_saldos",
        carregar: async (dia) => {
            const f = ctx.filtros();
            const r = await api_requisicao("GET", `/conciliacao_bancaria/saldos/dia?${new URLSearchParams({ conta: f.conta, data: dia, comparar: f.comparar })}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar o dia." };
            return r.dados;
        },
        desenhar: desenharDia,
    });

    function linha(rotulo, valor) { return `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`; }

    function desenharDia(d) {
        const conta = d.conta ? escapar(d.conta.nome) : "";
        const a = d.anterior || {};
        const banco = d.banco_saldo === null ? '<p class="text-muted mb-0">Sem saldo do banco para este dia: importe o OFX, sincronize o Open Finance ou informe o saldo.</p>' : `
            ${linha("Saldo no fim do dia anterior", a.banco_saldo === null ? "—" : moeda(a.banco_saldo))}
            ${linha("+ Entradas no banco", moeda(d.banco_entradas))}
            ${linha("− Saídas no banco", moeda(d.banco_saidas))}
            ${linha("<b>= Saldo do banco</b>", `<b>${moeda(d.banco_saldo)}</b>`)}
            <div class="text-right mt-1">${selo(d)}${d.ponto && d.selo !== "informado" ? ` <span class="grid-subtitulo">a partir do saldo ${ORIGEM[d.ponto.origem]} ${TIPO[d.ponto.tipo]} do fim de ${dataBr(d.ponto.dia)}</span>` : ""}</div>`;
        const grupos = (d.grupos || []).map((g) => `
            <div class="sld-causa">
                <div class="d-flex justify-content-between align-items-start" style="gap:.5rem">
                    <div><span class="badge ${(CATEGORIAS[g.categoria] || [])[1] || "badge-light"}">${escapar(g.rotulo)}</span> <span class="grid-subtitulo">${g.quantidade}</span></div>
                    ${zero(g.efeito) ? "" : `<span class="grid-numero font-weight-bold">${g.efeito > 0 ? "+" : "−"}${moeda(Math.abs(g.efeito))}</span>`}
                </div>
                <div class="grid-subtitulo">${escapar(g.explicacao)}</div>
                <ul class="sld-itens">${g.itens.slice(0, 15).map((i) => `<li>
                    <div class="d-flex justify-content-between" style="gap:.5rem"><span>${escapar(i.descricao || "")}</span>${i.valor === null || i.valor === undefined ? "" : `<span class="grid-numero text-nowrap">${moeda(i.valor)}</span>`}</div>
                    <div class="grid-subtitulo">${escapar(i.detalhe || "")}${i.linha ? ` · linha ${escapar(i.linha)}` : ""}${i.lancamento ? ` · lançamento ${escapar(i.lancamento)}` : ""}</div></li>`).join("")}
                    ${g.itens.length > 15 ? `<li class="grid-subtitulo">… e mais ${g.itens.length - 15}</li>` : ""}</ul>
                ${g.atalho ? `<button type="button" class="btn btn-sm btn-light border sld-atalho" data-aba="${g.atalho.aba}" data-situacao="${g.atalho.situacao}" data-data="${d.data}">${g.atalho.aba === "extrato" ? "Ver na aba Extrato" : "Ver na aba Lançamentos"}</button>` : ""}
            </div>`).join("");
        const pontos = (d.pontos || []).map((p) => `<div class="pd-linha"><span>${escapar(p.origem_nome)} · ${escapar(p.tipo_nome)}${p.momento ? ` · ${dataBr(p.momento)}` : ""}</span><span class="grid-numero">${moeda(p.saldo)}</span></div>`).join("");
        return {
            titulo: `Dia ${dataBr(d.data)}`,
            subtitulo: `${conta} · ${selo(d)}`,
            corpo: `
                <section class="pd-secao">
                    <div class="pd-indicadores">
                        <div class="pd-indicador"><small>Diferença no fim do dia</small><strong class="${zero(d.diferenca) ? "text-success" : "text-danger"}">${d.diferenca === null ? "—" : moeda(d.diferenca)}</strong><small>${d.comparar === "lancado" ? "banco − lançado" : "banco − conciliado"}</small></div>
                        <div class="pd-indicador"><small>Mudança no dia</small><strong>${d.mudanca === null ? "—" : moeda(d.mudanca)}</strong><small>vinha de ${a.diferenca === null || a.diferenca === undefined ? "—" : moeda(a.diferenca)}</small></div>
                    </div>
                </section>
                <section class="pd-secao"><h3>Banco</h3>${banco}</section>
                <section class="pd-secao"><h3>Sistema</h3>
                    ${linha("Conciliado no fim do dia anterior", moeda(a.conc_saldo))}
                    ${linha("+ Entradas conciliadas", moeda(d.conc_entradas))}
                    ${linha("− Saídas conciliadas", moeda(d.conc_saidas))}
                    ${linha("<b>= Saldo conciliado</b>", `<b>${moeda(d.conc_saldo)}</b>`)}
                    ${linha("Lançado no sistema", moeda(d.lanc_saldo))}
                    ${linha("A conciliar", moeda(d.a_conciliar))}
                </section>
                <section class="pd-secao"><h3>Por que há diferença</h3>
                    ${grupos || '<p class="text-muted mb-0">Nenhuma pendência neste dia.</p>'}
                    ${d.comparar === "lancado" ? '<p class="grid-subtitulo mt-2 mb-0">As causas são apontadas em relação ao saldo conciliado; a diferença para o lançado inclui também o que ainda está "a conciliar".</p>' : ""}
                    ${d.nao_explicado !== null && !zero(d.nao_explicado) ? `<p class="small text-warning mt-2 mb-0">Não explicado pelas linhas e lançamentos do dia: ${moeda(d.nao_explicado)}</p>` : ""}
                </section>
                ${pontos ? `<section class="pd-secao"><h3>Saldos informados</h3>${pontos}</section>` : ""}`,
            rodape: `<div class="d-flex flex-wrap" style="gap:.5rem">
                <button type="button" class="btn btn-primary sld-atalho" data-aba="extrato" data-situacao="pendentes" data-data="${d.data}"><i class="fas fa-check mr-1"></i> Conciliar na aba Extrato</button>
                <button type="button" class="btn btn-outline-secondary sld-atalho" data-aba="lancamentos" data-situacao="todos" data-data="${d.data}"><i class="fas fa-list mr-1"></i> Ver lançamentos do dia</button></div>`,
        };
    }

    painel.elemento.on("click", ".sld-atalho", function () {
        const $b = $(this);
        painel.fechar();
        ctx.irPara($b.data("aba"), { data: String($b.data("data")), situacao: $b.data("situacao") });
    });

    function desenharResumo(r) {
        const s = r.resumo || {};
        const u = s.ultimo_ponto;
        const fim = s.no_fim || {};
        const c = ctx.contaAtual();
        $("#saldos_resumo").html(`
            <div class="pd-indicador"><small>Último saldo informado pelo banco</small><strong>${u ? moeda(u.saldo) : "—"}</strong><small>${u ? `${escapar(u.origem_nome)} · ${escapar(u.tipo_nome)} · ${dataBr(u.momento || u.data)}` : "nenhum saldo informado"}</small></div>
            <div class="pd-indicador"><small>Banco em ${dataBr(fim.data)}</small><strong>${fim.banco_saldo === null || fim.banco_saldo === undefined ? "—" : moeda(fim.banco_saldo)}</strong><small>${fim.selo ? escapar((SELOS[fim.selo] || [])[1] || "") : ""}</small></div>
            <div class="pd-indicador"><small>${r.comparar === "lancado" ? "Lançado" : "Conciliado"} em ${dataBr(fim.data)}</small><strong>${moeda(r.comparar === "lancado" ? fim.lanc_saldo : fim.conc_saldo)}</strong><small>diferença ${fim.diferenca === null || fim.diferenca === undefined ? "—" : moeda(fim.diferenca)}</small></div>
            <div class="pd-indicador"><small>Dias com diferença</small><strong class="${s.dias_com_diferenca ? "text-danger" : "text-success"}">${s.dias_com_diferenca || 0} de ${s.dias || 0}</strong><small>${s.dias_sem_extrato ? `${s.dias_sem_extrato} sem extrato` : "extrato completo"}</small></div>`);
        const div = Number(s.divergencia) || 0;
        const aviso = avisoPermissao("recalcular");
        $("#saldos_aviso_gravado").toggleClass("d-none", zero(div)).html(zero(div) ? "" : `
            <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                <span><i class="fas fa-exclamation-triangle mr-1"></i>O saldo conciliado gravado na conta (${moeda(s.saldo_conciliado_gravado)}, usado pelo desktop) difere da soma dos lançamentos conciliados (${moeda(s.soma_conciliados)}) em <b>${moeda(div)}</b>. A aba calcula pela soma.</span>
                <button type="button" class="btn btn-sm btn-outline-dark" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : 'id="btnRecalcularSaldoConta"'}><i class="fas fa-calculator mr-1"></i> Recalcular saldos</button>
            </div>`);
        const of = c && Number(c.open_finance) === 1;
        $("#btnBuscarSaldo").prop("disabled", !of).attr("title", of ? "Ler agora o saldo disponível da conta no Open Finance (o banco atualiza a cada 6 horas)" : "Conta sem Open Finance: importe o OFX ou informe o saldo");
        desenharInformados(r.pontos || []);
    }

    function desenharInformados(pontos) {
        const sem = avisoPermissao("excluir_saldo");
        $("#saldos_informados_qtd").text(pontos.length);
        $("#saldos_informados").html(pontos.length ? `<div class="table-responsive"><table class="table table-sm mb-0"><thead><tr><th>Data</th><th>Origem</th><th class="text-right">Saldo</th><th class="d-none d-md-table-cell">Quem</th><th></th></tr></thead><tbody>${pontos.map((p) => `
            <tr><td class="text-nowrap">${dataBr(p.momento || p.data)}</td><td>${escapar(p.origem_nome)} · ${escapar(p.tipo_nome)}${p.observacao ? `<div class="grid-subtitulo">${escapar(p.observacao)}</div>` : ""}</td>
            <td class="text-right grid-numero">${moeda(p.saldo)}</td><td class="d-none d-md-table-cell">${escapar(p.usuario_nome || "")}</td>
            <td class="text-right text-nowrap">${p.pode_excluir ? `<button type="button" class="btn btn-sm btn-light border sld-historico" data-codigo="${p.codigo}" title="Histórico de alterações"><i class="fas fa-history"></i></button>
                <button type="button" class="btn btn-sm btn-light border text-danger" ${sem ? `data-sem-permissao="${escapar(sem)}"` : `data-sld-excluir="${p.codigo}"`} title="Excluir o saldo informado à mão"><i class="fas fa-trash-alt"></i></button>` : '<span class="grid-subtitulo" title="Saldo informado pelo banco: fica como registro">do banco</span>'}</td></tr>`).join("")}</tbody></table></div>`
            : '<p class="text-muted small mb-0">Nenhum saldo informado no período.</p>');
    }

    function desenharCards(lista) {
        $("#cards_saldos").html(lista.length ? lista.map((d) => `
            <div class="conc-card sld-card" data-dia="${d.data}" role="button" tabindex="0">
                <div class="cc-topo"><span class="grid-titulo">${dataBr(d.data)}</span>${selo(d)}</div>
                <div class="pd-linha mt-1"><span>Banco</span><span class="grid-numero">${d.banco_saldo === null ? "—" : moeda(d.banco_saldo)}</span></div>
                <div class="pd-linha"><span>${ultima && ultima.comparar === "lancado" ? "Lançado" : "Conciliado"}</span><span class="grid-numero">${moeda(ultima && ultima.comparar === "lancado" ? d.lanc_saldo : d.conc_saldo)}</span></div>
                <div class="pd-linha"><span><b>Diferença</b></span><span>${valorDif(d.diferenca)}</span></div>
                <div class="mt-1">${Object.keys(d.pendencias || {}).length ? pendencias(d.pendencias) : ""}</div>
            </div>`).join("") : '<p class="text-muted text-center my-4">Nenhum dia com esses filtros.</p>');
    }

    function montar(cols) {
        colunas = cols;
        if (tabela) { tabela.destroy(); tabela = null; }
        $("#grade_saldos").html(`<table id="tabela_saldos" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
        tabela = $("#tabela_saldos").DataTable({
            responsive: true, autoWidth: false, ordering: false, searching: false, pageLength: 31, lengthMenu: [[31, 62, 100, -1], [31, 62, 100, "Todos"]], language: IDIOMA_DATATABLE,
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 5 },
                ...colunas.map((c, i) => ({ targets: i + 1, responsivePriority: c.coluna === "data" ? 1 : prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "pendencias" ? "grid-quebra" : "" })),
                { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
            ],
            select: { style: "multi", selector: "td:first-child" },
            data: [],
        });
        tabela.on("select deselect", contarSelecao);
        ligar();
        if (ultima) preencher(ultima);
    }

    let ligado = false;
    function ligar() {
        if (ligado) return;
        ligado = true;
        ligarPreviaGrid({ painel, container: "#grade_saldos", grid: "#tabela_saldos", tabela: () => tabela, abrir: (dia) => { painel.fechar(); ctx.irPara("extrato", { data: dia, situacao: "pendentes" }); } });
    }

    function contarSelecao() {
        const n = tabela ? tabela.column(0).checkboxes.selected().count() : 0;
        $("#qtd_selecionados_saldos").text(n ? `Selecionados: ${n} (a exportação sai com o período inteiro)` : "Clique no dia para ver as causas da diferença");
    }

    function preencher(r) {
        ultima = r;
        dias.clear();
        (r.data || []).forEach((d) => dias.set(d.data, d));
        if (!tabela) return;
        tabela.clear();
        tabela.rows.add((r.data || []).map((d) => [d.data, ...colunas.map((c) => celula(c, d)), `<button type="button" class="btn btn-sm btn-light border sld-ver" data-dia="${d.data}">Ver</button>`]));
        tabela.draw();
        // A área pode ter acabado de aparecer (troca de aba): o responsivo recalcula as colunas visíveis
        setTimeout(() => { if (tabela) { tabela.columns.adjust(); tabela.responsive.recalc(); } }, 50);
        contarSelecao();
        desenharCards(r.data || []);
        const f = ctx.filtros();
        const c = ctx.contaAtual();
        const n = (r.data || []).length;
        $("#resumo_filtros").text(`${n} ${n === 1 ? "dia" : "dias"} · ${c ? c.nome : ""} · ${dataBr(r.periodo.data_inicial)} a ${dataBr(r.periodo.data_final)}${f.so_diferenca === "1" ? " · só com diferença" : ""} · comparando com o ${r.comparar === "lancado" ? "lançado" : "conciliado"}`);
    }

    async function recarregar() {
        const f = ctx.filtros();
        if (!f.conta) return;
        $("#area_saldos").attr("aria-busy", "true");
        const p = { conta: f.conta, data_inicial: f.data_inicial, data_final: f.data_final, comparar: f.comparar };
        if (f.so_diferenca === "1") p.so_diferenca = 1;
        const r = await api_get("/conciliacao_bancaria/saldos", p).catch((e) => ({ erro: e }));
        $("#area_saldos").attr("aria-busy", "false");
        if (!r || r.erro || !r.data) {
            const msg = r && r.message ? r.message : "Não foi possível calcular os saldos. Confira o período (até 1 ano) e tente de novo.";
            toastr.error(msg);
            preencher({ data: [], periodo: { data_inicial: f.data_inicial, data_final: f.data_final }, resumo: {}, pontos: [] });
            return;
        }
        preencher(r);
        desenharResumo(r);
        if (ctx.aoCarregar) ctx.aoCarregar(r);
        if (painel.aberto() && dias.has(painel.atual())) painel.abrir(painel.atual());
    }

    async function informar() {
        const c = ctx.contaAtual();
        if (!c) return;
        const hoje = new Date().toLocaleDateString("en-CA");
        const r = await Swal.fire({
            title: "Informar saldo do banco",
            html: `<p class="small text-left text-muted">Conta ${escapar(c.nome)}. Use o saldo do fim do dia, como aparece no extrato ou no internet banking. Ele vira ponto de partida do saldo do banco dos dias vizinhos.</p>
                <div class="text-left">
                <div class="form-group"><label for="sld_data" class="obrigatorio">Data</label><input type="date" id="sld_data" class="form-control" max="${hoje}" value="${hoje}"></div>
                <div class="form-group"><label for="sld_valor" class="obrigatorio">Saldo no fim do dia</label><input type="text" inputmode="decimal" id="sld_valor" class="form-control" placeholder="Ex.: 12.345,67 (negativo com -)"></div>
                <div class="form-group"><label for="sld_tipo">Tipo do saldo</label><select id="sld_tipo" class="form-control"><option value="C">Contábil (saldo do extrato)</option><option value="D">Disponível (já descontados bloqueios)</option></select></div>
                <div class="form-group mb-0"><label for="sld_obs">De onde veio</label><input type="text" id="sld_obs" class="form-control" maxlength="200" placeholder="Ex.: extrato do internet banking"></div></div>`,
            showCancelButton: true, confirmButtonText: "Guardar", cancelButtonText: "Cancelar", focusConfirm: false,
            didOpen: () => $("#sld_valor").trigger("focus"),
            preConfirm: () => {
                const data = $("#sld_data").val();
                const texto = String($("#sld_valor").val() || "").trim();
                const valor = Number(texto.includes(",") ? texto.replace(/\./g, "").replace(",", ".") : texto);
                const faltam = [];
                if (!data) faltam.push("Data");
                else if (data > hoje) faltam.push("Data (não pode ser depois de hoje)");
                if (!texto || !Number.isFinite(valor)) faltam.push("Saldo no fim do dia");
                if (faltam.length) { Swal.showValidationMessage(`Preencha: ${faltam.join(", ")}`); return false; }
                return { conta: c.codigo, data, saldo: valor, tipo: $("#sld_tipo").val(), observacao: $("#sld_obs").val() };
            },
        });
        if (!r.isConfirmed) return;
        const g = await api_requisicao("POST", "/conciliacao_bancaria/saldos", r.value);
        if (!g.ok) return avisarErroApi(g, "O saldo não foi guardado");
        toastr.success(g.dados.message, "Saldo do banco");
        recarregar();
    }

    async function buscar() {
        const c = ctx.contaAtual();
        if (!c) return;
        const g = await api_requisicao("POST", "/conciliacao_bancaria/saldos/buscar", { conta: c.codigo });
        if (!g.ok) return avisarErroApi(g, "Não foi possível buscar o saldo");
        Swal.fire({ icon: g.dados.lido ? "success" : "info", title: g.dados.lido ? "Saldo do banco atualizado" : "Saldo da sincronização automática", text: g.dados.mensagem });
        recarregar();
    }

    async function excluir(codigo) {
        const ok = await Swal.fire({ icon: "warning", title: "Excluir o saldo informado?", text: "Os dias vizinhos passam a ser calculados a partir de outro saldo.", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const g = await api_requisicao("DELETE", `/conciliacao_bancaria/saldos/${codigo}`);
        if (!g.ok) return avisarErroApi(g, "O saldo não foi excluído");
        toastr.success("Saldo informado excluído.", "Saldo do banco");
        recarregar();
    }

    async function recalcularConta() {
        const c = ctx.contaAtual();
        const ok = await Swal.fire({
            icon: "question", title: "Recalcular os saldos da conta?",
            html: `O saldo do sistema e o saldo conciliado gravados na conta <b>${escapar(c.nome)}</b> são refeitos pela soma dos lançamentos (como Financeiro &gt; Utilitários &gt; Recalcular saldos do desktop). A alteração fica no log.`,
            showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Cancelar",
        });
        if (!ok.isConfirmed) return;
        const g = await api_requisicao("POST", "/recalculo/contas", { codigos: [c.codigo] });
        if (!g.ok) return avisarErroApi(g, "Os saldos não foram recalculados");
        toastr.success(g.dados.message, "Saldos da conta");
        recarregar();
    }

    $(document).on("click", "#btnInformarSaldo", informar);
    $(document).on("click", "#btnBuscarSaldo", buscar);
    $(document).on("click", "#btnRecalcularSaldoConta", recalcularConta);
    $(document).on("click", "[data-sld-excluir]", function () { excluir($(this).data("sld-excluir")); });
    $(document).on("click", ".sld-historico", function () { historico("cad_extratobanco_saldo", $(this).data("codigo"), "Histórico do saldo informado"); });
    $(document).on("click", ".sld-ver", function () { painel.abrir(String($(this).data("dia"))); });
    $(document).on("click keydown", ".sld-card", function (e) { if (e.type === "keydown" && e.key !== "Enter") return; painel.abrir(String($(this).data("dia"))); });

    return {
        montar, recarregar, fechar: () => painel.aberto() && painel.fechar(),
        tabela: () => tabela, abrirDia: (dia) => painel.abrir(dia),
    };
}
