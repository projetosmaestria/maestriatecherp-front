import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { moeda, num, dataBr } from "../utils/detalhe.js";

/*
 * Mapa de carga (Novo e Alterar), como o TCad_MapaCarga do desktop: responsável, transportadora e veículo, vendedor,
 * características de peso e volume (quando os parâmetros do Maestria ERP as usam), observação e os pedidos, escolhidos numa busca
 * com os filtros do desktop (período de cadastro, empresa, região, sub-região, transportadora do pedido e texto; o
 * vendedor e as características do mapa também filtram). Os marcados entram na ordem de entrega, que pode ser mudada.
 */

let alterado = false;
let registro = null;
let tela = null;
const escolhas = {
    responsavel: { codigo: 0, texto: "" }, vendedor: { codigo: 0, texto: "" }, transportadora: { codigo: 0, texto: "" },
    regiao: { codigo: 0, texto: "" }, subregiao: { codigo: 0, texto: "" }, transportadora_filtro: { codigo: 0, texto: "" },
};
const selecionados = new Map(); // codigo → pedido
let ordem = []; // códigos na ordem de entrega
let exibidos = [];
const $tela = () => $(".tela").first();

/* ---------- campos de busca ---------- */

function definir(id, codigo, texto) {
    escolhas[id] = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" };
    $(`#${id}_texto`).val(escolhas[id].texto);
    alterado = true;
    if (id === "transportadora") carregarVeiculos();
}

const buscaRegiao = (id, titulo, endpoint) => () => abrirBusca({
    titulo, endpoint, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
    item: (r) => ({ codigo: r.codigo, titulo: r.nome }), aoSelecionar: (r) => definir(id, r.codigo, `${r.codigo} - ${r.nome}`),
    aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo,
});
const buscaColaborador = (id, titulo) => () => buscarColaborador({ titulo, aoSelecionar: (r) => definir(id, r.codigo, textoColaborador(r)), aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo });
// Transportadora: fornecedor de atividade "Prestadora de serviços", como a consulta do desktop (ConsultaFornecedor('P'))
const buscaTransportadora = (id, titulo) => () => buscarFornecedor({
    titulo, params: { ativo: "S", ativ_empr: "P" }, aoSelecionar: (r) => definir(id, r.codigo, textoFornecedor(r)), aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo,
});

const BUSCAS = {
    responsavel: buscaColaborador("responsavel", "Responsável"),
    vendedor: buscaColaborador("vendedor", "Vendedor"),
    transportadora: buscaTransportadora("transportadora", "Transportadora"),
    transportadora_filtro: buscaTransportadora("transportadora_filtro", "Transportadora do pedido"),
    regiao: buscaRegiao("regiao", "Região", "/regiao/"),
    subregiao: buscaRegiao("subregiao", "Sub-região", "/subregiao/"),
};

/** Veículos da transportadora (o desktop abria a consulta de veículos filtrada pela transportadora). */
async function carregarVeiculos(manter = 0) {
    const $v = $("#veiculo");
    const transportadora = escolhas.transportadora.codigo;
    if (!transportadora) { $v.html('<option value="">Escolha a transportadora</option>').prop("disabled", true); return; }
    $v.html('<option value="">Carregando...</option>').prop("disabled", true);
    const r = await api_requisicao("GET", `/mapa_carga/veiculos?transportadora=${transportadora}`);
    const lista = r.ok ? r.dados.data : [];
    $v.html(`<option value="">${lista.length ? "Nenhum" : "Transportadora sem veículos cadastrados"}</option>${lista.map((x) => `<option value="${x.codigo}">${escapar(x.texto)}</option>`).join("")}`)
        .prop("disabled", !lista.length).val(lista.some((x) => x.codigo === manter) ? String(manter) : "");
}

/* ---------- pedidos e ordem de entrega ---------- */

function linhaPedido(p) {
    const marcado = selecionados.has(p.codigo);
    const regiao = [p.regiao, p.subregiao].filter(Boolean).join(" · ");
    return `<tr class="${registro && p.mapa === registro.codigo ? "no-mapa" : ""}">
        <td><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input marca-pedido" id="ped_${p.codigo}" data-codigo="${p.codigo}" ${marcado ? "checked" : ""}><label class="custom-control-label" for="ped_${p.codigo}"><span class="sr-only">Pedido ${p.codigo}</span></label></div></td>
        <td class="small text-nowrap">${escapar(p.empresa)}</td><td class="grid-numero">${escapar(p.codigo)}</td><td class="text-nowrap">${dataBr(p.data)}</td>
        <td>${escapar(p.cliente)}${regiao ? `<div class="small text-muted">${escapar(regiao)}</div>` : ""}<div class="small text-muted">${escapar(p.texto_situacao)}</div></td>
        <td class="text-right grid-numero">${num(p.peso)}</td><td class="text-right grid-numero">${num(p.total)}</td>
    </tr>`;
}

