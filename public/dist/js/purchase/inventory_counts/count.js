import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, qtd, lerNumero, barraProgresso, base, urlBalanco, dataBr } from "./utils/comum.js";

/*
 * Contagem (089) e recontagem (090) do balanço, feita para o leitor de código de barras e o celular: lê ou digita o
 * código (código, código de barras, referência, outro código ou descrição), escolhe a unidade e lança somando ou
 * substituindo (POST /balanco/:id/contagem). Produto com lote/série: informa o contado de cada lote (a soma é a
 * quantidade). Produto fora do balanço pode ser incluído (se for do setor e não estiver em outro balanço aberto).
 * A lista "Lançados nesta tela" permite desfazer o último valor de cada produto.
 */

const ID = $("#id").val();
const ETAPA = $("#etapa").val();
const NOME = ETAPA === "recontagem" ? "recontagem" : "contagem";
const recentes = [];
let produtoAtual = null;
let enviando = false;

const som = (ok) => {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator();
        o.frequency.value = ok ? 880 : 220;
        o.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + (ok ? 0.08 : 0.25));
    } catch (e) { /* sem áudio */ }
};

function focarBusca() {
    $("#busca").val("").trigger("focus");
}

async function atualizarCabecalho() {
    const r = await api_requisicao("GET", `/balanco/${ID}/resumo`);
    if (!r.ok) {
        if (r.status === 404 || r.status === 403) {
            await avisarErroApi(r, "Não foi possível abrir o balanço");
            location.href = `${base()}/purchase/inventory_counts`;
        }
        return;
    }
    const b = r.dados;
    $("#contagem_subtitulo").text(`${b.setor} - ${b.setor_nome || ""} · ${b.alcance || ""}`);
    $("#progresso_contagem").html(`<div class="small text-muted mb-1">Andamento do balanço</div>${barraProgresso(b)}
        ${Number(b.divergentes) ? `<div class="small text-warning mt-1">${qtd(b.divergentes, 0)} produto(s) com a recontagem diferente da contagem</div>` : ""}`);
    if (b.situacao === "E") {
        $("#form_leitura :input").prop("disabled", true);
        $("#resultado").html(`<div class="alert alert-warning">O balanço ${escapar(ID)} está encerrado: não aceita mais ${NOME}. <a href="${urlBalanco(ID)}">Ver o balanço</a></div>`);
    }
}

/* ------------------------------------------------------------------ busca */

