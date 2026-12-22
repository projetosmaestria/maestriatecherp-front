import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, qtd, janela } from "../../../helpers/acoes_registro.js";
import { avisarRecusa } from "./acoes.js";

/*
 * Janela "Gerar OP de retrabalho" (1048.06), a mesma na listagem, na prévia e na tela do registro: mostra a engenharia do
 * produto do retrabalho (GET /retrabalho/:id/engenharia) e a OP sai só do item escolhido: o próprio produto (já marcado)
 * ou um subproduto de qualquer nível. Item sem estrutura ou sem roteiro aparece com o motivo e não pode ser escolhido.
 */

/** Aviso da OP de retrabalho recusada: o motivo (ex.: produto sem roteiro ou sem estrutura) e o que fazer. */
function avisarRecusaOp(r) {
    const motivos = (r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : []).filter((t) => typeof t === "string" && t);
    if (r.status !== 422 || !motivos.length) return avisarRecusa(r, "Não foi possível gerar a OP de retrabalho");
    return Swal.fire({
        icon: "warning", title: "A OP de retrabalho não pode ser criada",
        html: `<p class="mb-2 text-left">${motivos.length > 1 ? "Motivos:" : "Motivo:"}</p><ul class="text-left mb-0">${motivos.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`,
        confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
    });
}

const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function linhaItem(i, marcado) {
    const un = escapar(i.unidade || "");
    const quantidade = i.nivel ? `${qtd(i.quantidade_total, 7)} ${un} por unidade do produto` : "Produto do retrabalho";
    return `
        <label class="rt-eng-item${i.pode_op ? "" : " rt-eng-indisponivel"}" data-indice="${i.indice}" style="--nivel:${Math.min(i.nivel, 10)}">
            <input type="radio" name="rt_item_op" value="${i.indice}" ${i.pode_op ? "" : "disabled"} ${marcado ? "checked" : ""}>
            <span class="rt-eng-texto"><span class="grid-titulo">${escapar(i.descricao)}</span>
                <span class="grid-subtitulo d-block">Cód. ${escapar(i.produto)} · ${quantidade}</span></span>
            ${i.motivo ? `<span class="badge badge-secondary">${escapar(i.motivo)}</span>` : ""}
        </label>`;
}

/** Mostra os itens que batem com a busca e os itens acima deles, para não perder o caminho na árvore. */
function filtrar($m, itens, busca) {
    const t = semAcento(busca).trim();
    const visiveis = new Set();
    itens.forEach((i) => {
        if (t && !semAcento(`${i.produto} ${i.descricao}`).includes(t)) return;
        for (let x = i; x; x = x.pai === null ? null : itens[x.pai]) visiveis.add(x.indice);
    });
    $m.find(".rt-eng-item").each(function () { $(this).toggleClass("d-none", !visiveis.has(Number(this.dataset.indice))); });
    $m.find("#rt_eng_vazio").toggleClass("d-none", visiveis.size > 0);
}

function corpo(r, d, inicial) {
    const subprodutos = d.itens.length - 1;
    return `
        <p class="mb-2">Escolha de qual item é a OP: o produto inteiro ou só um subproduto dele. A OP segue o roteiro e a estrutura do item escolhido, no lote <b>RET-${escapar(r.codigo)}</b>, e o material e as horas dela entram no custo do retrabalho.${r.situacao === "A" ? " O retrabalho passa a <b>Em produção</b>." : ""}</p>
        ${subprodutos > 0 ? `<div class="campo-busca-icone mb-2"><i class="fas fa-search"></i>
            <input type="search" id="rt_eng_busca" class="form-control" autocomplete="off" placeholder="Código ou descrição do subproduto" aria-label="Buscar na engenharia"></div>` : ""}
        <div class="rt-engenharia" role="radiogroup" aria-label="Engenharia do produto">
            ${d.itens.map((i) => linhaItem(i, i === inicial)).join("")}
            <p id="rt_eng_vazio" class="text-muted p-3 mb-0 d-none">Nenhum item da engenharia com essa busca.</p>
        </div>
        ${d.truncado ? '<div class="ajuda small text-muted mt-1">A engenharia é muito grande: só uma parte aparece aqui.</div>' : ""}
        ${d.itens.some((i) => !i.pode_op) ? '<div class="ajuda small text-muted mt-1">Só pode ter OP o item ativo com estrutura (Cadastros > Produtos > Estrutura) e roteiro de produção (PPCP > Cadastros > Roteiros de produção).</div>' : ""}
        <div class="form-row mt-3">
            <div class="col-sm-4 form-group mb-0"><label for="rt_qtd_op">Quantidade <span id="rt_un_op"></span></label>
                <input type="number" id="rt_qtd_op" class="form-control" min="0.001" step="any" value="1" inputmode="decimal"></div>
            <div class="col-sm-8 form-group mb-0 d-flex align-items-end"><div id="rt_item_escolhido" class="small mb-2" aria-live="polite"></div></div>
        </div>`;
}

