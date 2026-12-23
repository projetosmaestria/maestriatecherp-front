import { api_get } from "../api/get.js";

/*
 * Distribuição em lotes/séries compartilhada do Maestria ERP (modal criado na hora): a mesma em todas as telas que lançam
 * produto com "Controla lote/série" (nota de entrada e solicitação de transferência do painel de operações do PPCP;
 * a nota de saída e o acerto usam o mesmo quando tiverem tela no Maestria ERP), para a regra e o visual serem iguais em todo
 * lugar. A API confere tudo de novo ao gravar (rotina única de estoque).
 *
 *   distribuirLotes({ produto: { codigo, descricao }, quantidade, unidade, setor, entSai: "E" | "S", lotes, somenteCadastrados, ordem, parcial })
 *       → Promise com a lista [{ lote_serie_id, lote, serie, validade, fabricacao, quantidade }] ou null (cancelado)
 *     somenteCadastrados (entrada): só aceita lote/série já cadastrado do produto e devolve o lote_serie_id dele
 *       (Corretor de lotes/séries, que liga lotes a um movimento já gravado e não cria lote novo).
 *     Entrada: digita lote/série (ou escolhe um já cadastrado do produto), validade e fabricação.
 *     Saída:   escolhe entre os lotes com saldo no setor, com a sugestão FEFO (validade mais próxima primeiro);
 *              vencido aparece em vermelho com aviso e não é bloqueado.
 *     ordem (saída): { producao, item } da ordem de produção que vai usar os lotes. O saldo mostrado desconta o separado
 *              para outras ordens e a sugestão começa pelos separados para ela (Separar estoque).
 *     parcial (saída): a soma pode ficar abaixo da quantidade, e nenhum lote devolve [] (retira a separação); com
 *              parcial: { acima: true } também pode passar dela. Usado pela janela Separar estoque, que ainda desconta
 *              o separado em pedidos de venda.
 *   lotesConferem(lotes, quantidade)   true quando a soma dos lotes é igual à quantidade
 *   resumoLotes(lotes)                 texto curto ("L1 (6), L2 (4)") para a linha da grid
 *   informarLotesPendentes(pendencias) abre a distribuição de cada item que a API pediu (422 com lotes_necessarios:
 *       encerramento da ordem de produção, lote de montagem) e devolve [{ ...pendência, lotes }] ou null (cancelado)
 *
 * Tipo do controle (Parâmetros do sistema): L = lote, S = série (cada série vale 1), A = lote e série.
 */

const ID = "modal-lote-serie";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (v) => {
    const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : 0;
};
const arred = (v) => Math.round(num(v) * 1e7) / 1e7;
const qtd = (v) => num(v).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");

export const lotesConferem = (lotes, quantidade) => Array.isArray(lotes) && lotes.length > 0
    && Math.abs(arred(lotes.reduce((s, l) => s + num(l.quantidade), 0)) - arred(quantidade)) <= 0.000001;

export const resumoLotes = (lotes) => (lotes || []).map((l) => `${[l.lote, l.serie].filter(Boolean).join(" / ") || l.lote_serie_id} (${qtd(l.quantidade)})`).join(", ");

function seloValidade(l) {
    if (!l.validade) return '<span class="badge badge-light">Sem validade</span>';
    if (l.vencido) return `<span class="badge badge-danger" title="Lote vencido: a saída é permitida, confira antes de usar">Vencido em ${dataBr(l.validade)}</span>`;
    if (l.dias_para_vencer !== null && l.dias_para_vencer <= 30) return `<span class="badge badge-warning">Vence em ${l.dias_para_vencer} ${l.dias_para_vencer === 1 ? "dia" : "dias"}</span>`;
    return `<span class="badge badge-light">Validade ${dataBr(l.validade)}</span>`;
}

