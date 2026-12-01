import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { escapar } from "../utils/listagem.js";
import { avisar } from "../utils/acoes.js";

/*
 * Grade de digitação da resposta de um fornecedor pelo comprador (telefone, PDF recebido): dados gerais (contato,
 * prazos de pagamento em dias, frete, validade, prazo de entrega, observação ou a recusa) e, por item, preço unitário,
 * desconto por unidade, IPI %, prazo, marca, código no fornecedor e "não tem". Enter ou Tab descem para o mesmo
 * campo do item seguinte, para preencher a coluna de preços de uma vez. Serviços (quando a cotação tem): preço, desconto
 * por unidade, prazo de execução, observação e "não faz", em 2 casas. Itens sem cadastro (abertos): os mesmos valores e o que
 * o fornecedor oferece (marca, modelo, descrição da oferta, código). Grava em PUT /cotacoes_compra/:id/respostas/:fornecedor.
 */

const numeroTexto = (v, casas) => (Number(v) ? Number(v).toLocaleString("pt-BR", { minimumFractionDigits: Math.min(2, casas), maximumFractionDigits: casas }) : "");
function numeroDigitado(texto) {
    const limpo = String(texto ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!limpo) return "";
    // "3.000" (milhar, como a quantidade é mostrada) vale 3000; "3,5" e "3.5" valem 3,5.
    const milhar = !limpo.includes(",") && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(limpo);
    const n = parseFloat(limpo.includes(",") || milhar ? limpo.replace(/\./g, "").replace(",", ".") : limpo);
    return Number.isFinite(n) ? n : NaN;
}
const qtd = (v, casas) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });

function linhaItem(item, o, casas, casasQtd) {
    const indisponivel = o && o.disponivel === "N";
    const campo = (col, valor, extra = "") => `<input type="text" class="form-control gr-campo ${col === "preco" ? "text-right" : ""}" data-col="${col}" value="${escapar(valor)}" ${extra}>`;
    return `<div class="gr-linha ${indisponivel ? "gr-indisponivel" : ""}" data-produto="${item.produto}">
        <div class="gr-produto"><div class="grid-titulo" style="font-size:inherit">${escapar(item.descricao)}</div>
            <div class="grid-subtitulo">${item.produto} · ${qtd(item.quantidade, casasQtd)} ${escapar(item.unidade)}${item.num_original ? ` · ref. ${escapar(item.num_original)}` : ""}</div></div>
        <div class="gr-valor"><span class="gr-rotulo">Preço unitário</span>${campo("preco", o && o.preco ? numeroTexto(o.preco, casas) : "", 'inputmode="decimal" aria-label="Preço unitário"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Desconto/un (R$)</span>${campo("desconto", o && o.desconto ? numeroTexto(o.desconto, 2) : "", 'inputmode="decimal" aria-label="Desconto por unidade"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">IPI %</span>${campo("perc_ipi", o && o.perc_ipi ? numeroTexto(o.perc_ipi, 2) : "", 'inputmode="decimal" aria-label="IPI %"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Prazo (dias)</span>${campo("prazo_entrega_dias", o && o.prazo_entrega_dias ? o.prazo_entrega_dias : "", 'inputmode="numeric" aria-label="Prazo de entrega em dias"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Marca</span>${campo("marca", (o && o.marca) || "", 'maxlength="60" aria-label="Marca"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Cód. no fornecedor</span>${campo("codigo_fornecedor", (o && o.codigo_fornecedor) || "", 'maxlength="60" aria-label="Código no fornecedor"')}</div>
        <div class="pt-1"><div class="custom-control custom-checkbox" title="O fornecedor não tem ou não vai cotar este item">
            <input type="checkbox" class="custom-control-input gr-nao-tem" id="gr_nao_${item.produto}" ${indisponivel ? "checked" : ""}>
            <label class="custom-control-label small" for="gr_nao_${item.produto}">Não tem</label></div></div>
    </div>`;
}

