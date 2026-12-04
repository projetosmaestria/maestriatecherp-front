import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { moeda } from "../utils/listagem.js";

/*
 * Meta de vendas (Nova, Alterar e Ver), como o TFRM_CadastroMetasVendas do desktop: descrição, período, empresa (ou
 * todas), o que o valor vendido considera e as listas de vendedores e departamentos (com o valor de cada um) e de
 * transações. Nova com ?copiar= parte de outra meta (o "Duplicar" do desktop). A API recusa (409) o período que se
 * sobrepõe a outra meta da mesma empresa ou de todas.
 */

const LISTAS = {
    vendedores: { titulo: "Adicionar vendedor", rotulo: "vendedor", comValor: true },
    departamentos: { titulo: "Adicionar departamento", rotulo: "departamento", comValor: true },
    transacoes: { titulo: "Adicionar transação", rotulo: "transação", comValor: false },
};
const estado = { vendedores: [], departamentos: [], transacoes: [] };
let alterado = false;
let registro = null;
const tela = () => $(".tela").first();
const leitura = () => tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; };
const chave = (x) => `${x.codigo}/${x.filial || 0}`;
const numeroBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};

/* ---------- listas ---------- */

function resumo(lista) {
    const itens = estado[lista];
    if (lista === "transacoes") return itens.length ? `${itens.length} transação(ões)` : "todas contam";
    if (!itens.length) return "";
    const total = itens.reduce((s, x) => s + (Number.isFinite(x.valor) ? x.valor : 0), 0);
    return `${itens.length} · total ${moeda(total)}`;
}

function desenharLista(lista) {
    const cfg = LISTAS[lista];
    const itens = estado[lista];
    const colunas = cfg.comValor ? 4 : 3;
    const html = itens.length ? itens.map((x) => `
        <tr data-item="${escapar(chave(x))}">
            <td class="grid-numero">${escapar(x.codigo)}</td>
            <td><div class="grid-titulo">${escapar(x.nome || "")}</div>${x.detalhe ? `<div class="grid-subtitulo">${escapar(x.detalhe)}</div>` : ""}</td>
            ${cfg.comValor ? `<td class="text-right">${leitura() ? escapar(moeda(x.valor))
                : `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right valor-meta" data-lista="${lista}" data-item="${escapar(chave(x))}" value="${x.valor ? numeroBr(x.valor) : ""}" placeholder="0,00" aria-label="Meta de ${escapar(x.nome || x.codigo)}">`}</td>` : ""}
            <td class="text-right">${leitura() ? "" : `<button type="button" class="btn btn-sm btn-link text-danger item-remover" data-lista="${lista}" data-item="${escapar(chave(x))}" aria-label="Remover ${escapar(x.nome || x.codigo)}"><i class="fas fa-times"></i></button>`}</td>
        </tr>`).join("")
        : `<tr><td colspan="${colunas}" class="text-muted small">${lista === "transacoes" ? "Nenhuma transação: todas as vendas contam." : `Nenhum ${cfg.rotulo} na meta.`}${leitura() ? "" : ` Use "${cfg.titulo}".`}</td></tr>`;
    $(`#lista_${lista}`).html(html);
    $(`#resumo_${lista}`).text(resumo(lista));
}

const desenharListas = () => Object.keys(LISTAS).forEach(desenharLista);

function adicionar(lista) {
    const cfg = LISTAS[lista];
    const filial = Number($("#filial").val()) || 0;
    abrirBusca({
        titulo: cfg.titulo, endpoint: `/meta_venda/busca/${lista}`, placeholder: "Nome ou código",
        params: () => (lista === "transacoes" && filial ? { filial } : {}),
        item: (r) => ({
            codigo: r.codigo, titulo: r.nome, subtitulo: r.detalhe,
            selo: estado[lista].some((x) => chave(x) === chave({ codigo: r.codigo, filial: r.aux })) ? { texto: "Já na meta", cor: "secondary" } : null,
        }),
        aoSelecionar: (r) => {
            const novo = { codigo: r.codigo, filial: lista === "transacoes" ? r.aux : 0, nome: r.nome, detalhe: r.detalhe, valor: 0 };
            if (estado[lista].some((x) => chave(x) === chave(novo))) { toastr["info"](`${r.nome} já está na meta.`); return; }
            estado[lista].push(novo);
            desenharLista(lista);
            marcarAlterado();
            if (cfg.comValor) $(`#lista_${lista} .valor-meta`).last().trigger("focus");
        },
    });
}