/** Sugestão FEFO: a quantidade pelos lotes na ordem da API (validade mais próxima primeiro), até o saldo de cada um. */
function sugerir(lotes, quantidade) {
    let falta = num(quantidade);
    const mapa = new Map();
    // Lotes já separados para a ordem de produção vêm primeiro
    for (const l of lotes) {
        const usar = Math.min(num(l.saldo), num(l.separado), falta);
        if (usar > 0) { mapa.set(l.id, arred(usar)); falta = arred(falta - usar); }
    }
    for (const l of lotes) {
        if (falta <= 0.0000001) break;
        const usar = Math.min(arred(num(l.saldo) - num(mapa.get(l.id))), falta);
        if (usar > 0) { mapa.set(l.id, arred(num(mapa.get(l.id)) + usar)); falta = arred(falta - usar); }
    }
    return mapa;
}

function criarModal() {
    $(`#${ID}`).remove();
    $("body").append(`
<div class="modal fade" id="${ID}" tabindex="-1" role="dialog" aria-labelledby="${ID}-titulo" aria-hidden="true" data-backdrop="static">
  <div class="modal-dialog modal-dialog-scrollable modal-lg" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <div>
          <h5 class="modal-title" id="${ID}-titulo">Lotes e séries</h5>
          <div class="text-muted small" id="${ID}-produto"></div>
        </div>
        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
      </div>
      <div class="modal-body">
        <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
          <span class="badge badge-light p-2">Quantidade do item: <b id="${ID}-total"></b></span>
          <span class="badge p-2" id="${ID}-situacao"></span>
          <span class="ml-auto" id="${ID}-acoes"></span>
        </div>
        <p class="ajuda small text-muted mb-2" id="${ID}-ajuda"></p>
        <div id="${ID}-corpo"></div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="${ID}-confirmar"><i class="fas fa-check mr-1"></i>Confirmar</button>
      </div>
    </div>
  </div>
</div>`);
    return $(`#${ID}`);
}