async function buscar(texto) {
    const t = String(texto || "").trim();
    if (!t) return;
    $("#resultado").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Procurando…</div>');
    const r = await api_get(`/balanco/${ID}/produto`, { busca: t }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    if (!lista.length) {
        som(false);
        $("#resultado").html(`<div class="alert alert-warning">Nenhum produto encontrado para "<b>${escapar(t)}</b>". Confira o código ou busque pela descrição.</div>`);
        focarBusca();
        return;
    }
    const exatos = lista.filter((p) => p.exato);
    const doBalanco = exatos.filter((p) => p.no_balanco);
    const unico = doBalanco.length === 1 ? doBalanco[0] : exatos.length === 1 ? exatos[0] : lista.length === 1 ? lista[0] : null;
    if (unico) return escolher(unico);
    $("#resultado").html(`<div class="card"><div class="card-header"><h2 class="card-title">${lista.length} produto(s) encontrado(s)</h2></div>
        <div class="list-group list-group-flush">${lista.map((p, i) => `<a href="#" class="list-group-item list-group-item-action" data-escolher="${i}">
            <div class="grid-titulo">${escapar(p.descricao)}</div>
            <div class="grid-subtitulo">${escapar(p.codigo)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}${p.codigo_barras ? ` · ${escapar(p.codigo_barras)}` : ""}
                ${p.no_balanco ? "" : ' · <span class="text-warning">fora do balanço</span>'}${p.ativo === "N" ? " · inativo" : ""}</div></a>`).join("")}</div></div>`);
    $("#resultado [data-escolher]").on("click", function (e) {
        e.preventDefault();
        escolher(lista[Number($(this).data("escolher"))]);
    });
}

/* ------------------------------------------------------------------ produto escolhido */

const atualDaEtapa = (p) => (ETAPA === "recontagem" ? p.recontagem : p.contagem);

/** Lotes para a etapa: os já contados nela; na recontagem sem lotes ainda, os da contagem (com zero) como ponto de partida. */
function lotesDaEtapa(p) {
    const proprios = (ETAPA === "recontagem" ? p.lotes.recontagem : p.lotes.contagem) || [];
    if (proprios.length) return proprios.map((l) => ({ ...l }));
    return (p.lotes.contagem || []).map((l) => ({ ...l, quantidade: 0 }));
}

function escolher(p) {
    produtoAtual = { ...p, lotesTela: p.controla_lote === "S" ? lotesDaEtapa(p) : [] };
    if (!p.no_balanco) return perguntarIncluir(p);
    const rapida = $("#leitura_rapida").is(":checked");
    if (rapida && p.controla_lote !== "S" && p.unidade_setor) {
        lancar({ quantidade: 1, unidade: p.unidade_setor.id || "", modo: "somar" });
        return;
    }
    desenharProduto();
}

async function perguntarIncluir(p) {
    som(false);
    const c = await Swal.fire({
        icon: "question",
        title: "Produto fora do balanço",
        html: `${escapar(p.codigo)} - ${escapar(p.descricao)} não está neste balanço. Incluir e lançar a ${NOME}?<br><small class="text-muted">Só entra se o produto tiver linha no setor, estiver dentro dos filtros do balanço e não estiver em outro balanço aberto.</small>`,
        showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) {
        $("#resultado").empty();
        focarBusca();
        return;
    }
    produtoAtual.incluir = true;
    desenharProduto();
}

function desenharProduto() {
    const p = produtoAtual;
    const lote = p.controla_lote === "S";
    const setor = p.unidade_setor || { id: 0, sigla: "UND", fator: 1 };
    const unidades = (p.unidades || []).length ? p.unidades : [{ id: setor.id, sigla: setor.sigla, descricao: "", fator: setor.fator }];
    const opcoes = unidades.map((u) => `<option value="${u.id}" data-fator="${u.fator}"${String(u.id) === String(setor.id) ? " selected" : ""}>${escapar(u.sigla)}${u.descricao ? ` - ${escapar(u.descricao)}` : ""}${Number(u.fator) !== 1 ? ` (${qtd(u.fator)})` : ""}</option>`).join("");
    const atual = `${NOME === "contagem" ? "Contagem" : "Recontagem"} atual: <b>${qtd(atualDaEtapa(p))} ${escapar(setor.sigla)}</b>${ETAPA === "recontagem" ? ` · contagem: ${qtd(p.contagem)}` : (Number(p.recontagem) ? ` · recontagem: ${qtd(p.recontagem)}` : "")}`;
    const corpoLotes = lote ? `
        <p class="ajuda mb-1">Informe o contado de cada lote/série na unidade do setor (${escapar(setor.sigla)}). A soma é a ${NOME} do produto e substitui a anterior.</p>
        <div class="table-responsive"><table class="table table-sm mb-1"><thead><tr><th>Lote</th><th>Série</th><th>Validade</th><th class="text-right">Na abertura</th><th class="text-right" style="width:9rem">Contado</th></tr></thead>
        <tbody id="lotes_contagem">${p.lotesTela.map((l, i) => linhaLote(l, i)).join("")}</tbody></table></div>
        <button type="button" class="btn btn-sm btn-light border mb-2" id="btn_novo_lote"><i class="fas fa-plus mr-1"></i> Outro lote/série</button>
        <div class="d-flex justify-content-between align-items-center"><span>Total contado: <b id="total_lotes">0</b> ${escapar(setor.sigla)}</span></div>` : `
        <div class="form-row">
            <div class="form-group col-7"><label for="quantidade" class="obrigatorio">Quantidade</label>
                <input type="text" id="quantidade" class="form-control quantidade" inputmode="decimal" enterkeyhint="done" autocomplete="off"></div>
            <div class="form-group col-5"><label for="unidade">Unidade</label><select id="unidade" class="form-control" style="height:52px">${opcoes}</select></div>
        </div>`;
    $("#resultado").html(`<div class="contagem-produto mb-3">
        <div class="d-flex justify-content-between flex-wrap" style="gap:.5rem">
            <div><div class="grid-titulo">${escapar(p.descricao)}</div>
            <div class="grid-subtitulo">${escapar(p.codigo)}${p.referencia ? ` · Ref. ${escapar(p.referencia)}` : ""}${p.codigo_barras ? ` · ${escapar(p.codigo_barras)}` : ""}${p.incluir ? ' · <span class="text-warning">será incluído no balanço</span>' : ""}</div></div>
            <button type="button" class="btn btn-sm btn-light border" id="btn_fechar_produto" aria-label="Fechar o produto"><i class="fas fa-times"></i></button>
        </div>
        <div class="small my-2">${atual}</div>
        ${corpoLotes}
        <button type="button" class="btn btn-primary btn-block btn-lg mt-2" id="btn_lancar"><i class="fas fa-check mr-1"></i> Lançar ${NOME}</button>
    </div>`);
    $("#btn_fechar_produto").on("click", () => { $("#resultado").empty(); focarBusca(); });
    $("#btn_lancar").on("click", confirmarLancamento);
    if (lote) {
        somarLotes();
        $("#lotes_contagem").on("input", "input", somarLotes);
        $("#btn_novo_lote").on("click", () => {
            p.lotesTela.push({ lote_serie: 0, lote: "", serie: "", validade: "", estoque: 0, quantidade: 0, novo: true });
            $("#lotes_contagem").append(linhaLote(p.lotesTela[p.lotesTela.length - 1], p.lotesTela.length - 1));
            $(`#lotes_contagem tr:last [data-campo="lote"]`).trigger("focus");
        });
        $("#lotes_contagem input[data-campo='quantidade']").first().trigger("focus").trigger("select");
    } else {
        $("#quantidade").val($("#modo").val() === "substituir" && Number(atualDaEtapa(p)) ? String(atualDaEtapa(p)).replace(".", ",") : "").trigger("focus").trigger("select")
            .on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); confirmarLancamento(); } });
    }
}