// Os selecionados que não vieram na busca continuam no topo da lista
const listaAtual = () => [...ordem.filter((c) => !exibidos.some((x) => x.codigo === c)).map((c) => selecionados.get(c)), ...exibidos];

function desenharOrdem() {
    $("#lista_ordem").html(ordem.length ? ordem.map((c, i) => {
        const p = selecionados.get(c);
        return `<tr data-codigo="${c}">
            <td class="ordem-seq">${i + 1}.</td><td><b class="grid-numero">${escapar(c)}</b><div class="small">${escapar(p.cliente)}</div></td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-light border" data-mover="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir o pedido ${c}"><i class="fas fa-arrow-up"></i></button>
                <button type="button" class="btn btn-sm btn-light border" data-mover="1" ${i === ordem.length - 1 ? "disabled" : ""} aria-label="Descer o pedido ${c}"><i class="fas fa-arrow-down"></i></button>
            </td></tr>`;
    }).join("") : '<tr><td class="text-muted small">Marque os pedidos do mapa.</td></tr>');
}

/** Atualiza os totais, a caixa "marcar todos" e a ordem sem redesenhar a tabela de pedidos (o clique não perde o foco). */
function atualizarSelecao() {
    const lista = listaAtual();
    $("#marcar_todos").prop("checked", lista.length > 0 && lista.every((p) => selecionados.has(p.codigo)));
    const sel = [...selecionados.values()];
    const soma = (l, k) => l.reduce((s, p) => s + (Number(p[k]) || 0), 0);
    $("#totais_pedidos").html(`<span>Exibidos: <b>${lista.length}</b></span><span>Selecionados: <b>${sel.length}</b> · <b>${moeda(soma(sel, "total"))}</b></span>
        <span>Peso líquido: <b>${num(soma(sel, "peso"))} kg</b></span><span>Volume: <b>${num(soma(sel, "volume"))}</b></span>`);
    desenharOrdem();
}

function desenharPedidos() {
    const lista = listaAtual();
    $("#lista_pedidos").html(lista.length ? lista.map(linhaPedido).join("") : '<tr><td colspan="7" class="text-muted small">Nenhum pedido. Use os filtros e "Buscar pedidos".</td></tr>');
    atualizarSelecao();
}

function marcar(p, sim) {
    if (sim && !selecionados.has(p.codigo)) { selecionados.set(p.codigo, p); ordem.push(p.codigo); }
    if (!sim && selecionados.has(p.codigo)) { selecionados.delete(p.codigo); ordem = ordem.filter((c) => c !== p.codigo); }
}

function filtrosDaBusca() {
    return {
        cadastro_de: $("#cadastro_de").val(), cadastro_ate: $("#cadastro_ate").val(), filial: $("#filial").val(), texto: $("#texto_pedidos").val().trim(),
        regiao: escolhas.regiao.codigo || "", subregiao: escolhas.subregiao.codigo || "", transportadora: escolhas.transportadora_filtro.codigo || "",
        vendedor: escolhas.vendedor.codigo || "", caracteristica_peso: $("#caracteristica_peso").val(), caracteristica_volume: $("#caracteristica_volume").val(),
        mapa: registro ? registro.codigo : "",
    };
}

async function buscarPedidos() {
    const f = filtrosDaBusca();
    if (f.cadastro_de && f.cadastro_ate && f.cadastro_de > f.cadastro_ate) { toastr["warning"]("O período de cadastro está invertido."); return; }
    const $b = $("#btn_buscar_pedidos").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Buscando...');
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== undefined && v !== null));
    const r = await api_requisicao("GET", `/mapa_carga/pedidos?${new URLSearchParams(params)}`);
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Buscar pedidos');
    if (!r.ok) return avisarErroApi(r, "Não foi possível buscar os pedidos");
    exibidos = r.dados.data;
    desenharPedidos();
    if (r.dados.total > r.dados.limite) toastr["warning"](`Mostrando ${r.dados.limite.toLocaleString("pt-BR")} de ${r.dados.total.toLocaleString("pt-BR")} pedidos: use os filtros para achar os outros.`);
}

/* ---------- mapa ---------- */

const opcoesCarac = (lista) => lista.map((c) => `<option value="${c.codigo}">${escapar(c.texto)}</option>`).join("");

