/*
 * Layout da importação da planilha de holerites do SAX desktop (PlanilhaVencDesc.pas), escolhido pela descrição
 * do sistema em maiúsculas: o UpperCase do Delphi só troca a-z, então "Domínio" (com acento) não é reconhecido.
 * A API usa a mesma regra (services/financeiro/sistema_folha.js) e devolve o campo "layout".
 */
export const LAYOUTS = { dominio: "Domínio", pholha: "Pholha", questor: "Questor" };

/** Chave do layout para a descrição digitada, ou null. */
export function layoutDe(descricao) {
    const chave = String(descricao ?? "").trim().replace(/[a-z]/g, (c) => c.toUpperCase()).toLowerCase();
    return LAYOUTS[chave] ? chave : null;
}

/** Selo do layout para a grid e o formulário. */
export function seloLayout(layout) {
    return LAYOUTS[layout]
        ? `<span class="badge badge-success"><i class="fas fa-file-import mr-1" aria-hidden="true"></i>${LAYOUTS[layout]}</span>`
        : '<span class="badge badge-light border">Sem layout</span>';
}