/** Abre a janela e gera a OP de retrabalho do item escolhido. Devolve o código da OP gerada ou 0. */
export async function gerarOp(codigo) {
    const [r0, e] = await Promise.all([api_requisicao("GET", `/retrabalho/${codigo}`), api_requisicao("GET", `/retrabalho/${codigo}/engenharia`)]);
    if (!r0.ok) { avisarErroApi(r0, "Retrabalho não disponível"); return 0; }
    const r = r0.dados;
    if (r.op_retrabalho) { toastr["info"](`O retrabalho ${codigo} já tem a OP de retrabalho ${r.op_retrabalho}.`); return 0; }
    if (!r.produto) {
        Swal.fire({ icon: "info", title: "Escolha o produto antes", text: "A OP de retrabalho é do produto do retrabalho ou de um subproduto dele. Altere o retrabalho, escolha o item do pedido (ou a OP original) e gere a OP de novo.", confirmButtonText: "Entendi" });
        return 0;
    }
    if (!e.ok) { avisarErroApi(e, "Não foi possível carregar a engenharia do produto"); return 0; }
    const d = e.dados;
    // Nenhum item pode ter OP: o motivo do produto principal, com o caminho do cadastro
    if (!d.itens.some((i) => i.pode_op)) {
        const v = await api_requisicao("POST", `/retrabalho/${codigo}/gerar_op`, { verificar: true });
        if (!v.ok) { avisarRecusaOp(v); return 0; }
    }

    return new Promise((concluir) => {
        const inicial = d.itens[0].pode_op ? d.itens[0] : null;
        const $m = janela("Gerar OP de retrabalho", `Retrabalho ${escapar(codigo)} · ${escapar(`${r.produto} - ${r.produto_descricao || ""}`)}`, "modal-lg");
        let gerada = 0;
        $m.find(".modal-body").html(corpo(r, d, inicial));
        $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Voltar</button>
            <button type="button" class="btn btn-primary" id="rt_confirmar_op"><i class="fas fa-industry mr-1"></i> Gerar OP</button>`);
        const $gerar = $m.find("#rt_confirmar_op");
        const escolhido = () => d.itens[Number($m.find('input[name="rt_item_op"]:checked').val() ?? -1)] || null;
        const atualizar = () => {
            const i = escolhido();
            $m.find(".rt-eng-item").removeClass("rt-eng-marcado");
            if (i) $m.find(`.rt-eng-item[data-indice="${i.indice}"]`).addClass("rt-eng-marcado");
            $m.find("#rt_un_op").text(i && i.unidade ? `(${i.unidade})` : "");
            $m.find("#rt_item_escolhido").html(i
                ? `A OP será ${i.nivel ? "só do subproduto" : "do produto"} <b>${escapar(`${i.produto} - ${i.descricao}`)}</b>.`
                : "Escolha na lista o item da OP.");
            $gerar.prop("disabled", !i);
        };
        atualizar();
        $m.on("change", 'input[name="rt_item_op"]', atualizar);
        $m.on("input", "#rt_eng_busca", function () { filtrar($m, d.itens, this.value); });
        $gerar.on("click", async () => {
            const i = escolhido();
            if (!i) return;
            const quantidade = Number(String($m.find("#rt_qtd_op").val()).replace(",", "."));
            if (!(quantidade > 0)) { toastr["warning"]("Informe uma quantidade maior que zero."); $m.find("#rt_qtd_op").trigger("focus"); return; }
            $gerar.prop("disabled", true);
            const g = await api_requisicao("POST", `/retrabalho/${codigo}/gerar_op`, { produto: i.produto, quantidade });
            $gerar.prop("disabled", false);
            if (!g.ok) { avisarRecusaOp(g); return; } // a janela continua aberta para escolher outro item
            gerada = g.dados.op_retrabalho;
            toastr["success"](g.dados.message, "Sucesso");
            $m.modal("hide");
        });
        $m.on("hidden.bs.modal", () => concluir(gerada));
    });
}
