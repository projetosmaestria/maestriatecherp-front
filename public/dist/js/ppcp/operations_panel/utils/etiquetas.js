import { escapar, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { abrirGeracaoEtiquetas } from "../../../helpers/etiquetas.js";

/*
 * Etiquetas das entradas e dos apontamentos da operação, com um modelo de Parâmetros > Configurações de etiquetas
 * (origens ENTRADA e APONTAMENTO; 400.08, conferida de novo na API). Com um registro só, abre direto a geração; com mais
 * de um, uma janela para marcar quais imprimir. A etiqueta da própria operação continua em "Imprimir etiqueta".
 */

const TIPOS = {
    ENTRADA: { chave: "entradas", titulo: "Etiquetas das entradas", nenhum: "Esta operação ainda não tem entrada apontada." },
    APONTAMENTO: { chave: "apontamentos", titulo: "Etiquetas dos apontamentos", nenhum: "Esta operação ainda não tem apontamento." },
};

const quando = (data, hora) => [String(data || "").slice(0, 10).split("-").reverse().join("/"), String(hora || "").slice(0, 5)].filter(Boolean).join(" ");
const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });

function textoRegistro(origem, r) {
    if (origem === "ENTRADA") {
        return { titulo: `${quando(r.data, r.hora) || "Sem data"} · quantidade ${qtd(r.quantidade)}`, detalhes: [r.fornecedor, r.usuario, r.cod_barras_entrada ? `Cód. ${r.cod_barras_entrada}` : ""] };
    }
    const fim = r.em_andamento ? "em andamento" : quando(r.data_fim, r.hora_fim) || "—";
    return {
        titulo: `${quando(r.data_inicio, r.hora_inicio) || "Sem data"} → ${fim}`,
        detalhes: [`${qtd(r.produzido)} produzido`, Number(r.perdido) ? `${qtd(r.perdido)} perdido` : "", r.fornecedor, r.usuario, r.cod_barras_apontamento ? `Cód. ${r.cod_barras_apontamento}` : ""],
    };
}

/** op: a operação da linha; subtitulo: HTML já escapado (OP, sequência e operação). */
export async function etiquetasDaOperacao(op, origem, subtitulo) {
    const tipo = TIPOS[origem];
    const $m = janela(tipo.titulo, subtitulo, "modal-lg");
    let registros;
    try {
        const d = await consultar(`/operacoes/painel/${encodeURIComponent(op.id)}/resumo`);
        registros = ((d && d.data) || d || {})[tipo.chave] || [];
    } catch (r) {
        return falhou($m, r);
    }
    if (!registros.length) return $m.find(".modal-body").html(`<p class="text-muted mb-0">${tipo.nenhum}</p>`);

    // A geração abre outra janela: só depois de esta fechar, para a rolagem e o foco ficarem certos
    const gerar = (ids) => $m.one("hidden.bs.modal", () => abrirGeracaoEtiquetas({ origem, ids })).modal("hide");
    if (registros.length === 1) {
        if ($m.hasClass("show") && !$m.data("bs.modal")._isTransitioning) return gerar([registros[0].id]);
        return $m.one("shown.bs.modal", () => gerar([registros[0].id]));
    }

    $m.find(".modal-body").html(`
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="etq_op_todos" checked>
            <label class="custom-control-label" for="etq_op_todos"><strong>Marcar todos (${registros.length})</strong></label>
        </div>
        ${registros.map((r, i) => {
            const t = textoRegistro(origem, r);
            return `
            <div class="custom-control custom-checkbox border-top py-2">
                <input type="checkbox" class="custom-control-input etq-op-item" id="etq_op_${i}" value="${escapar(r.id)}" checked>
                <label class="custom-control-label d-block" for="etq_op_${i}">
                    <span class="grid-numero">${escapar(t.titulo)}</span>
                    <span class="grid-subtitulo d-block">${t.detalhes.filter(Boolean).map(escapar).join(" · ")}</span>
                </label>
            </div>`;
        }).join("")}`);
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="btnEtqOperacao"></button>');
    const atualizar = () => {
        const n = $m.find(".etq-op-item:checked").length;
        $m.find("#btnEtqOperacao").prop("disabled", !n).html(`<i class="fas fa-tags mr-1"></i> Continuar (${n})`);
        $m.find("#etq_op_todos").prop("checked", n === registros.length).prop("indeterminate", n > 0 && n < registros.length);
    };
    $m.on("change", "#etq_op_todos", function () { $m.find(".etq-op-item").prop("checked", $(this).is(":checked")); atualizar(); });
    $m.on("change", ".etq-op-item", atualizar);
    $m.on("click", "#btnEtqOperacao", () => gerar($m.find(".etq-op-item:checked").map((_, el) => el.value).get()));
    atualizar();
}