/** Ao trocar a empresa: as transações de outra empresa deixam de valer (o desktop limpava a lista). */
async function trocarEmpresa() {
    const filial = Number($("#filial").val()) || 0;
    const fora = filial ? estado.transacoes.filter((x) => Number(x.filial) !== filial) : [];
    if (!fora.length) return;
    const ok = await Swal.fire({
        icon: "question", title: "Trocar a empresa",
        text: `${fora.length} transação(ões) da lista são de outra empresa e saem da meta. Continuar?`,
        showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!ok.isConfirmed) { $("#filial").val($("#filial").data("anterior")); return; }
    estado.transacoes = estado.transacoes.filter((x) => Number(x.filial) === filial);
    desenharLista("transacoes");
}

/* ---------- meta ---------- */

function preencherEmpresas(empresas) {
    $("#filial").html(`<option value="0">Todas as empresas</option>${(empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
}

function garantirEmpresa(filial, texto) {
    if (filial && !$(`#filial option[value="${filial}"]`).length) $("#filial").append(`<option value="${filial}">${escapar(texto || `${filial} - (inativa)`)}</option>`);
    $("#filial").val(String(filial || 0)).data("anterior", String(filial || 0));
}

const copiarItens = (lista) => (lista || []).map((x) => ({ codigo: x.codigo, filial: x.filial || 0, nome: x.nome, detalhe: x.detalhe, valor: Number(x.valor) || 0 }));

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#ativo").val(d.ativo === "N" ? "N" : "S");
    $("#data_inicial").val(d.data_inicial || "");
    $("#data_final").val(d.data_final || "");
    garantirEmpresa(Number(d.filial) || 0, d.texto_empresa);
    $("#considerar_impostos").prop("checked", d.considerar_impostos === "S");
    $("#considerar_devolucoes").prop("checked", d.considerar_devolucoes === "S");
    $("#considerar_fretes").prop("checked", d.considerar_fretes === "S");
    estado.vendedores = copiarItens(d.vendedores);
    estado.departamentos = copiarItens(d.departamentos);
    estado.transacoes = copiarItens(d.transacoes);
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    const ROTULO = { A: "Vigente hoje", F: "Futura", E: "Encerrada" };
    $("#selos_meta").html(`<span class="badge ${d.ativo === "N" ? "badge-warning" : "badge-light border"}">${d.ativo === "N" ? "Inativa" : "Ativa"}</span>
        <span class="badge badge-light border periodo-${escapar(d.periodo.situacao)}">${escapar(ROTULO[d.periodo.situacao] || "")}</span>`);
}

/** Nova sem cópia: o mês corrente, com impostos e devoluções (o padrão do desktop) e sem fretes. */
function preencherNova() {
    const hoje = new Date();
    const iso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    $("#data_inicial").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#data_final").val(iso(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0)));
    garantirEmpresa(0);
    $("#considerar_impostos, #considerar_devolucoes").prop("checked", true);
    $("#considerar_fretes").prop("checked", false);
}

function coletar() {
    const sn = (id) => ($(id).is(":checked") ? "S" : "N");
    const comValor = (lista) => estado[lista].map((x) => ({ codigo: x.codigo, valor: x.valor }));
    return {
        descricao: $("#descricao").val().trim(), ativo: $("#ativo").val(), data_inicial: $("#data_inicial").val(), data_final: $("#data_final").val(),
        filial: Number($("#filial").val()) || 0,
        considerar_impostos: sn("#considerar_impostos"), considerar_devolucoes: sn("#considerar_devolucoes"), considerar_fretes: sn("#considerar_fretes"),
        vendedores: comValor("vendedores"), departamentos: comValor("departamentos"),
        transacoes: estado.transacoes.map((x) => ({ codigo: x.codigo, filial: x.filial })),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (!d.data_inicial) p.push(["#data_inicial", "Informe a data inicial."]);
    if (!d.data_final) p.push(["#data_final", "Informe a data final."]);
    else if (d.data_inicial && d.data_final < d.data_inicial) p.push(["#data_final", "A data final deve ser igual ou posterior à inicial."]);
    if (!d.vendedores.length && !d.departamentos.length) p.push([".btn-adicionar[data-lista=vendedores]", "Inclua ao menos um vendedor ou departamento com o valor da meta."]);
    ["vendedores", "departamentos"].forEach((lista) => estado[lista].forEach((x) => {
        if (!(Number.isFinite(x.valor) && x.valor > 0)) p.push([`.valor-meta[data-lista=${lista}][data-item="${chave(x)}"]`, `${x.codigo} - ${x.nome}: informe o valor da meta, maior que zero.`]);
    }));
    if (d.filial) {
        const fora = estado.transacoes.filter((x) => Number(x.filial) !== d.filial);
        if (fora.length) p.push(["#filial", `As transações ${fora.map((x) => x.codigo).join(", ")} são de outra empresa.`]);
    }
    if (!p.length) return true;
    p.forEach(([alvo]) => $(alvo).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a meta", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/meta_venda/${tela().data("id")}`, d) : await api_requisicao("POST", "/meta_venda/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Período sobreposto a outra meta: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Período já tem meta", text: r.mensagem || r.dados.message,
                showCancelButton: true, confirmButtonText: "Ver a outra meta", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/sales_goals/view/${r.dados.conflito}`, "_blank");
            $("#data_inicial, #data_final").addClass("is-invalid");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a meta");
    }
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/sales_goals/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra meta" (o "Duplicar" do desktop): escolhe a meta e reabre a nova a partir dela. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra meta", endpoint: "/meta_venda/", params: () => ({ situacao: "" }), placeholder: "Descrição ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.periodo.texto} · ${r.texto_empresa}${r.ativo === "N" ? " · inativa" : ""}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra meta", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/sales_goals/create?copiar=${r.codigo}`;
        },
    });
}

