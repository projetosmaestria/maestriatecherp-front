import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { escapar, qtd, base, janela } from "../../../helpers/acoes_registro.js";
import { avisarErro } from "../../assembly_batch/utils/acoes.js";
import { negado } from "./lote.js";

/*
 * Necessidades de montagem > "Criar Montagem" (desktop NecProducao.pas): os itens marcados de um pedido viram os
 * componentes de um produto montado, num lote novo em aberto. O pedido só muda quando o lote é finalizado.
 *   GET  /necessidade_montagem/criar_montagem?itens=   confere os itens e sugere o último produto usado
 *   POST /necessidade_montagem/criar_montagem          abre o lote (063.02)
 */

const numeroDe = (v) => Number(String(v ?? "").trim().replace(",", ".")) || 0;

/** chaves: ["pedido:sequencia"]; setores: os liberados; setor: o do filtro da tela; aoCriar(codigo) depois de gravar. */
export async function criarMontagem(chaves, { setores = [], setor = "", aoCriar } = {}) {
    if (negado("gerar")) return;
    if (!chaves.length) {
        Swal.fire({ icon: "info", title: "Nenhum item marcado", text: "Marque na grid os itens do pedido que formam o produto montado.", confirmButtonColor: "#375265" });
        return;
    }
    const r = await api_requisicao("GET", `/necessidade_montagem/criar_montagem?itens=${encodeURIComponent(chaves.join(","))}`);
    if (!r.ok) { avisarErro(r, "Não foi possível criar a montagem"); return; }

    const d = r.dados;
    let produto = d.ultimo_produto;
    const setorInicial = Number(setor) || d.setor;
    const $m = janela("Criar Montagem", `Pedido ${escapar(d.pedido)}${d.cliente_nome ? ` · ${escapar(d.cliente_nome)}` : ""}`, "modal-lg");
    $m.find(".modal-body").html(`
        <p class="mb-2">Os itens abaixo viram os componentes de um produto montado. O pedido só muda quando o lote for finalizado: eles saem e o produto montado entra no lugar, com o mesmo valor.</p>
        <div class="mb-3">${d.itens.map((i) => `<div class="d-flex justify-content-between border-bottom py-1" style="gap:.75rem">
            <span><span class="grid-subtitulo">Item ${escapar(i.sequencia)}</span><br>${escapar(i.produto)} - ${escapar(i.descricao)}</span>
            <b class="text-nowrap">${qtd(i.quantidade, 4)} ${escapar(i.unidade)}</b></div>`).join("")}</div>
        <div class="form-row">
            <div class="form-group col-12">
                <label class="obrigatorio" for="cm_produto">Produto montado</label>
                <div class="input-group">
                    <span id="cm_produto" class="form-control text-truncate" tabindex="0" role="button"></span>
                    <div class="input-group-append"><button type="button" class="btn btn-default" id="cm_buscar" title="Escolher o produto montado"><i class="fa fa-search"></i></button></div>
                </div>
                <div class="campo-alerta text-danger small d-none" id="cm_produto_alerta">Escolha o produto montado.</div>
                <div class="ajuda" id="cm_produto_ajuda"></div>
            </div>
            <div class="form-group col-5 col-md-4">
                <label class="obrigatorio" for="cm_quantidade">Quantidade</label>
                <input type="text" class="form-control text-right" id="cm_quantidade" inputmode="decimal" autocomplete="off" value="1">
                <div class="campo-alerta text-danger small d-none" id="cm_quantidade_alerta">Informe a quantidade.</div>
            </div>
            <div class="form-group col-7 col-md-8">
                <label class="obrigatorio" for="cm_setor">Setor de origem</label>
                <select class="form-control" id="cm_setor"><option value="">Escolha o setor</option>${setores.map((s) => `<option value="${escapar(s.codigo)}" ${Number(s.codigo) === Number(setorInicial) ? "selected" : ""}>${escapar(s.nome)}</option>`).join("")}</select>
                <div class="campo-alerta text-danger small d-none" id="cm_setor_alerta">Escolha o setor.</div>
            </div>
            <div class="form-group col-12 mb-0">
                <label for="cm_observacao">Observação</label>
                <input type="text" class="form-control" id="cm_observacao" maxlength="255" autocomplete="off">
            </div>
        </div>`);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn btn-primary" id="cm_criar"><i class="fas fa-cubes mr-1"></i>Abrir o lote</button>`);

    const mostrarProduto = (sugerido = false) => {
        $m.find("#cm_produto").html(produto ? escapar(`${produto.codigo} - ${produto.descricao}`) : '<span class="text-muted">Escolher o produto</span>');
        $m.find("#cm_produto_ajuda").text(produto && sugerido ? "Sugerido: o último usado em Criar Montagem." : "");
        if (produto) $m.find("#cm_produto_alerta").addClass("d-none");
    };
    mostrarProduto(true);

    const buscar = () => buscarProduto({ titulo: "Produto montado", aoSelecionar: (p) => { produto = p; mostrarProduto(); } });
    $m.on("click", "#cm_buscar, #cm_produto", buscar);
    $m.on("keydown", "#cm_produto", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); buscar(); } });

    $m.on("click", "#cm_criar", async function () {
        const quantidade = numeroDe($m.find("#cm_quantidade").val());
        const setorLote = $m.find("#cm_setor").val();
        const faltas = [["#cm_produto", !produto], ["#cm_quantidade", !(quantidade > 0)], ["#cm_setor", !setorLote]];
        faltas.forEach(([campo, falta]) => $m.find(`${campo}_alerta`).toggleClass("d-none", !falta));
        const primeira = faltas.find(([, falta]) => falta);
        if (primeira) { $m.find(primeira[0]).trigger("focus"); return; }
        const $botao = $(this).prop("disabled", true);
        const g = await api_requisicao("POST", "/necessidade_montagem/criar_montagem", {
            itens: chaves, produto: produto.codigo, quantidade, setor: Number(setorLote), observacao: $m.find("#cm_observacao").val().trim(),
        });
        $botao.prop("disabled", false);
        if (!g.ok) { avisarErro(g, "O lote não foi aberto"); return; }
        $m.modal("hide");
        if (aoCriar) aoCriar(g.dados.codigo);
        const c = await Swal.fire({
            icon: "success", title: "Montagem criada", text: g.dados.message,
            showCancelButton: true, confirmButtonText: "Abrir o lote", cancelButtonText: "Continuar aqui", confirmButtonColor: "#375265",
        });
        if (c.isConfirmed) location.href = `${base()}/purchase/assembly_batch/view/${encodeURIComponent(g.dados.codigo)}`;
    });
}
