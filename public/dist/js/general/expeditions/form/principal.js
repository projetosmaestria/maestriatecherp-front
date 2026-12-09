import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { moeda, num, dataBr } from "../utils/detalhe.js";

/*
 * Expedição (Nova e Alterar), como o TCad_Expedicao do desktop: responsável, transportadora e veículo, vendedor,
 * características de peso e volume (quando os parâmetros do Maestria ERP as usam) e as notas, escolhidas numa busca com os filtros
 * do desktop (período de emissão, empresa, tipo, transação, série, região, sub-região, marca, transportadora da nota,
 * código interno e texto; o vendedor e as características da expedição também filtram). As marcadas entram na ordem
 * de entrega, que pode ser mudada.
 */

let alterado = false;
let registro = null;
let tela = null;
const escolhas = { responsavel: { codigo: 0, texto: "" }, vendedor: { codigo: 0, texto: "" }, transportadora: { codigo: 0, texto: "" }, transportadora_filtro: { codigo: 0, texto: "" } };
const selecionadas = new Map(); // codigo → nota
let ordem = []; // códigos na ordem de entrega
let exibidas = [];
const $tela = () => $(".tela").first();
const SEPARACAO = { N: "Não separada", P: "Separada parcialmente", I: "Separada" };

/* ---------- campos de busca ---------- */

function definir(id, codigo, texto) {
    escolhas[id] = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" };
    $(`#${id}_texto`).val(escolhas[id].texto);
    alterado = true;
    if (id === "transportadora") carregarVeiculos();
}

const buscaColaborador = (id, titulo) => () => buscarColaborador({ titulo, aoSelecionar: (r) => definir(id, r.codigo, textoColaborador(r)), aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo });
// Transportadora: fornecedor de atividade "Prestadora de serviços", como a consulta do desktop (ConsultaFornecedor('P'))
const buscaTransportadora = (id, titulo) => () => buscarFornecedor({
    titulo, params: { ativo: "S", ativ_empr: "P" }, aoSelecionar: (r) => definir(id, r.codigo, textoFornecedor(r)), aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo,
});

const BUSCAS = {
    responsavel: buscaColaborador("responsavel", "Responsável"),
    vendedor: buscaColaborador("vendedor", "Vendedor"),
    transportadora: buscaTransportadora("transportadora", "Transportadora"),
    transportadora_filtro: buscaTransportadora("transportadora_filtro", "Transportadora da nota"),
};

/** Veículos da transportadora (o desktop abria a consulta de veículos filtrada pela transportadora). */
async function carregarVeiculos(manter = 0) {
    const $v = $("#veiculo");
    const transportadora = escolhas.transportadora.codigo;
    if (!transportadora) { $v.html('<option value="">Escolha a transportadora</option>').prop("disabled", true); return; }
    $v.html('<option value="">Carregando...</option>').prop("disabled", true);
    const r = await api_requisicao("GET", `/expedicoes/veiculos?transportadora=${transportadora}`);
    const lista = r.ok ? r.dados.data : [];
    $v.html(`<option value="">${lista.length ? "Nenhum" : "Transportadora sem veículos cadastrados"}</option>${lista.map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("")}`)
        .prop("disabled", !lista.length).val(lista.some((x) => x.codigo === manter) ? String(manter) : "");
}

/* ---------- listas da busca (transação e série da empresa, sub-região da região) ---------- */

const itens = (lista) => lista.map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("");
const opcoes = (lista, vazio) => `<option value="">${vazio}</option>${itens(lista)}`;

