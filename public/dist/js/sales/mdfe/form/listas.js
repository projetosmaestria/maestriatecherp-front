import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Listas do cadastro de MDF-e (condutores, CIOT, seguros, documentos, percurso e cidades da carga fracionada): cada uma
 * guarda os itens e desenha uma tabela simples (ou etiquetas) com o botão de remover. aoMudar avisa a tela (totais,
 * "alterações não salvas").
 *
 *   const lista = criarLista({ container, colunas: [{ titulo, valor: (item) => html }], vazio, aoMudar, chave })
 *   lista.itens() / lista.definir(itens) / lista.adicionar(item) -> false se a chave já existe / lista.remover(indice)
 *   criarEtiquetas({ container, texto, vazio, aoMudar, chave })   o mesmo, desenhado como etiquetas em linha
 */

function base({ desenhar, aoMudar = () => {}, chave = null }) {
    let itens = [];
    const api = {
        itens: () => itens.slice(),
        definir(novos) {
            itens = (novos || []).slice();
            desenhar(itens);
        },
        adicionar(item) {
            if (chave && itens.some((x) => chave(x) === chave(item))) return false;
            itens.push(item);
            desenhar(itens);
            aoMudar();
            return true;
        },
        remover(indice) {
            itens.splice(indice, 1);
            desenhar(itens);
            aoMudar();
        },
    };
    return api;
}

export function criarLista({ container, colunas, vazio, aoMudar, chave, somenteLeitura = () => false }) {
    let api = null;
    const desenhar = (itens) => {
        const $c = $(container);
        if (!itens.length) {
            $c.html(`<p class="text-muted small mx-3 mb-3">${escapar(vazio)}</p>`);
            return;
        }
        const remover = !somenteLeitura();
        $c.html(`<div class="table-responsive"><table class="table table-sm mb-0">
            <thead><tr>${colunas.map((col) => `<th${col.classe ? ` class="${col.classe}"` : ""}>${escapar(col.titulo)}</th>`).join("")}${remover ? '<th class="text-right" aria-label="Ações"></th>' : ""}</tr></thead>
            <tbody>${itens.map((item, i) => `<tr>${colunas.map((col) => `<td${col.classe ? ` class="${col.classe}"` : ""}>${col.valor(item)}</td>`).join("")}
                ${remover ? `<td class="text-right text-nowrap"><button type="button" class="btn btn-link btn-sm text-danger p-0" data-remover="${i}" aria-label="Remover"><i class="fas fa-trash-alt"></i></button></td>` : ""}</tr>`).join("")}</tbody>
        </table></div>`);
    };
    api = base({ desenhar, aoMudar, chave });
    $(container).on("click", "[data-remover]", function () {
        api.remover(Number($(this).data("remover")));
    });
    desenhar([]);
    return api;
}

export function criarEtiquetas({ container, texto, vazio, aoMudar, chave }) {
    let api = null;
    const desenhar = (itens) => {
        $(container).html(itens.length
            ? itens.map((item, i) => `<span class="badge badge-light border mr-1 mb-1 p-2">${i + 1}. ${escapar(texto(item))}
                <button type="button" class="btn btn-link btn-sm p-0 ml-1 text-danger" data-remover="${i}" aria-label="Remover ${escapar(texto(item))}"><i class="fas fa-times"></i></button></span>`).join("")
            : `<small class="text-muted">${escapar(vazio)}</small>`);
    };
    api = base({ desenhar, aoMudar, chave });
    $(container).on("click", "[data-remover]", function () {
        api.remover(Number($(this).data("remover")));
    });
    desenhar([]);
    return api;
}
