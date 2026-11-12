import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, escapar, tabela } from "../../../helpers/acoes_registro.js";

/*
 * "Ajustar estrutura" (o AjustarMascaraParaPadraoSistema do desktop): mostra antes o que vai mudar (código no padrão,
 * nível e classificação pai tirados do código) e o que precisa de ajuste à mão; só aplica com a confirmação.
 */

const MAX_LINHAS = 300;

function desenharPlano(p) {
    const mudancas = tabela([["Nº"], ["Nome"], ["Código atual"], ["Fica"], ["O que muda"]],
        p.mudancas.slice(0, MAX_LINHAS).map((m) => `<tr><td>${m.id}</td><td>${escapar(m.nome)}</td><td><code>${escapar(m.de)}</code></td>
            <td><code>${escapar(m.para)}</code></td><td class="small">${escapar(m.motivos.join(", "))}</td></tr>`),
        "Nada a ajustar: os códigos, os níveis e as classificações pai já estão corretos.");
    const conflitos = [...p.conflitos, ...p.sem_pai];
    return `
        <p class="mb-2">O ajuste deixa os códigos no padrão <code>00.00.000.000.0000.0000.0000.0000</code> (só completa ou tira zeros à esquerda)
            e grava o nível e a classificação pai conforme o código. Os produtos continuam nas mesmas classificações.</p>
        <h6 class="mt-3">${p.mudancas.length} classificação(ões) a corrigir</h6>
        ${mudancas}
        ${p.mudancas.length > MAX_LINHAS ? `<p class="small text-muted">Mostrando ${MAX_LINHAS} de ${p.mudancas.length}.</p>` : ""}
        ${conflitos.length ? `<h6 class="mt-3 text-warning">${conflitos.length} para ajustar à mão (ficam como estão)</h6>
            <ul class="small mb-0">${conflitos.map((c) => `<li><code>${escapar(c.codigo)}</code> ${escapar(c.nome)}: ${escapar(c.motivo)}</li>`).join("")}</ul>` : ""}`;
}

/** Abre a prévia; aoConcluir() roda depois de aplicar. */
export async function abrirAjuste(aoConcluir) {
    const $m = janela("Ajustar estrutura", "Padroniza os códigos e corrige nível e classificação pai");
    const r = await api_requisicao("GET", "/classificacao_produto/ajuste");
    if (!r.ok) { $m.modal("hide"); return avisarErroApi(r, "Não foi possível preparar o ajuste"); }
    $m.find(".modal-body").html(desenharPlano(r.dados));
    if (!r.dados.mudancas.length) return;
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_aplicar_ajuste"><i class="fas fa-wrench mr-1"></i> Aplicar o ajuste</button>');
    $m.on("click", "#btn_aplicar_ajuste", async function () {
        $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Ajustando...');
        const a = await api_requisicao("POST", "/classificacao_produto/ajuste");
        $m.modal("hide");
        if (!a.ok) return avisarErroApi(a, "Não foi possível ajustar a estrutura");
        toastr["success"](a.dados.message, "Sucesso");
        aoConcluir();
    });
}