function atualizarListas() {
    const filial = Number($("#filial").val()) || 0;
    const tipo = $("#tipo").val();
    const regiao = Number($("#regiao").val()) || 0;
    const manter = (id, html) => { const v = $(id).val(); $(id).html(html); if ($(id).find(`option[value="${v}"]`).length) $(id).val(v); };
    manter("#transacao", opcoes((tela.transacoes || []).filter((x) => (!filial || x.filial === filial) && (!tipo || x.tipo === tipo)), "Todas"));
    manter("#serie", opcoes((tela.series || []).filter((x) => !filial || x.filial === filial), "Todas"));
    manter("#subregiao", opcoes((tela.subregioes || []).filter((x) => !regiao || x.regiao === regiao), "Todas"));
}

/* ---------- notas e ordem de entrega ---------- */

function linhaNota(n) {
    const marcada = selecionadas.has(n.codigo);
    const regiao = [n.regiao, n.subregiao].filter(Boolean).join(" · ");
    const pedido = n.pedido ? `Pedido ${n.pedido}` : "";
    return `<tr class="${registro && n.expedicao === registro.codigo ? "na-expedicao" : ""}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-nota" id="nf_${n.codigo}" data-codigo="${n.codigo}" ${marcada ? "checked" : ""}><label class="custom-control-label" for="nf_${n.codigo}"><span class="sr-only">Nota ${escapar(n.numero)}</span></label></div></td>
        <td class="small text-nowrap">${escapar(n.empresa)}</td><td class="grid-numero text-nowrap">${escapar(n.numero)}${pedido ? `<div class="small text-muted">${escapar(pedido)}</div>` : ""}</td><td class="text-nowrap">${dataBr(n.emissao)}</td>
        <td>${escapar(n.cliente)}${n.cidade ? `<div class="small text-muted">${escapar(n.cidade)}</div>` : ""}${regiao ? `<div class="small text-muted">${escapar(regiao)}</div>` : ""}</td>
        <td class="small">${escapar(SEPARACAO[n.separacao] || "")}</td>
        <td class="text-right grid-numero">${num(n.peso)}</td><td class="text-right grid-numero">${num(n.total)}</td>
    </tr>`;
}

// As selecionadas que não vieram na busca continuam no topo da lista
const listaAtual = () => [...ordem.filter((c) => !exibidas.some((x) => x.codigo === c)).map((c) => selecionadas.get(c)), ...exibidas];

function desenharOrdem() {
    $("#lista_ordem").html(ordem.length ? ordem.map((c, i) => {
        const n = selecionadas.get(c);
        return `<tr data-codigo="${c}">
            <td class="ordem-seq">${i + 1}.</td><td><b class="grid-numero">${escapar(n.numero)}</b><div class="small">${escapar(n.cliente)}</div></td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-light border" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir a nota ${escapar(n.numero)}"><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-light border" data-mover="1" ${i === ordem.length - 1 ? "disabled" : ""} aria-label="Descer a nota ${escapar(n.numero)}"><i class="fas fa-arrow-down"></i></button>
            </td></tr>`;
    }).join("") : '<tr><td class="text-muted small">Marque as notas da expedição.</td></tr>');
}

/** Atualiza os totais ("Total selecionado" e "Peso líquido" do desktop), a caixa "marcar todas" e a ordem. */
function atualizarSelecao() {
    const lista = listaAtual();
    $("#marcar_todas").prop("checked", lista.length > 0 && lista.every((n) => selecionadas.has(n.codigo)));
    const sel = [...selecionadas.values()];
    const soma = (l, k) => l.reduce((s, n) => s + (Number(n[k]) || 0), 0);
    $("#totais_notas").html(`<span>Exibidas: <b>${lista.length}</b></span><span>Selecionadas: <b>${sel.length}</b> · <b>${moeda(soma(sel, "total"))}</b></span>
        <span>Peso líquido: <b>${num(soma(sel, "peso"))} kg</b></span>`);
    desenharOrdem();
}

function desenharNotas() {
    const lista = listaAtual();
    $("#lista_notas").html(lista.length ? lista.map(linhaNota).join("") : '<tr><td colspan="8" class="text-muted small">Nenhuma nota. Use os filtros e "Buscar notas".</td></tr>');
    atualizarSelecao();
}