function linhaLote(l, i) {
    const campo = (c, tipo = "text", extra = "") => `<input type="${tipo}" class="form-control form-control-sm" data-i="${i}" data-campo="${c}" value="${escapar(l[c] ?? "")}" ${extra}>`;
    return `<tr>
        <td>${l.novo ? campo("lote", "text", 'maxlength="50" aria-label="Lote"') : escapar(l.lote || "—")}</td>
        <td>${l.novo ? campo("serie", "text", 'maxlength="50" aria-label="Série"') : escapar(l.serie || "—")}</td>
        <td>${l.novo ? campo("validade", "date", 'aria-label="Validade"') : (dataBr(l.validade) || "—")}</td>
        <td class="text-right">${l.novo ? "—" : qtd(l.estoque)}</td>
        <td><input type="text" class="form-control form-control-sm text-right" inputmode="decimal" data-i="${i}" data-campo="quantidade" value="${Number(l.quantidade) ? String(l.quantidade).replace(".", ",") : ""}" aria-label="Contado do lote"></td>
    </tr>`;
}

function lerLotes() {
    const p = produtoAtual;
    $("#lotes_contagem input").each(function () {
        const i = Number($(this).data("i"));
        const c = $(this).data("campo");
        p.lotesTela[i][c] = c === "quantidade" ? lerNumero($(this).val()) || 0 : $(this).val().trim();
    });
    return p.lotesTela.filter((l) => Number(l.quantidade) > 0);
}

function somarLotes() {
    const total = lerLotes().reduce((s, l) => s + Number(l.quantidade), 0);
    $("#total_lotes").text(qtd(total));
}

async function confirmarLancamento() {
    const p = produtoAtual;
    if (!p) return;
    if (p.controla_lote === "S") {
        const lotes = lerLotes();
        const semNome = lotes.filter((l) => l.novo && !l.lote && !l.serie);
        if (semNome.length) return Swal.fire({ icon: "warning", title: "Lotes", text: "Informe o lote ou a série das linhas novas com quantidade." });
        const total = Math.round(lotes.reduce((s, l) => s + Number(l.quantidade), 0) * 1e7) / 1e7;
        return lancar({
            quantidade: total, modo: "substituir", unidade: (p.unidade_setor && p.unidade_setor.id) || "",
            lotes: lotes.map((l) => ({ lote_serie: l.lote_serie || 0, lote: l.lote, serie: l.serie, validade: l.validade || null, quantidade: l.quantidade })),
        });
    }
    const q = lerNumero($("#quantidade").val());
    if (!Number.isFinite(q)) {
        som(false);
        return Swal.fire({ icon: "warning", title: "Quantidade", text: "Digite a quantidade contada." }).then(() => $("#quantidade").trigger("focus"));
    }
    if (q < 0) return Swal.fire({ icon: "warning", title: "Quantidade", text: "Digite uma quantidade positiva (para tirar, use Substituir com a quantidade certa)." });
    return lancar({ quantidade: q, modo: $("#modo").val(), unidade: $("#unidade").val() || "" });
}