function ligarEdicao(modo) {
    $(document).on("click", ".btn-adicionar", function () { adicionar($(this).data("lista")); });
    $(document).on("click", ".item-remover", function () {
        const lista = $(this).data("lista");
        estado[lista] = estado[lista].filter((x) => chave(x) !== String($(this).data("item")));
        desenharLista(lista);
        marcarAlterado();
    });
    $(document).on("input", ".valor-meta", function () {
        const x = estado[$(this).data("lista")].find((i) => chave(i) === String($(this).data("item")));
        if (x) x.valor = lerNumero($(this).val());
        $(this).removeClass("is-invalid");
        $(`#resumo_${$(this).data("lista")}`).text(resumo($(this).data("lista")));
    });
    $(document).on("blur", ".valor-meta", function () {
        const v = lerNumero($(this).val());
        if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(numeroBr(v));
    });
    $("#filial").on("focus", function () { $(this).data("anterior", $(this).val()); }).on("change", trocarEmpresa);
    $("#btn_copiar").on("click", copiarDeOutra);
    $("#btn_salvar").on("click", () => salvar(modo));
    $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
    window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const filtros = await api_get("/meta_venda/filtros").catch(() => null);
        if (!filtros || !filtros.empresas) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a meta", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/sales_goals`;
            return;
        }
        preencherEmpresas(filtros.empresas);
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/meta_venda/${tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Meta de vendas não encontrada." }, "Meta não disponível");
                location.href = `${base()}/general/sales_goals`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "metas", registroId: registro.codigo });
        } else {
            const copiar = Number(tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/meta_venda/${copiar}`) : null;
            if (origem && origem.ok) {
                preencher(origem.dados, { copia: true });
                toastr["info"](`Copiado da meta ${origem.dados.codigo}. Ajuste o período: duas metas da mesma empresa não podem se sobrepor.`);
            } else {
                preencherNova();
            }
        }
        desenharListas();
        if (window.iniciarSegmentos) window.iniciarSegmentos(document.querySelector("#form-cadastro"));

        if (modo === "view") {
            $("#menu_meta").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: (e) => { location.href = e && e.excluido ? `${base()}/general/sales_goals` : location.href; } });
            return;
        }
        ligarEdicao(modo);
        alterado = modo === "create" && Number(tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