function marcar(n, sim) {
    if (sim && !selecionadas.has(n.codigo)) { selecionadas.set(n.codigo, n); ordem.push(n.codigo); }
    if (!sim && selecionadas.has(n.codigo)) { selecionadas.delete(n.codigo); ordem = ordem.filter((c) => c !== n.codigo); }
}

function filtrosDaBusca() {
    return {
        emissao_de: $("#emissao_de").val(), emissao_ate: $("#emissao_ate").val(), filial: $("#filial").val(), tipo: $("#tipo").val(), transacao: $("#transacao").val(),
        serie: $("#serie").val(), regiao: $("#regiao").val(), subregiao: $("#subregiao").val(), marca: $("#marca").val(), codigo_interno: $("#codigo_interno").val().trim(),
        texto: $("#texto_notas").val().trim(), transportadora: escolhas.transportadora_filtro.codigo || "", vendedor: escolhas.vendedor.codigo || "",
        caracteristica_peso: $("#caracteristica_peso").val(), caracteristica_volume: $("#caracteristica_volume").val(), expedicao: registro ? registro.codigo : "",
    };
}

async function buscarNotas() {
    const f = filtrosDaBusca();
    if (f.emissao_de && f.emissao_ate && f.emissao_de > f.emissao_ate) { toastr["warning"]("O período de emissão está invertido."); return; }
    const $b = $("#btn_buscar_notas").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Buscando...');
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== undefined && v !== null));
    const r = await api_requisicao("GET", `/expedicoes/notas?${new URLSearchParams(params)}`);
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Buscar notas');
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar as notas");
    exibidas = r.dados.data;
    desenharNotas();
    if (r.dados.total > r.dados.limite) toastr["warning"](`Mostrando ${r.dados.limite.toLocaleString("pt-BR")} de ${r.dados.total.toLocaleString("pt-BR")} notas: use os filtros para achar as outras.`);
}

/* ---------- expedição ---------- */

function prepararTela() {
    const hoje = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    $("#emissao_de").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#emissao_ate").val(iso(hoje));
    $("#filial").html(opcoes(tela.empresas || [], "Todas"));
    $("#tipo").html(`<option value="">Todos</option>${Object.entries(tela.tipos_transacao || {}).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join("")}`);
    $("#regiao").html(opcoes(tela.regioes || [], "Todas"));
    $("#marca").html(opcoes(tela.marcas || [], "Todas"));
    atualizarListas();
    const par = tela.parametros || {};
    if (par.caracteristica_peso) { $("#grupo_carac_peso").removeClass("d-none"); $("#caracteristica_peso").append(itens(tela.caracteristicas_peso || [])); }
    if (par.caracteristica_volume) { $("#grupo_carac_volume").removeClass("d-none"); $("#caracteristica_volume").append(itens(tela.caracteristicas_volume || [])); }
    if (par.caracteristica_peso || par.caracteristica_volume) $("#ajuda_filtros").text("Como no SAX desktop, o vendedor e as características da expedição também filtram a busca de notas.");
}

async function preencher(d) {
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_expedicao").html(`<span class="badge badge-light border">${escapar(d.texto_situacao)}</span>`);
    $("#cadastro").val(dataBr(d.cadastro));
    definir("responsavel", d.responsavel, d.texto_responsavel);
    definir("vendedor", d.vendedor, d.texto_vendedor);
    escolhas.transportadora = { codigo: d.transportadora, texto: d.texto_transportadora };
    $("#transportadora_texto").val(d.texto_transportadora);
    await carregarVeiculos(d.veiculo);
    // Característica que não está mais na lista continua aparecendo
    for (const [campo, texto] of [["caracteristica_peso", d.texto_caracteristica_peso], ["caracteristica_volume", d.texto_caracteristica_volume]]) {
        if (!d[campo]) continue;
        const $s = $(`#${campo}`);
        if (!$s.find(`option[value="${d[campo]}"]`).length) $s.append(`<option value="${d[campo]}">${escapar(texto)}</option>`);
        $s.val(String(d[campo]));
        $(`#grupo_carac_${campo.split("_")[1]}`).removeClass("d-none");
    }
    // Como o desktop: a busca começa na nota mais antiga da expedição
    if (d.emissao_mais_antiga) $("#emissao_de").val(d.emissao_mais_antiga);
    d.notas.forEach((n) => marcar(n, true));
    exibidas = [...d.notas];
}