function prepararTela() {
    const hoje = new Date();
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    $("#cadastro_de").val(iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)));
    $("#cadastro_ate").val(iso(hoje));
    $("#filial").append((tela.empresas || []).map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    const par = tela.parametros || {};
    if (par.caracteristica_peso) { $("#grupo_carac_peso").removeClass("d-none"); $("#caracteristica_peso").append(opcoesCarac(tela.caracteristicas_peso || [])); }
    if (par.caracteristica_volume) { $("#grupo_carac_volume").removeClass("d-none"); $("#caracteristica_volume").append(opcoesCarac(tela.caracteristicas_volume || [])); }
    if (par.caracteristica_peso || par.caracteristica_volume) $("#ajuda_filtros_mapa").text("Como no SAX desktop, o vendedor e as características do mapa também filtram a busca de pedidos.");
}

async function preencher(d) {
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_mapa").html(`<span class="badge badge-light border">${escapar(d.texto_situacao)}</span>`);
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
    $("#observacao").val(d.observacao);
    // Como o desktop: a busca começa no pedido mais antigo do mapa
    if (d.cadastro_mais_antigo) $("#cadastro_de").val(d.cadastro_mais_antigo);
    d.pedidos.forEach((p) => marcar(p, true));
    exibidos = [...d.pedidos];
}

function coletar() {
    return {
        responsavel: escolhas.responsavel.codigo, vendedor: escolhas.vendedor.codigo, transportadora: escolhas.transportadora.codigo, veiculo: Number($("#veiculo").val()) || 0,
        caracteristica_peso: Number($("#caracteristica_peso").val()) || 0, caracteristica_volume: Number($("#caracteristica_volume").val()) || 0,
        observacao: $("#observacao").val().trim(), pedidos: [...ordem],
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.responsavel) p.push(["#responsavel_texto", "É necessário informar o responsável."]);
    if (!d.pedidos.length) p.push(["#btn_buscar_pedidos", "É necessário selecionar ao menos 1 (um) pedido."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise o mapa de carga", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => $(p[0][0]).trigger("focus"));
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d)) return;
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/mapa_carga/${$tela().data("id")}`, d) : await api_requisicao("POST", "/mapa_carga/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) return avisarErroApi(r, "Não foi possível gravar o mapa de carga");
    alterado = false;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/load_maps/view/${r.dados.codigo}`), 700);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/mapa_carga/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir o mapa de carga", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/load_maps`;
            return;
        }
        tela = meta.tela;
        prepararTela();
        if (modo === "edit") {
            const r = await api_requisicao("GET", `/mapa_carga/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Mapa de carga não encontrado." }, "Mapa de carga não disponível");
                location.href = `${base()}/general/load_maps`;
                return;
            }
            registro = r.dados;
            if (!registro.acoes.includes("alterar")) {
                await Swal.fire({ icon: "info", title: "Mapa de carga não pode ser alterado", text: "Não é possível alterar um mapa de carga já entregue." });
                location.href = `${base()}/general/load_maps/view/${registro.codigo}`;
                return;
            }
            await preencher(registro);
        } else {
            $("#cadastro").val("ao gravar");
        }
        desenharPedidos();
        alterado = false;

        $(document).on("click", "[data-busca]", function () { BUSCAS[$(this).data("busca")](); });
        $(document).on("click", "[data-limpar]", function () { definir($(this).data("limpar"), 0); });
        $("#btn_buscar_pedidos").on("click", buscarPedidos);
        $("#texto_pedidos").on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); buscarPedidos(); } });
        $("#lista_pedidos").on("change", ".marca-pedido", function () {
            const codigo = Number($(this).data("codigo"));
            const p = selecionados.get(codigo) || exibidos.find((x) => x.codigo === codigo);
            marcar(p, $(this).is(":checked"));
            alterado = true;
            atualizarSelecao();
        });
        $("#marcar_todos").on("change", async function () {
            const sim = $(this).is(":checked");
            const lista = listaAtual();
            if (sim && lista.length > 20) {
                const ok = await Swal.fire({ icon: "question", title: "Selecionar todos", text: `Marcar os ${lista.length} pedidos exibidos?`, showCancelButton: true, confirmButtonText: "Marcar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) { $(this).prop("checked", false); return; }
            }
            lista.forEach((p) => marcar(p, sim));
            alterado = true;
            desenharPedidos();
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
        $("#form-cadastro").on("input change", "input:not(.marca-pedido), select, textarea", () => { alterado = true; });
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        if (modo === "edit") buscarPedidos();
    });
}