async function lancar({ quantidade, modo, unidade, lotes }) {
    if (enviando) return;
    enviando = true;
    const p = produtoAtual;
    $("#btn_lancar").prop("disabled", true);
    const r = await api_requisicao("POST", `/balanco/${ID}/contagem`, {
        produto: p.codigo, etapa: ETAPA, modo, quantidade, unidade, lotes, incluir: !!p.incluir,
    });
    enviando = false;
    if (!r.ok) {
        som(false);
        $("#btn_lancar").prop("disabled", false);
        if (r.status === 404 && r.dados && r.dados.fora_do_balanco) return perguntarIncluir(p);
        if (!$("#resultado .contagem-produto").length) desenharProduto();
        return avisarErroApi(r, `Não foi possível lançar a ${NOME}`);
    }
    som(true);
    const d = r.dados;
    recentes.unshift({ produto: d.produto, descricao: d.descricao, antes: d.antes, depois: d.depois, unidade: d.unidade, lote: p.controla_lote === "S", unidadeId: (p.unidade_setor && p.unidade_setor.id) || "", hora: new Date() });
    desenharRecentes();
    toastr.success(d.message);
    $("#resultado").html(`<div class="alert alert-success py-2 mb-3"><b>${escapar(d.descricao)}</b>: ${NOME} ${qtd(d.antes)} → <b>${qtd(d.depois)} ${escapar(d.unidade)}</b>${d.incluido ? " (incluído no balanço)" : ""}</div>`);
    produtoAtual = null;
    focarBusca();
    if (recentes.length % 10 === 1) atualizarCabecalho();
}

function desenharRecentes() {
    $("#qtd_recentes").text(recentes.length ? `(${recentes.length})` : "");
    $("#recentes").html(recentes.slice(0, 50).map((x, i) => `<li class="d-flex justify-content-between align-items-center" style="gap:.5rem">
        <div style="min-width:0"><div class="text-truncate">${escapar(x.produto)} - ${escapar(x.descricao)}</div>
        <div class="small text-muted">${x.hora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · ${qtd(x.antes)} → <b>${qtd(x.depois)}</b> ${escapar(x.unidade)}${x.desfeito ? " · desfeito" : ""}</div></div>
        ${x.lote || x.desfeito ? "" : `<button type="button" class="btn btn-sm btn-light border" data-desfazer="${i}" title="Voltar a ${NOME} para ${qtd(x.antes)}"><i class="fas fa-undo"></i></button>`}
    </li>`).join("") || '<li class="text-muted">Nenhum lançamento ainda.</li>');
}

async function desfazer(i) {
    const x = recentes[i];
    const c = await Swal.fire({
        icon: "question", title: "Desfazer o lançamento?", html: `${escapar(x.produto)} - ${escapar(x.descricao)}: a ${NOME} volta para <b>${qtd(x.antes)} ${escapar(x.unidade)}</b>.`,
        showCancelButton: true, confirmButtonText: "Desfazer", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return;
    const r = Number(x.antes)
        ? await api_requisicao("POST", `/balanco/${ID}/contagem`, { produto: x.produto, etapa: ETAPA, modo: "substituir", quantidade: x.antes, unidade: x.unidadeId })
        : await api_requisicao("DELETE", `/balanco/${ID}/contagem/${x.produto}?etapa=${ETAPA}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível desfazer");
    x.desfeito = true;
    desenharRecentes();
    toastr.success(`${NOME === "contagem" ? "Contagem" : "Recontagem"} de ${x.descricao} voltou para ${qtd(x.antes)}.`);
    focarBusca();
}

$(async function () {
    await atualizarCabecalho();
    try { $("#leitura_rapida").prop("checked", localStorage.getItem("balanco_leitura_rapida") === "1"); } catch (e) { /* sem armazenamento */ }
    $("#leitura_rapida").on("change", function () { try { localStorage.setItem("balanco_leitura_rapida", this.checked ? "1" : "0"); } catch (e) { /* sem armazenamento */ } focarBusca(); });
    $("#form_leitura").on("submit", () => buscar($("#busca").val()));
    $("#recentes").on("click", "[data-desfazer]", function () { desfazer(Number($(this).data("desfazer"))); });
    const inicial = new URLSearchParams(location.search).get("produto");
    if (inicial) buscar(inicial);
    else focarBusca();
});