export async function distribuirLotes({ produto, quantidade, unidade = "", setor = 0, entSai = "E", lotes = [], somenteCadastrados = false, ordem = null, parcial = null } = {}) {
    let dados;
    try {
        dados = await api_get("/lotes_series/saldos", {
            produto: produto.codigo, setor: setor || 0,
            ...(ordem ? { producao: ordem.producao, item: ordem.item, ...(parcial ? { separacao: 1 } : {}) } : {}),
        });
    } catch (e) {
        dados = null;
    }
    if (!dados || typeof dados !== "object") {
        Swal.fire("Lotes e séries", "Não foi possível consultar os lotes do produto. Tente novamente.", "error");
        return null;
    }
    const tipo = dados.tipo_controle || "L";
    const exigirValidade = !!dados.exigir_validade;
    const usaLote = tipo !== "S";
    const usaSerie = tipo !== "L";
    const existentes = dados.lotes || [];
    const $m = criarModal();
    const total = arred(quantidade);
    if (parcial) $m.find(`#${ID}-total`).parent().contents().first().replaceWith("Previsto: ");
    $m.find(`#${ID}-titulo`).text(entSai === "S" ? "Escolher lotes e séries" : "Distribuir em lotes e séries");
    $m.find(`#${ID}-produto`).text(`${produto.codigo} - ${produto.descricao || ""}`);
    $m.find(`#${ID}-total`).text(`${qtd(total)} ${unidade}`.trim());

    const corpo = $m.find(`#${ID}-corpo`);
    const linhaVazia = () => ({ lote_serie_id: 0, lote: "", serie: "", validade: "", fabricacao: "", quantidade: tipo === "S" ? 1 : "" });

    /* ---------------------------------------------------------------- entrada */
    function desenharEntrada(lista) {
        $m.find(`#${ID}-ajuda`).html(somenteCadastrados
            ? `Digite e escolha na lista ${tipo === "S" ? "as séries já cadastradas" : "os lotes já cadastrados"} do produto${tipo === "S" ? " (cada série vale 1; série que já tem saldo não entra de novo)" : " e a quantidade de cada um"}.`
            : tipo === "S"
            ? "Uma linha por série (cada série vale 1). Série que já tem saldo não entra de novo."
            : `Digite o lote (ou escolha um já cadastrado do produto)${usaSerie ? " e a série" : ""}, a validade e a quantidade. Lote já cadastrado é reaproveitado.${exigirValidade && usaLote ? " A validade do lote é obrigatória (Parâmetros do sistema)." : ""}`);
        $m.find(`#${ID}-acoes`).html(`<button type="button" class="btn btn-sm btn-outline-secondary" data-acao="adicionar"><i class="fas fa-plus mr-1"></i>Adicionar ${tipo === "S" ? "série" : "lote"}</button>`);
        const opcoes = existentes.map((l) => `<option value="${esc(l.lote || l.serie)}">${esc([l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`, l.validade && `val. ${dataBr(l.validade)}`, `saldo ${qtd(l.saldo_geral)}`].filter(Boolean).join(" · "))}</option>`).join("");
        corpo.html(`<datalist id="${ID}-existentes">${opcoes}</datalist>${lista.map((l, i) => `
            <div class="border rounded p-2 mb-2 lote-linha" data-i="${i}">
              <div class="form-row">
                ${usaLote ? `<div class="form-group col-6 col-md-3 mb-1"><label class="small mb-0 ${tipo === "L" ? "obrigatorio" : ""}">Lote</label>
                  <input type="text" class="form-control form-control-sm" data-campo="lote" maxlength="50" list="${ID}-existentes" value="${esc(l.lote)}"></div>` : ""}
                ${usaSerie ? `<div class="form-group col-6 col-md-3 mb-1"><label class="small mb-0 ${tipo === "S" ? "obrigatorio" : ""}">Série</label>
                  <input type="text" class="form-control form-control-sm" data-campo="serie" maxlength="50" ${somenteCadastrados && !usaLote ? `list="${ID}-existentes"` : ""} value="${esc(l.serie)}"></div>` : ""}
                ${usaLote ? `<div class="form-group col-6 col-md-2 mb-1"><label class="small mb-0 ${exigirValidade ? "obrigatorio" : ""}">Validade</label>
                  <input type="date" class="form-control form-control-sm" data-campo="validade" value="${esc(l.validade)}"></div>
                <div class="form-group col-6 col-md-2 mb-1"><label class="small mb-0">Fabricação</label>
                  <input type="date" class="form-control form-control-sm" data-campo="fabricacao" value="${esc(l.fabricacao)}"></div>` : ""}
                <div class="form-group col-8 col-md-${usaLote && usaSerie ? 1 : 2} mb-1"><label class="small mb-0 obrigatorio">Qtde</label>
                  <input type="number" step="any" min="0" class="form-control form-control-sm text-right" data-campo="quantidade" value="${esc(l.quantidade)}" ${tipo === "S" ? "readonly" : ""}></div>
                <div class="form-group col-4 col-md-1 mb-1 d-flex align-items-end justify-content-end">
                  <button type="button" class="btn btn-sm btn-light" data-acao="remover" title="Remover"><i class="fas fa-trash text-danger"></i></button></div>
              </div>
              <div class="small text-muted lote-info"></div>
            </div>`).join("")}`);
        corpo.find(".lote-linha").each(function () { infoExistente($(this)); });
        atualizar();
    }

    function infoExistente($linha) {
        const lote = String($linha.find('[data-campo="lote"]').val() || "").trim().toLowerCase();
        const serie = String($linha.find('[data-campo="serie"]').val() || "").trim().toLowerCase();
        const achado = (lote || serie) && existentes.find((l) => String(l.lote || "").toLowerCase() === lote && String(l.serie || "").toLowerCase() === serie);
        $linha.find(".lote-info").html(achado
            ? `Já cadastrado: ${seloValidade(achado)} · saldo ${qtd(achado.saldo_geral)}${achado.validade && $linha.find('[data-campo="validade"]').val() && $linha.find('[data-campo="validade"]').val() !== achado.validade ? ' · <span class="text-warning">a validade digitada não altera o cadastro</span>' : ""}`
            : (lote || serie ? (somenteCadastrados ? '<span class="badge badge-warning">Não cadastrado: escolha um da lista</span>' : '<span class="badge badge-info">Novo</span>') : ""));
        if (achado && achado.validade && !$linha.find('[data-campo="validade"]').val()) $linha.find('[data-campo="validade"]').val(achado.validade);
    }

    function lerEntrada() {
        return corpo.find(".lote-linha").map(function () {
            const $l = $(this);
            const v = (c) => String($l.find(`[data-campo="${c}"]`).val() ?? "").trim();
            const achado = somenteCadastrados && existentes.find((x) => String(x.lote || "").toLowerCase() === v("lote").toLowerCase() && String(x.serie || "").toLowerCase() === v("serie").toLowerCase());
            return { lote_serie_id: achado ? achado.id : 0, lote: v("lote"), serie: v("serie"), validade: v("validade"), fabricacao: v("fabricacao"), quantidade: arred(v("quantidade")) };
        }).get();
    }

    /* ---------------------------------------------------------------- saída */
    const comSaldo = existentes.filter((l) => num(l.saldo) > 0);
    function desenharSaida(mapa) {
        $m.find(`#${ID}-ajuda`).html(comSaldo.length
            ? `${ordem ? "Lotes disponíveis neste setor (o separado para outras ordens não entra)" : "Lotes com saldo neste setor"}, da validade mais próxima para a mais distante (lotes sem validade no fim). ${ordem && !parcial && existentes.some((l) => num(l.separado) > 0) ? "A sugestão começa pelos separados para a ordem e segue essa sequência" : "A sugestão segue essa ordem"}; você pode mudar.${parcial ? " A separação pode ser parcial; sem nenhuma quantidade, a separação do componente é retirada." : ""}`
            : existentes.some((l) => num(l.reservado_outros) > 0)
                ? "Nenhum lote disponível no setor: o saldo já está separado para outras ordens ou pedidos."
                : "Nenhum lote deste produto tem saldo no setor escolhido.");
        $m.find(`#${ID}-acoes`).html(comSaldo.length ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-acao="sugerir"><i class="fas fa-magic mr-1"></i>Sugerir pela validade</button>' : "");
        corpo.html(comSaldo.map((l) => `
            <div class="border rounded p-2 mb-2 lote-saida ${l.vencido ? "border-danger" : ""}" data-id="${l.id}">
              <div class="form-row align-items-center">
                <div class="col-12 col-md-7">
                  <div class="grid-titulo">${esc([l.lote && `Lote ${l.lote}`, l.serie && `Série ${l.serie}`].filter(Boolean).join(" · ") || `Lote ${l.id}`)}</div>
                  <div class="grid-subtitulo">${seloValidade(l)} · ${ordem ? "disponível" : "saldo no setor"} <b>${qtd(l.saldo)}</b>${ordem && num(l.reservado_outros) > 0 ? ` (saldo ${qtd(l.saldo_setor)}, ${qtd(l.reservado_outros)} já separado)` : ""}${ordem && !parcial && num(l.separado) > 0 ? ` · <span class="badge badge-info">Separado para a ordem: ${qtd(l.separado)}</span>` : ""}${l.fornecedor_nome ? ` · ${esc(l.fornecedor_nome)}` : ""}</div>
                </div>
                <div class="col-8 col-md-4 mt-1 mt-md-0">
                  <input type="number" step="any" min="0" max="${num(l.saldo)}" class="form-control form-control-sm text-right" data-campo="quantidade" value="${mapa.has(l.id) ? mapa.get(l.id) : ""}" placeholder="0" aria-label="Quantidade do lote">
                </div>
                <div class="col-4 col-md-1 mt-1 mt-md-0 text-right">
                  <button type="button" class="btn btn-sm btn-light" data-acao="tudo" title="Usar o saldo"><i class="fas fa-arrow-left"></i></button>
                </div>
              </div>
            </div>`).join(""));
        atualizar();
    }

    function lerSaida() {
        return corpo.find(".lote-saida").map(function () {
            const id = Number($(this).data("id"));
            const q = arred($(this).find('[data-campo="quantidade"]').val());
            const l = comSaldo.find((x) => x.id === id) || {};
            return q > 0 ? { lote_serie_id: id, lote: l.lote || "", serie: l.serie || "", validade: l.validade || "", fabricacao: l.fabricacao || "", quantidade: q, vencido: !!l.vencido } : null;
        }).get().filter(Boolean);
    }

    const ler = () => (entSai === "S" ? lerSaida() : lerEntrada());

    function atualizar() {
        const lista = ler();
        const soma = arred(lista.reduce((s, l) => s + num(l.quantidade), 0));
        const falta = arred(total - soma);
        const $s = $m.find(`#${ID}-situacao`);
        $s.removeClass("badge-success badge-warning badge-danger");
        if (parcial) $s.addClass(falta < -0.000001 && !parcial.acima ? "badge-danger" : Math.abs(falta) <= 0.000001 ? "badge-success" : "badge-warning").text(`Separado: ${qtd(soma)}${falta > 0.000001 ? ` · falta ${qtd(falta)}` : falta < -0.000001 ? ` · passou ${qtd(-falta)}` : ""}`);
        else if (Math.abs(falta) <= 0.000001) $s.addClass("badge-success").text(`Distribuído: ${qtd(soma)}`);
        else if (falta > 0) $s.addClass("badge-warning").text(`Distribuído: ${qtd(soma)} · falta ${qtd(falta)}`);
        else $s.addClass("badge-danger").text(`Distribuído: ${qtd(soma)} · passou ${qtd(-falta)}`);
    }

    function problemas(lista) {
        const p = [];
        if (!lista.length && !parcial) p.push(entSai === "S" ? "Informe a quantidade de pelo menos um lote." : `Informe ${tipo === "S" ? "as séries" : "os lotes"}.`);
        const vistos = new Set();
        lista.forEach((l, i) => {
            const n = entSai === "S" ? `${[l.lote, l.serie].filter(Boolean).join(" / ")}` : `Linha ${i + 1}`;
            if (!(num(l.quantidade) > 0)) p.push(`${n}: informe a quantidade.`);
            if (entSai === "E") {
                if (tipo === "L" && !l.lote) p.push(`${n}: informe o lote.`);
                if (tipo === "S" && !l.serie) p.push(`${n}: informe a série.`);
                if (tipo === "A" && !l.lote && !l.serie) p.push(`${n}: informe o lote ou a série.`);
                const ja = existentes.find((x) => String(x.lote || "").toLowerCase() === l.lote.toLowerCase() && String(x.serie || "").toLowerCase() === l.serie.toLowerCase());
                if (somenteCadastrados && (l.lote || l.serie) && !ja) p.push(`${n}: ${[l.lote, l.serie].filter(Boolean).join(" / ")} não está cadastrado para o produto; escolha um da lista.`);
                if (exigirValidade && usaLote && l.lote && !l.validade && !(ja && ja.validade)) p.push(`${n}: informe a validade do lote.`);
                if (l.serie && ja && num(ja.saldo_geral) > 0) p.push(`${n}: a série ${l.serie} já tem saldo e não entra de novo.`);
                const chave = `${l.lote.toLowerCase()}|${l.serie.toLowerCase()}`;
                if (vistos.has(chave)) p.push(`${n}: ${[l.lote, l.serie].filter(Boolean).join(" / ")} repetido.`);
                vistos.add(chave);
            } else {
                const l2 = comSaldo.find((x) => x.id === l.lote_serie_id);
                if (l2 && num(l.quantidade) - num(l2.saldo) > 0.0000001) p.push(`${n}: a quantidade (${qtd(l.quantidade)}) passa do saldo do lote no setor (${qtd(l2.saldo)}).`);
            }
            if (l.serie && tipo !== "L" && Math.abs(num(l.quantidade) - 1) > 0.0000001) p.push(`${n}: cada série vale 1.`);
        });
        const soma = arred(lista.reduce((s, l) => s + num(l.quantidade), 0));
        if (parcial) {
            if (!parcial.acima && soma - total > 0.000001) p.push(`A separação (${qtd(soma)}) passa do previsto (${qtd(total)}). Para separar a mais, o parâmetro "Separar acima da quantidade vendida" precisa estar em "Sim" (Parâmetros > Parâmetros do sistema).`);
        } else if (lista.length && Math.abs(soma - total) > 0.000001) p.push(`A soma dos lotes (${qtd(soma)}) tem de ser igual à quantidade do item (${qtd(total)}).`);
        return p;
    }

    if (entSai === "S") {
        const atuais = new Map((lotes || []).filter((l) => num(l.lote_serie_id)).map((l) => [num(l.lote_serie_id), num(l.quantidade)]));
        desenharSaida(atuais.size ? atuais : sugerir(comSaldo, total));
    } else {
        desenharEntrada((lotes && lotes.length) ? lotes.map((l) => ({ ...linhaVazia(), ...l })) : (tipo === "S" ? Array.from({ length: Math.max(1, Math.min(Math.floor(total) || 1, 50)) }, linhaVazia) : [{ ...linhaVazia(), quantidade: total }]));
    }

    return new Promise((resolve) => {
        let resultado = null;
        $m.on("input change", "input", function () {
            if (entSai === "E" && $(this).is('[data-campo="lote"],[data-campo="serie"],[data-campo="validade"]')) infoExistente($(this).closest(".lote-linha"));
            atualizar();
        });
        $m.on("click", '[data-acao="adicionar"]', () => {
            const lista = lerEntrada();
            const falta = arred(total - lista.reduce((s, l) => s + num(l.quantidade), 0));
            lista.push({ ...linhaVazia(), quantidade: tipo === "S" ? 1 : (falta > 0 ? falta : "") });
            desenharEntrada(lista);
            corpo.find(".lote-linha").last().find("input").first().trigger("focus");
        });
        $m.on("click", '[data-acao="remover"]', function () {
            const lista = lerEntrada();
            lista.splice(Number($(this).closest(".lote-linha").data("i")), 1);
            desenharEntrada(lista.length ? lista : [linhaVazia()]);
        });
        $m.on("click", '[data-acao="sugerir"]', () => desenharSaida(sugerir(comSaldo, total)));
        $m.on("click", '[data-acao="tudo"]', function () {
            const $l = $(this).closest(".lote-saida");
            const l = comSaldo.find((x) => x.id === Number($l.data("id")));
            const outros = lerSaida().filter((x) => x.lote_serie_id !== l.id).reduce((s, x) => s + num(x.quantidade), 0);
            $l.find('[data-campo="quantidade"]').val(arred(Math.max(0, Math.min(num(l.saldo), total - outros))));
            atualizar();
        });
        $m.on("click", `#${ID}-confirmar`, async () => {
            const lista = ler();
            const p = problemas(lista);
            if (p.length) {
                Swal.fire({ icon: "warning", title: "Confira os lotes", html: `<ul class="text-left mb-0">${p.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` });
                return;
            }
            const vencidos = lista.filter((l) => l.vencido);
            if (vencidos.length) {
                const r = await Swal.fire({
                    icon: "warning", title: "Lote vencido", showCancelButton: true, confirmButtonText: "Usar mesmo assim", cancelButtonText: "Revisar",
                    html: `${vencidos.length > 1 ? "Os lotes" : "O lote"} ${vencidos.map((l) => `<b>${esc(l.lote || l.serie)}</b> (validade ${dataBr(l.validade)})`).join(", ")} ${vencidos.length > 1 ? "estão vencidos" : "está vencido"}. A saída é permitida, mas confira antes de usar.`,
                });
                if (!r.isConfirmed) return;
            }
            resultado = lista.map(({ vencido, ...l }) => l);
            $m.modal("hide");
        });
        $m.on("shown.bs.modal", () => $m.find("input:not([readonly])").first().trigger("focus"));
        $m.on("hidden.bs.modal", () => { $m.remove(); resolve(resultado); });
        $m.modal("show");
    });
}

/**
 * Lotes que a API pediu ao gravar (422 com `lotes_necessarios`: [{ tipo, ent_sai, item, seq, produto, descricao,
 * unidade, quantidade, setor, lotes (sugestão) }]): abre a distribuição de cada um, na ordem. Devolve a lista com os
 * lotes escolhidos ou null quando o usuário cancela algum.
 */
export async function informarLotesPendentes(pendencias) {
    const lista = [];
    for (const p of pendencias || []) {
        const lotes = await distribuirLotes({
            produto: { codigo: p.produto, descricao: `${p.tipo === "acabado" ? "Produto acabado" : "Componente"}: ${p.descricao || ""}` },
            quantidade: p.quantidade, unidade: p.unidade || "", setor: p.setor || 0, entSai: p.ent_sai === "S" ? "S" : "E", lotes: p.lotes || [],
        });
        if (!lotes) return null;
        lista.push({ ...p, lotes });
    }
    return lista;
}