function linhaServico(s, o, casasQtd) {
    const indisponivel = o && o.disponivel === "N";
    const campo = (col, valor, extra = "") => `<input type="text" class="form-control gr-campo ${col === "preco" ? "text-right" : ""}" data-col="${col}" value="${escapar(valor)}" ${extra}>`;
    return `<div class="gr-linha ${indisponivel ? "gr-indisponivel" : ""}" data-servico="${s.servico}">
        <div class="gr-produto"><div class="grid-titulo" style="font-size:inherit">${escapar(s.descricao)} <span class="badge badge-light border">serviço</span></div>
            <div class="grid-subtitulo">serviço ${s.servico} · ${qtd(s.quantidade, Math.min(2, casasQtd))} ${escapar(s.unidade || "")}</div></div>
        <div class="gr-valor"><span class="gr-rotulo">Preço unitário</span>${campo("preco", o && o.preco ? numeroTexto(o.preco, 2) : "", 'inputmode="decimal" aria-label="Preço unitário do serviço"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Desconto/un (R$)</span>${campo("desconto", o && o.desconto ? numeroTexto(o.desconto, 2) : "", 'inputmode="decimal" aria-label="Desconto por unidade"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Execução (dias)</span>${campo("prazo_entrega_dias", o && o.prazo_entrega_dias ? o.prazo_entrega_dias : "", 'inputmode="numeric" aria-label="Prazo de execução em dias"')}</div>
        <div class="gr-valor gr-obs"><span class="gr-rotulo">Observação</span>${campo("observacao", (o && o.observacao) || "", 'maxlength="500" aria-label="Observação do serviço"')}</div>
        <div class="pt-1"><div class="custom-control custom-checkbox" title="O fornecedor não faz ou não vai cotar este serviço">
            <input type="checkbox" class="custom-control-input gr-nao-tem" id="gr_nao_s${s.servico}" ${indisponivel ? "checked" : ""}>
            <label class="custom-control-label small" for="gr_nao_s${s.servico}">Não faz</label></div></div>
    </div>`;
}

/** Item sem cadastro: valores na linha e, abaixo, o que o fornecedor oferece. */
function linhaSemCadastro(item, o, casas, casasQtd) {
    const servico = item.tipo === "S";
    const indisponivel = o && o.disponivel === "N";
    const campo = (col, valor, extra = "") => `<input type="text" class="form-control gr-campo ${col === "preco" ? "text-right" : ""}" data-col="${col}" value="${escapar(valor)}" ${extra}>`;
    const cpr = servico ? 2 : casas;
    return `<div class="gr-linha ${indisponivel ? "gr-indisponivel" : ""}" data-sem-cadastro="${item.id}">
        <div class="gr-produto"><div class="grid-titulo" style="font-size:inherit">${escapar(item.descricao)} <span class="badge badge-warning">sem cadastro</span>${servico ? ' <span class="badge badge-light border">serviço</span>' : ""}</div>
            <div class="grid-subtitulo">${qtd(item.quantidade, servico ? 2 : casasQtd)} ${escapar(item.unidade || "")}</div></div>
        <div class="gr-valor"><span class="gr-rotulo">Preço unitário</span>${campo("preco", o && o.preco ? numeroTexto(o.preco, cpr) : "", 'inputmode="decimal" aria-label="Preço unitário"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Desconto/un (R$)</span>${campo("desconto", o && o.desconto ? numeroTexto(o.desconto, 2) : "", 'inputmode="decimal" aria-label="Desconto por unidade"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">IPI %</span>${servico ? "" : campo("perc_ipi", o && o.perc_ipi ? numeroTexto(o.perc_ipi, 2) : "", 'inputmode="decimal" aria-label="IPI %"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Prazo (dias)</span>${campo("prazo_entrega_dias", o && o.prazo_entrega_dias ? o.prazo_entrega_dias : "", 'inputmode="numeric" aria-label="Prazo em dias"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Marca</span>${campo("marca", (o && o.marca) || "", 'maxlength="60" aria-label="Marca"')}</div>
        <div class="gr-valor"><span class="gr-rotulo">Cód. no fornecedor</span>${campo("codigo_fornecedor", (o && o.codigo_fornecedor) || "", 'maxlength="60" aria-label="Código no fornecedor"')}</div>
        <div class="pt-1"><div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input gr-nao-tem" id="gr_nao_n${item.id}" ${indisponivel ? "checked" : ""}>
            <label class="custom-control-label small" for="gr_nao_n${item.id}">${servico ? "Não faz" : "Não tem"}</label></div></div>
        <div class="gr-oferta">
            <div class="gr-valor"><span class="gr-rotulo d-block">Modelo</span>${campo("modelo", (o && o.modelo) || "", 'maxlength="100" aria-label="Modelo oferecido" placeholder="Modelo"')}</div>
            <div class="gr-valor gr-largo" style="grid-column: span 2"><span class="gr-rotulo d-block">Descrição da oferta</span>${campo("descricao_oferta", (o && o.descricao_oferta) || "", 'maxlength="500" aria-label="Descrição da oferta" placeholder="O que o fornecedor oferece"')}</div>
            <div class="gr-valor"><span class="gr-rotulo d-block">Observação</span>${campo("observacao", (o && o.observacao) || "", 'maxlength="500" aria-label="Observação" placeholder="Observação"')}</div>
        </div>
    </div>`;
}

