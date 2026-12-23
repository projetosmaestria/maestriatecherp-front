import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarTabelaPreco } from "../../../helpers/buscas/tabela_preco.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, listaPaginada, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { itensMenu, ligarAcoesTabela } from "../utils/acoes.js";
import { abrirRecalculo } from "../utils/recalculo.js";
import { selos } from "../utils/listagem.js";

/*
 * Cadastro da tabela de preços (criar, editar e visualizar), página única: Identificação, Regras de cálculo (tabela
 * base com reajuste, ajustes e periodicidade da Editora), Níveis (LBV padrão; LBC calculado como no desktop) e, nas
 * telas de um registro já gravado, as seções só de consulta (preços dos produtos, clientes e colaboradores) e o histórico.
 */

let alterado = false;
let modo = "create";
let registro = null;
let niveisAtivos = [];

const urlBase = () => window.base_url || "";
const numeroBr = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
// "12,5" ou "12.5" -> 12.5 (vazio -> 0; inválido -> NaN)
function lerNumero(texto) {
    const t = String(texto ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
}
// LBC a partir do LBV (CadTabPrecos.calcularLBC) e o inverso (calcularLBV)
const lbcDe = (lbv) => (100 - lbv > 0 ? ((1 / (100 - lbv)) * 100 - 1) * 100 : 0);
const lbvDe = (lbc) => { const preco = 1 + lbc / 100; return preco > 0 ? ((preco - 1) / preco) * 100 : 0; };
const arred = (v) => Math.round(v * 1000) / 1000;

// ---------- Níveis ----------

function opcoesNivel(selecionado) {
    const usados = $("#tabela_niveis select.nivel").map((_, s) => String($(s).val())).get();
    return niveisAtivos.map((n) => {
        const ocupado = usados.includes(String(n.codigo)) && String(n.codigo) !== String(selecionado);
        return `<option value="${n.codigo}" ${String(n.codigo) === String(selecionado) ? "selected" : ""} ${ocupado ? "disabled" : ""}>${escapar(n.sigla)}${n.descricao && n.descricao !== n.sigla ? ` - ${escapar(n.descricao)}` : ""}</option>`;
    }).join("");
}

function linhaNivel(n) {
    if (modo === "view") {
        return `<tr><td><strong>${escapar(n.sigla)}</strong>${n.descricao && n.descricao !== n.sigla ? ` <span class="grid-subtitulo">${escapar(n.descricao)}</span>` : ""}</td>
            <td class="text-right grid-numero">${numeroBr(n.lbv)}%</td><td class="text-right grid-numero">${numeroBr(n.lbc)}%</td></tr>`;
    }
    return `<tr>
        <td><select class="form-control form-control-sm nivel" aria-label="Nível">${opcoesNivel(n.nivel)}</select></td>
        <td><input type="text" class="form-control form-control-sm text-right lbv" inputmode="decimal" aria-label="LBV (%)" value="${n.lbv !== undefined ? numeroBr(n.lbv) : ""}"></td>
        <td><input type="text" class="form-control form-control-sm text-right lbc" inputmode="decimal" aria-label="LBC (%)" value="${n.lbv !== undefined ? numeroBr(lbcDe(n.lbv)) : ""}"></td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-link text-danger btn-remover-nivel" title="Remover o nível"><i class="fas fa-trash-alt"></i></button></td>
    </tr>`;
}

function desenharNiveis(lista) {
    $("#tabela_niveis tbody").html(lista.map(linhaNivel).join(""));
    $("#niveis_vazio").toggleClass("d-none", lista.length > 0);
    atualizarOpcoesNivel();
}

function atualizarOpcoesNivel() {
    $("#tabela_niveis select.nivel").each(function () {
        const atual = $(this).val();
        $(this).html(opcoesNivel(atual)).val(atual);
    });
    const livres = niveisAtivos.length - $("#tabela_niveis select.nivel").length;
    $("#btn_incluir_nivel").prop("disabled", livres <= 0).attr("title", livres <= 0 ? "Todos os níveis ativos já estão na tabela" : "");
}

function lerNiveis() {
    return $("#tabela_niveis tbody tr").map((_, tr) => ({ nivel: Number($(tr).find("select.nivel").val()) || 0, lbv: lerNumero($(tr).find(".lbv").val()), $tr: $(tr) })).get();
}

// ---------- Preencher / coletar ----------

function definirBase(codigo, texto) {
    $("#tabela_base_id").val(codigo || "");
    $("#tabela_base_id_texto").val(codigo ? texto : "").removeClass("is-invalid");
    const comBase = !!codigo;
    $("#ajuste_custo, #ajuste_desc").prop("disabled", modo === "view" || comBase);
    $("#alerta_base").toggleClass("d-none", !comBase || modo === "view");
    $("#tipo_reajuste, #reajuste").prop("disabled", modo === "view" || !comBase);
    $("#grupo_reajuste").toggleClass("text-muted", !comBase);
}

function preencher(t) {
    registro = t;
    $("#descricao").val(t.descricao);
    $("#codigo_externo").val(t.codigo_externo || "");
    $("#ativo").prop("checked", t.ativo !== "N");
    $("#site").prop("checked", t.site === "S");
    $("#ajuste_custo").val(t.ajuste_custo);
    $("#ajuste_desc").val(t.ajuste_desc);
    $("#tipo_reajuste").val(t.tipo_reajuste || "PERCENTUAL");
    $("#reajuste").val(Number(t.tabela_base_id) && t.reajuste ? numeroBr(t.reajuste) : "");
    definirBase(Number(t.tabela_base_id) ? t.tabela_base_id : "", `${t.tabela_base_id} - ${t.tabela_base || ""}`);
    $("#selos_tabela").html(selos(t));
    if (t.padrao === "S" || t.consulta1 === "S") {
        $("#alerta_padrao").removeClass("d-none").text(`Esta é ${t.padrao === "S" ? "a tabela padrão" : "a tabela de consulta 1"}: não pode ser inativada nem excluída. Para isso, marque outra tabela no lugar (Mais ações).`);
    }
    if (t.dependentes_lista && t.dependentes_lista.length) {
        $("#alerta_dependentes").removeClass("d-none").text(`Base de: ${t.dependentes_lista.map((d) => d.descricao).join(", ")}. Os ajustes desta tabela valem também para elas e ela não pode ter tabela base.`);
    }
    if (t.editora) $("#grupo_periodicidade").removeClass("d-none");
    $("#periodicidade_id").val(String(t.periodicidade_id || 0));
    desenharNiveis(t.niveis || []);
    $("#resumo_precos").text(`(${numeroBr(t.produtos, 0)} com preço, ${numeroBr(t.sem_preco, 0)} sem preço)`);
    $("#resumo_clientes").text(`(${numeroBr(t.clientes, 0)})`);
    $("#resumo_vendedores").text(`(${numeroBr(t.vendedores, 0)})`);
    $("#menu_mais_acoes").html(itensMenu(t));
}

function coletar() {
    const comBase = !!$("#tabela_base_id").val();
    const dados = {
        descricao: $("#descricao").val().trim(),
        codigo_externo: $("#codigo_externo").val().trim(),
        ativo: $("#ativo").is(":checked") ? "S" : "N",
        site: $("#site").is(":checked") ? "S" : "N",
        tabela_base_id: $("#tabela_base_id").val() || 0,
        tipo_reajuste: $("#tipo_reajuste").val(),
        reajuste: comBase ? lerNumero($("#reajuste").val()) : 0,
        niveis: lerNiveis().map(({ nivel, lbv }) => ({ nivel, lbv })),
    };
    if (!comBase) {
        dados.ajuste_custo = $("#ajuste_custo").val();
        dados.ajuste_desc = $("#ajuste_desc").val();
    }
    if (!$("#grupo_periodicidade").hasClass("d-none")) dados.periodicidade_id = Number($("#periodicidade_id").val()) || 0;
    return dados;
}

function validar() {
    const pendentes = [];
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    if (!d.descricao) pendentes.push({ campo: "#descricao", texto: "Descrição" });
    if (Number.isNaN(d.reajuste)) pendentes.push({ campo: "#reajuste", texto: "Reajuste sobre a base (número)" });
    else if (d.tipo_reajuste === "PERCENTUAL" && d.reajuste <= -100) pendentes.push({ campo: "#reajuste", texto: "Reajuste percentual acima de -100%" });
    if (registro && d.ativo === "N" && (registro.padrao === "S" || registro.consulta1 === "S")) {
        pendentes.push({ campo: "#ativo", texto: registro.padrao === "S" ? "A tabela padrão não pode ser inativada" : "A tabela de consulta 1 não pode ser inativada" });
    }
    const vistos = new Set();
    lerNiveis().forEach((n) => {
        const sigla = n.$tr.find("select.nivel option:selected").text().split(" - ")[0] || "?";
        if (!n.nivel) pendentes.push({ campo: n.$tr.find("select.nivel"), texto: "Escolha o nível" });
        else if (vistos.has(n.nivel)) pendentes.push({ campo: n.$tr.find("select.nivel"), texto: `Nível ${sigla} repetido` });
        vistos.add(n.nivel);
        if (Number.isNaN(n.lbv) || n.lbv >= 100 || n.lbv <= -1000) pendentes.push({ campo: n.$tr.find(".lbv"), texto: `LBV do nível ${sigla} (menor que 100%)` });
    });

    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

// A tabela base ou o reajuste mudou: os preços gravados ainda são os antigos até atualizar pela base
function regraDaBaseMudou(salva) {
    if (!Number(salva.tabela_base_id)) return false;
    if (!registro) return true;
    return ["tabela_base_id", "tipo_reajuste", "reajuste"].some((c) => String(salva[c]) !== String(registro[c]));
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    // A API devolve o motivo (403 com o caminho da permissão, 422 com os campos); os dados ficam na tela
    const resultado = modo === "edit"
        ? await api_requisicao("PUT", "/tabela_preco_cadastro/" + $("#id").val(), coletar())
        : await api_requisicao("POST", "/tabela_preco_cadastro/", coletar());
    if (!resultado.ok) {
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        avisarErroApi(resultado, "Não foi possível salvar a tabela de preços");
        return;
    }
    alterado = false;
    toastr["success"](modo === "edit" ? "Tabela de preços atualizada." : "Tabela de preços cadastrada com todos os produtos (preço zerado).", "Sucesso");
    const voltar = () => (location.href = urlBase() + "/purchase/price_tables");
    const salva = resultado.dados || {};
    if (regraDaBaseMudou(salva) && !avisoPermissao("recalculo")) {
        const resposta = await Swal.fire({
            icon: "question", title: "Atualizar os preços agora?", showCancelButton: true, confirmButtonText: "Ver a prévia", cancelButtonText: "Agora não",
            text: `${registro ? "A tabela base ou o reajuste mudou, mas os preços gravados continuam os mesmos." : "Os produtos entraram na tabela com o preço zerado."} Os preços podem ser calculados agora pela tabela ${salva.tabela_base}. Você vê a prévia antes de gravar.`,
        });
        if (resposta.isConfirmed) return abrirRecalculo(salva, "base", { aoFechar: voltar });
        return voltar();
    }
    setTimeout(voltar, 700);
}

// ---------- Busca da tabela base ----------

function buscarBase() {
    buscarTabelaPreco({
        titulo: "Tabela base",
        // Esconde a própria tabela e as que já têm base (só um nível de dependência)
        params: () => ({ sem_base: 1, ...($("#id").val() ? { excluir: $("#id").val() } : {}) }),
        aoSelecionar: (t) => {
            definirBase(t.codigo, `${t.codigo} - ${t.descricao}`);
            $("#ajuste_custo").val(t.ajuste_custo);
            $("#ajuste_desc").val(t.ajuste_desc);
            alterado = true;
            $("#reajuste").trigger("focus");
        },
        aoLimpar: () => { definirBase("", ""); alterado = true; },
        temValor: () => !!$("#tabela_base_id").val(),
    });
}

// ---------- Seções só de consulta ----------

const SITUACOES = [["", "Todos"], ["com_preco", "Com preço"], ["sem_preco", "Sem preço"], ["promocao", "Em promoção"]];

function secaoPrecos(id) {
    const $m = $("#lista_precos");
    const desconto = (p) => (p.desconto_maximo === null ? "—" : p.ajuste_desc === "P" ? `${numeroBr(p.desconto_maximo, 2)}%` : moeda(p.desconto_maximo));
    listaPaginada({
        $m, url: `/tabela_preco_cadastro/${encodeURIComponent(id)}/precos`, vazio: "Nenhum produto encontrado.",
        filtros: `<div class="d-flex flex-wrap mb-2" style="gap:.5rem">
            <input type="search" class="form-control ac-filtro-texto" style="max-width:320px" placeholder="Produto, referência ou código" autocomplete="off" aria-label="Buscar produto">
            <select class="form-control ac-filtro" style="max-width:180px" aria-label="Situação do preço">${SITUACOES.map(([v, x]) => `<option value="${v}">${x}</option>`).join("")}</select>
        </div>`,
        params: () => ({ texto: $m.find(".ac-filtro-texto").val() || "", situacao: $m.find(".ac-filtro").val() || "" }),
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} produto${d.total === 1 ? "" : "s"}`,
        cabecalho: [["Produto"], ["Nível"], ["Preço", true], ["Promoção", true], ["LBV", true], ["Desc. máx.", true]],
        desenhar: (p) => `<tr>
            <td><div class="grid-titulo">${escapar(p.produto)}${p.ativo === "N" ? ' <span class="badge badge-secondary">Inativo</span>' : ""}</div><div class="grid-subtitulo">Cód. ${escapar(p.produto_id)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}</div></td>
            <td>${escapar(p.nivel) || "—"}</td>
            <td class="text-right grid-numero">${p.preco ? moeda(p.preco) : '<span class="text-muted">sem preço</span>'}</td>
            <td class="text-right grid-numero">${p.promocao ? `${moeda(p.promocao)}${p.validade_promocao ? `<div class="grid-subtitulo">até ${dataBr(p.validade_promocao)}</div>` : ""}` : "—"}</td>
            <td class="text-right grid-numero">${p.lbv ? `${numeroBr(p.lbv, 2)}%` : "—"}</td>
            <td class="text-right grid-numero">${desconto(p)}</td>
        </tr>`,
    });
}

function secaoPessoas(id, tipo) {
    const $m = $(`#lista_${tipo}`);
    listaPaginada({
        $m, url: `/tabela_preco_cadastro/${encodeURIComponent(id)}/${tipo}`,
        vazio: tipo === "clientes" ? "Nenhum cliente vinculado." : "Nenhum colaborador liberado: só supervisores veem esta tabela.",
        filtros: `<input type="search" class="form-control ac-filtro-texto mb-2" style="max-width:320px" placeholder="Nome ou código" autocomplete="off" aria-label="Buscar">`,
        params: () => ({ texto: $m.find(".ac-filtro-texto").val() || "" }),
        cabecalho: tipo === "clientes" ? [["Cliente"], ["Cidade"]] : [["Colaborador"], ["Situação"]],
        desenhar: (p) => {
            const nome = (p.apelido || "").trim() || p.nome;
            const link = tipo === "clientes" ? `${urlBase()}/general/clients/view/${p.codigo}` : `${urlBase()}/general/collaborators/view/${p.codigo}`;
            const segunda = tipo === "clientes"
                ? `${escapar([p.cidade, p.estado].filter(Boolean).join(" - ")) || "—"}${p.padrao === "S" ? ' <span class="badge badge-light border">tabela padrão do cliente</span>' : ""}`
                : (p.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : "Ativo");
            return `<tr><td><a href="${link}" class="grid-titulo">${escapar(nome)}</a><div class="grid-subtitulo">Cód. ${escapar(p.codigo)}${nome !== p.nome ? ` · ${escapar(p.nome)}` : ""}</div></td><td>${segunda}</td></tr>`;
        },
    });
}

function iniciarSecoes(id) {
    const uma = (secao, iniciar) => {
        let carregado = false;
        $(secao).on("show.bs.collapse", () => { if (!carregado) { carregado = true; iniciar(); } });
    };
    uma("#secao_precos", () => secaoPrecos(id));
    uma("#secao_clientes", () => secaoPessoas(id, "clientes"));
    uma("#secao_vendedores", () => secaoPessoas(id, "vendedores"));
    $("#atalho_clientes").on("click", (e) => { e.preventDefault(); abrirTelaFiltrada({ chave: "clientes", rota: "general/clients", condicao: condicaoEm("tabelas_preco", id, registro ? registro.descricao : id) }); });
    $("#atalho_vendedores").on("click", (e) => { e.preventDefault(); abrirTelaFiltrada({ chave: "colaboradores", rota: "general/collaborators", condicao: condicaoEm("tabelas_preco", id, registro ? registro.descricao : id) }); });
}

// ---------- Carga ----------

async function carregar() {
    const r = await api_requisicao("GET", "/tabela_preco_cadastro/" + encodeURIComponent($("#id").val()));
    if (!r.ok) {
        Swal.fire({ icon: "error", title: "Tabela de preços não encontrada", text: r.status === 404 ? "A tabela não existe ou não está liberada para você." : r.mensagem })
            .then(() => (location.href = urlBase() + "/purchase/price_tables"));
        return;
    }
    if (r.dados.editora) await carregarPeriodicidades();
    preencher(r.dados);
}

async function carregarPeriodicidades() {
    const r = await api_get("/tabela_preco_cadastro/periodicidades", {}).catch(() => null);
    (r && r.data ? r.data : []).forEach((p) => $("#periodicidade_id").append(new Option(p.descricao, p.codigo)));
}

export function iniciarFormulario(modoTela) {
    modo = modoTela;
    $(async function () {
        const niveis = await api_get("/tabela_preco_cadastro/niveis", {}).catch(() => null);
        niveisAtivos = niveis && niveis.data ? niveis.data : [];

        if (modo !== "create") {
            ligarAcoesTabela();
            document.addEventListener("tabela-preco-alterada", () => carregar());
            await carregar();
            iniciarHistorico({ tabela: "tab_precos", registroId: $("#id").val() });
            iniciarSecoes($("#id").val());
        } else {
            definirBase("", "");
            desenharNiveis([]);
            const p = await api_get("/tabela_preco_cadastro/periodicidades", {}).catch(() => null);
            if (p && p.data && p.data.length) {
                p.data.forEach((x) => $("#periodicidade_id").append(new Option(x.descricao, x.codigo)));
                $("#grupo_periodicidade").removeClass("d-none");
            }
        }
        if (modo === "view") return;

        $("#btn_buscar_base, #tabela_base_id_texto").on("click", buscarBase);
        $("#btn_limpar_base").on("click", () => { definirBase("", ""); alterado = true; });

        $("#btn_incluir_nivel").on("click", () => {
            const livre = niveisAtivos.find((n) => !lerNiveis().some((x) => x.nivel === Number(n.codigo)));
            if (!livre) return;
            $("#tabela_niveis tbody").append(linhaNivel({ nivel: livre.codigo }));
            $("#niveis_vazio").addClass("d-none");
            atualizarOpcoesNivel();
            $("#tabela_niveis tbody tr:last .lbv").trigger("focus");
            alterado = true;
        });
        $("#tabela_niveis").on("click", ".btn-remover-nivel", function () {
            $(this).closest("tr").remove();
            $("#niveis_vazio").toggleClass("d-none", $("#tabela_niveis tbody tr").length > 0);
            atualizarOpcoesNivel();
            alterado = true;
        });
        $("#tabela_niveis").on("change", "select.nivel", atualizarOpcoesNivel);
        // LBV <-> LBC, como no desktop
        $("#tabela_niveis").on("input", ".lbv", function () {
            const v = lerNumero($(this).val());
            $(this).closest("tr").find(".lbc").val(Number.isFinite(v) && v < 100 ? numeroBr(arred(lbcDe(v))) : "");
        });
        $("#tabela_niveis").on("input", ".lbc", function () {
            const v = lerNumero($(this).val());
            $(this).closest("tr").find(".lbv").val(Number.isFinite(v) && v > -100 ? numeroBr(arred(lbvDe(v))) : "");
        });

        // As buscas das seções só de consulta não contam como alteração
        $("#form-tabela-preco").on("input change", (e) => { if (!$(e.target).closest(".secoes-recolhiveis").length) alterado = true; });
        $("#btn_salvar").on("click", salvar);
        $("#form-tabela-preco").on("keydown", "input:not(.ac-filtro-texto)", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                salvar();
            }
        });
        $(window).on("beforeunload", (e) => {
            if (!alterado) return undefined;
            e.preventDefault();
            return "";
        });
        alterado = false;
        if (modo === "create") $("#descricao").trigger("focus");
    });
}