function coletar() {
    return {
        responsavel: escolhas.responsavel.codigo, vendedor: escolhas.vendedor.codigo, transportadora: escolhas.transportadora.codigo, veiculo: Number($("#veiculo").val()) || 0,
        caracteristica_peso: Number($("#caracteristica_peso").val()) || 0, caracteristica_volume: Number($("#caracteristica_volume").val()) || 0, notas: [...ordem],
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.responsavel) p.push(["#responsavel_texto", "É necessário informar o responsável."]);
    if (!d.notas.length) p.push(["#btn_buscar_notas", "É necessário selecionar ao menos 1 (um) faturamento."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a expedição", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/expedicoes/${$tela().data("id")}`, d) : await api_requisicao("POST", "/expedicoes/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar a expedição");
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/expeditions/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/expedicoes/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a expedição", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/expeditions`;
            return;
        }
        tela = meta.tela;
        prepararTela();
        if (modo === "edit") {
            const r = await api_requisicao("GET", `/expedicoes/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Expedição não encontrada." }, "Expedição não disponível");
                location.href = `${base()}/general/expeditions`;
                return;
            }
            registro = r.dados;
            if (!registro.acoes.includes("alterar")) {
                await Swal.fire({ icon: "info", title: "Expedição não pode ser alterada", text: "Não é possível alterar uma expedição já entregue." });
                location.href = `${base()}/general/expeditions/view/${registro.codigo}`;
                return;
            }
            await preencher(registro);
        } else {
            $("#cadastro").val("ao gravar");
        }
        desenharNotas();
        alterado = false;

        $(document).on("click", "[data-busca]", function () { BUSCAS[$(this).data("busca")](); });
        $(document).on("click", "[data-limpar]", function () { definir($(this).data("limpar"), 0); });
        $("#filial, #tipo, #regiao").on("change", atualizarListas);
        $("#btn_buscar_notas").on("click", buscarNotas);
        $("#texto_notas, #codigo_interno").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); buscarNotas(); } });
        $("#lista_notas").on("change", ".marca-nota", function () {
            const codigo = Number($(this).data("codigo"));
            const n = selecionadas.get(codigo) || exibidas.find((x) => x.codigo === codigo);
            marcar(n, $(this).is(":checked"));
            alterado = true;
            atualizarSelecao();
        });
        $("#marcar_todas").on("change", async function () {
            const sim = $(this).is(":checked");
            const lista = listaAtual();
            if (sim && lista.length > 20) {
                const ok = await Swal.fire({ icon: "question", title: "Selecionar todas", text: `Marcar as ${lista.length} notas exibidas?`, showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) { $(this).prop("checked", false); return; }
            }
            lista.forEach((n) => marcar(n, sim));
            alterado = true;
            desenharNotas();
        });
        $("#lista_ordem").on("click", "[data-mover]", function () {
            const codigo = Number($(this).closest("tr").data("codigo"));
            const i = ordem.indexOf(codigo);
            const j = i + Number($(this).data("mover"));
            if (i < 0 || j < 0 || j >= ordem.length) return;
            [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
            alterado = true;
            desenharOrdem();
            $(`#lista_ordem tr[data-codigo="${codigo}"] [data-mover="${$(this).data("mover")}"]`).trigger("focus");
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input:not(.marca-nota), select", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        if (modo === "edit") buscarNotas();
    });
}