/**
 * Abre a grade de um fornecedor. `cotacao` é o GET /cotacoes_compra/:id; `aoGravar()` recarrega a tela.
 */
export function abrirGradeRespostas(cotacao, fornecedorCodigo, aoGravar) {
    const f = cotacao.fornecedores.find((x) => x.fornecedor === Number(fornecedorCodigo));
    if (!f) return;
    const casas = cotacao.regras ? cotacao.regras.decimais_unitario : 4;
    const casasQtd = cotacao.regras ? cotacao.regras.decimais_quantidade : 3;
    const r = f.resposta || {};
    const ofertas = new Map(cotacao.ofertas.filter((o) => o.fornecedor === f.fornecedor && o.tipo !== "S" && !o.sem_cadastro).map((o) => [o.produto, o]));
    const ofertasServico = new Map(cotacao.ofertas.filter((o) => o.fornecedor === f.fornecedor && o.tipo === "S" && !o.sem_cadastro).map((o) => [o.servico, o]));
    const ofertasSemCadastro = new Map(cotacao.ofertas.filter((o) => o.fornecedor === f.fornecedor && o.sem_cadastro).map((o) => [Number(o.sem_cadastro), o]));
    const servicos = cotacao.servicos || [];
    const semCadastro = (cotacao.itens_sem_cadastro || []).filter((i) => i.situacao === "A");
    const $m = janela(`Resposta de ${escapar(f.nome)}`, `Cotação ${cotacao.codigo} · digitada pelo comprador (telefone, e-mail ou PDF recebido)`);
    $m.find(".modal-body").html(`
        <div class="row">
            <div class="col-12 col-md-4"><div class="form-group"><label for="gr_contato">Quem respondeu</label>
                <input type="text" id="gr_contato" class="form-control" maxlength="80" value="${escapar(r.contato_nome || "")}"></div></div>
            <div class="col-6 col-md-4"><div class="form-group"><label for="gr_prazos">Prazos de pagamento (dias)</label>
                <input type="text" id="gr_prazos" class="form-control" maxlength="60" placeholder="30/60/90" value="${escapar(r.prazos_dias || "")}">
                <small class="text-muted">Viram as parcelas do orçamento.</small></div></div>
            <div class="col-6 col-md-4"><div class="form-group"><label for="gr_condicao">Condição (texto)</label>
                <input type="text" id="gr_condicao" class="form-control" maxlength="100" placeholder="Ex.: boleto, 5% à vista" value="${escapar(r.condicao_pagamento || "")}"></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="gr_frete">Frete</label>
                <select id="gr_frete" class="form-control"><option value="">Não informado</option>
                    <option value="C" ${r.tipo_frete === "C" ? "selected" : ""}>CIF (fornecedor paga)</option>
                    <option value="F" ${r.tipo_frete === "F" ? "selected" : ""}>FOB (nós pagamos)</option></select></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="gr_valor_frete">Valor do frete</label>
                <input type="text" id="gr_valor_frete" class="form-control text-right" inputmode="decimal" value="${r.valor_frete ? numeroTexto(r.valor_frete, 2) : ""}"></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="gr_validade">Validade da proposta</label>
                <input type="date" id="gr_validade" class="form-control" value="${escapar(r.validade_proposta || "")}"></div></div>
            <div class="col-6 col-md-3"><div class="form-group"><label for="gr_prazo_entrega">Prazo de entrega (dias)</label>
                <input type="text" id="gr_prazo_entrega" class="form-control" inputmode="numeric" value="${r.prazo_entrega_dias || ""}"></div></div>
            <div class="col-12"><div class="form-group"><label for="gr_observacao">Observação do fornecedor</label>
                <textarea id="gr_observacao" class="form-control" rows="2" maxlength="1000">${escapar(r.observacao || "")}</textarea></div></div>
            <div class="col-12"><div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="gr_recusou" ${r.situacao === "D" ? "checked" : ""}>
                <label class="custom-control-label" for="gr_recusou">O fornecedor recusou a cotação (não vai cotar nenhum item)</label></div>
                <div class="form-group ${r.situacao === "D" ? "" : "d-none"}" id="gr_motivo_grupo"><label for="gr_motivo">Motivo da recusa</label>
                <input type="text" id="gr_motivo" class="form-control" maxlength="500" value="${escapar(r.motivo_recusa || "")}"></div></div>
        </div>
        <div class="grade-respostas ${r.situacao === "D" ? "d-none" : ""}" id="gr_itens">
            <p class="small text-muted mb-1">Enter ou Tab descem para o próximo item na mesma coluna. Preço na unidade de compra do item; deixe em branco o que o fornecedor não cotou.</p>
            ${cotacao.itens.length ? `<div class="gr-linha gr-cabecalho"><div>Item</div><div>Preço unitário</div><div>Desconto/un</div><div>IPI %</div><div>Prazo (dias)</div><div>Marca</div><div>Cód. no fornecedor</div><div></div></div>
            ${cotacao.itens.map((i) => linhaItem(i, ofertas.get(i.produto), casas, casasQtd)).join("")}` : ""}
            ${servicos.length ? `<div class="gr-linha gr-cabecalho"><div>Serviço</div><div>Preço unitário</div><div>Desconto/un</div><div>Execução (dias)</div><div class="gr-obs">Observação</div><div></div></div>
            ${servicos.map((s) => linhaServico(s, ofertasServico.get(s.servico), casasQtd)).join("")}` : ""}
            ${semCadastro.length ? `<div class="gr-linha gr-cabecalho"><div>Item sem cadastro</div><div>Preço unitário</div><div>Desconto/un</div><div>IPI %</div><div>Prazo (dias)</div><div>Marca</div><div>Cód. no fornecedor</div><div></div></div>
            ${semCadastro.map((i) => linhaSemCadastro(i, ofertasSemCadastro.get(Number(i.id)), casas, casasQtd)).join("")}` : ""}
        </div>`);
    $m.find(".modal-footer").html(`
        <button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="gr_salvar"><i class="fas fa-save mr-1"></i>Salvar resposta</button>`);

    let alterado = false;
    $m.on("input change", "input, select, textarea", () => { alterado = true; });
    $m.on("change", "#gr_recusou", function () {
        $m.find("#gr_motivo_grupo").toggleClass("d-none", !this.checked);
        $m.find("#gr_itens").toggleClass("d-none", this.checked);
    });
    $m.on("change", ".gr-nao-tem", function () {
        const $l = $(this).closest(".gr-linha").toggleClass("gr-indisponivel", this.checked);
        if (this.checked) $l.find('[data-col="preco"], [data-col="desconto"]').val("");
    });
    // Enter / Tab: mesmo campo do próximo item (Shift volta); no último item o Tab segue normal
    $m.on("keydown", ".gr-campo", function (e) {
        if (e.key !== "Enter" && e.key !== "Tab") return;
        const col = $(this).data("col");
        const linhas = $m.find(".gr-linha[data-produto], .gr-linha[data-servico], .gr-linha[data-sem-cadastro]").filter((_, l) => $(l).find(`[data-col="${col}"]`).length);
        const atual = linhas.index($(this).closest(".gr-linha"));
        const destino = linhas.eq(e.shiftKey ? atual - 1 : atual + 1);
        if ((e.shiftKey && atual === 0) || !destino.length) { if (e.key === "Enter") e.preventDefault(); return; }
        e.preventDefault();
        destino.find(`[data-col="${col}"]`).trigger("focus").trigger("select");
    });
    $m.on("hide.bs.modal", (e) => {
        if (!alterado || $m.data("gravado")) return;
        if (!window.confirm("Sair sem salvar a resposta digitada?")) e.preventDefault();
    });
    $m.on("shown.bs.modal", () => $m.find('.gr-campo[data-col="preco"]').first().trigger("focus"));

    $m.on("click", "#gr_salvar", async () => {
        const erros = [];
        const recusou = $m.find("#gr_recusou").is(":checked");
        const valor = (sel, rotulo) => { const v = numeroDigitado($m.find(sel).val()); if (Number.isNaN(v)) erros.push(`${rotulo}: número inválido.`); return v === "" ? 0 : v; };
        const itens = [];
        $m.find(".gr-linha[data-produto]").each(function () {
            const $l = $(this);
            const item = cotacao.itens.find((i) => i.produto === Number($l.data("produto")));
            const ler = (col) => {
                const v = numeroDigitado($l.find(`[data-col="${col}"]`).val());
                if (Number.isNaN(v)) erros.push(`${item.descricao}: valor inválido.`);
                return v === "" || Number.isNaN(v) ? 0 : v;
            };
            const naoTem = $l.find(".gr-nao-tem").is(":checked");
            const preco = ler("preco");
            const desconto = ler("desconto");
            if (!naoTem && desconto && desconto > preco) erros.push(`${item.descricao}: o desconto não pode passar do preço.`);
            itens.push({
                produto: item.produto, disponivel: naoTem ? "N" : "S", preco, desconto, perc_ipi: ler("perc_ipi"),
                prazo_entrega_dias: Math.round(ler("prazo_entrega_dias")), marca: $l.find('[data-col="marca"]').val().trim(),
                codigo_fornecedor: $l.find('[data-col="codigo_fornecedor"]').val().trim(),
            });
        });
        const servicosResposta = [];
        $m.find(".gr-linha[data-servico]").each(function () {
            const $l = $(this);
            const s = servicos.find((x) => x.servico === Number($l.data("servico")));
            const ler = (col) => {
                const v = numeroDigitado($l.find(`[data-col="${col}"]`).val());
                if (Number.isNaN(v)) erros.push(`${s.descricao}: valor inválido.`);
                return v === "" || Number.isNaN(v) ? 0 : v;
            };
            const naoFaz = $l.find(".gr-nao-tem").is(":checked");
            const preco = Math.round(ler("preco") * 100) / 100;
            const desconto = Math.round(ler("desconto") * 100) / 100;
            if (!naoFaz && desconto && desconto >= preco) erros.push(`${s.descricao}: o desconto precisa ser menor que o preço.`);
            servicosResposta.push({
                servico: s.servico, disponivel: naoFaz ? "N" : "S", preco, desconto, prazo_entrega_dias: Math.round(ler("prazo_entrega_dias")),
                observacao: $l.find('[data-col="observacao"]').val().trim(),
            });
        });
        const semCadastroResposta = [];
        $m.find(".gr-linha[data-sem-cadastro]").each(function () {
            const $l = $(this);
            const item = semCadastro.find((x) => Number(x.id) === Number($l.data("sem-cadastro")));
            const ler = (col) => {
                if (!$l.find(`[data-col="${col}"]`).length) return 0;
                const v = numeroDigitado($l.find(`[data-col="${col}"]`).val());
                if (Number.isNaN(v)) erros.push(`${item.descricao}: valor inválido.`);
                return v === "" || Number.isNaN(v) ? 0 : v;
            };
            const texto = (col) => String($l.find(`[data-col="${col}"]`).val() || "").trim();
            const naoTem = $l.find(".gr-nao-tem").is(":checked");
            const casasItem = item.tipo === "S" ? 100 : 10 ** casas;
            const preco = Math.round(ler("preco") * casasItem) / casasItem;
            const desconto = Math.round(ler("desconto") * 100) / 100;
            if (!naoTem && desconto && desconto >= preco) erros.push(`${item.descricao}: o desconto precisa ser menor que o preço.`);
            semCadastroResposta.push({
                id: item.id, disponivel: naoTem ? "N" : "S", preco, desconto, perc_ipi: item.tipo === "S" ? 0 : ler("perc_ipi"),
                prazo_entrega_dias: Math.round(ler("prazo_entrega_dias")), marca: texto("marca"), modelo: texto("modelo"),
                descricao_oferta: texto("descricao_oferta"), codigo_fornecedor: texto("codigo_fornecedor"), observacao: texto("observacao"),
            });
        });
        const corpo = {
            itens_sem_cadastro: semCadastroResposta,
            servicos: servicosResposta,
            contato_nome: $m.find("#gr_contato").val().trim(), prazos_dias: $m.find("#gr_prazos").val().trim(),
            condicao_pagamento: $m.find("#gr_condicao").val().trim(), tipo_frete: $m.find("#gr_frete").val(),
            valor_frete: valor("#gr_valor_frete", "Valor do frete"), validade_proposta: $m.find("#gr_validade").val(),
            prazo_entrega_dias: Math.round(valor("#gr_prazo_entrega", "Prazo de entrega")), observacao: $m.find("#gr_observacao").val().trim(),
            recusou, motivo_recusa: $m.find("#gr_motivo").val().trim(), itens,
        };
        if (erros.length) {
            Swal.fire({ icon: "warning", title: "Revise a resposta", html: `<ul class="text-left mb-0">${erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` });
            return;
        }
        const resp = await api_requisicao("PUT", `/cotacoes_compra/${cotacao.codigo}/respostas/${f.fornecedor}`, corpo);
        if (!resp.ok) { await avisar(resp, "Não foi possível gravar a resposta"); return; }
        toastr["success"](resp.mensagem || "Resposta gravada.", "Sucesso");
        $m.data("gravado", true).modal("hide");
        aoGravar();
    });
}
