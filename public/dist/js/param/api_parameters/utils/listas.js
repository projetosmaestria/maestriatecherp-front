import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Listas da fila de integração (setores de estoque e tabelas de preço): cartão com o botão Adicionar pela busca padrão
 * e a tabela dos escolhidos com remover. Cada lista guarda [{ codigo, nome }]. As listas de liberação antigas
 * (empresas, marcas, fornecedores, setores, centros de custo) saíram da tela: o token de integração segue as
 * permissões e as filiais do usuário de integração.
 */

const BUSCAS = {
    setores_fila: { titulo: "Setor de estoque", endpoint: "/setor/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: `cód. ${r.codigo}` }), nome: (r) => r.nome },
    tabelas_preco: { titulo: "Tabela de preço", endpoint: "/tabela_precos/", params: { ativo: "S" }, placeholder: "Descrição ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }), nome: (r) => r.descricao },
};

const AJUDA = {
    setores_fila: "O estoque enviado pela fila soma só estes setores. Vazio: todos.",
    tabelas_preco: "A fila envia os preços só destas tabelas. Vazio: todas.",
};

export function criarLista($destino, nome, { rotulo }, { itens = [] } = {}) {
    let lista = itens.map((i) => ({ codigo: Number(i.codigo), nome: i.nome || "", existe: i.existe !== false }));
    const $c = $(`<div class="col-lg-6 mb-3"><div class="card h-100 mb-0 border" data-lista="${nome}">
        <div class="card-header"><h3 class="card-title h6 mb-0">${escapar(rotulo)} <span class="badge badge-light border qtd"></span></h3></div>
        <div class="card-body p-2">
            <p class="ajuda mb-2">${escapar(AJUDA[nome] || "")}</p>
            <div class="corpo-lista"></div>
            <button type="button" class="btn btn-sm btn-outline-primary mt-2 acao-edicao adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button>
        </div></div></div>`);
    $destino.append($c);

    const desenhar = () => {
        $c.find(".qtd").text(lista.length || "todos");
        $c.find(".corpo-lista").html(lista.length
            ? `<ul class="list-group list-group-flush border rounded">${lista.map((i) => `<li class="list-group-item d-flex align-items-center py-1 px-2">
                <span class="grid-numero mr-2">${escapar(i.codigo)}</span><span class="mr-auto">${escapar(i.nome)}${i.existe ? "" : ' <span class="badge badge-danger">não encontrado</span>'}</span>
                <button type="button" class="btn btn-sm btn-link text-danger acao-edicao remover" data-codigo="${i.codigo}" title="Remover ${escapar(i.nome)}"><i class="fas fa-times"></i></button></li>`).join("")}</ul>`
            : '<div class="text-muted small border rounded p-2 text-center">Nenhum escolhido.</div>');
        $c.trigger("lista:mudou");
    };
    $c.on("click", ".remover", function () {
        const codigo = Number($(this).data("codigo"));
        lista = lista.filter((i) => i.codigo !== codigo);
        desenhar();
    });
    $c.on("click", ".adicionar", () => {
        const cfg = BUSCAS[nome];
        abrirBusca({
            ...cfg,
            aoSelecionar: (r) => {
                const codigo = Number(r.codigo);
                if (lista.some((i) => i.codigo === codigo)) { toastr["info"](`${codigo} já está na lista.`); return; }
                lista.push({ codigo, nome: cfg.nome(r), existe: true });
                desenhar();
            },
        });
    });
    desenhar();

    return { nome, $c, codigos: () => lista.map((i) => i.codigo) };
}
