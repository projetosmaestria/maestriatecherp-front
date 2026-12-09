import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { configBuscaFornecedor, nomeFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Listas de liberação e da fila (empresas, marcas, fornecedores, setores, centros de custo, setores e tabelas de preço
 * da fila): cartão com "Permitir todos" (quando a lista tem essa opção), botão Adicionar pela busca padrão e a tabela
 * dos escolhidos com remover. Cada lista guarda [{ codigo, nome }].
 */

const nomeEmpresa = (r) => r.nome_fantasia || r.nome_reduz || r.razao_social || "";

const BUSCAS = {
    empresas: { titulo: "Empresa", endpoint: "/empresa/", params: { situacao: "A" }, placeholder: "Código, nome, razão social ou CNPJ", ordem: { campo: "codigo", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: nomeEmpresa(r), subtitulo: r.razao_social || "" }), nome: nomeEmpresa },
    marcas: { titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }), nome: (r) => r.descricao },
    fornecedores: { ...configBuscaFornecedor({ titulo: "Fornecedor" }), nome: nomeFornecedor },
    setores: { titulo: "Setor de estoque", endpoint: "/setor/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: `cód. ${r.codigo}` }), nome: (r) => r.nome },
    centros_custo: { titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), nome: (r) => r.nome },
    tabelas_preco: { titulo: "Tabela de preço", endpoint: "/tabela_precos/", params: { ativo: "S" }, placeholder: "Descrição ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao }), nome: (r) => r.descricao },
};
BUSCAS.setores_fila = BUSCAS.setores;

const AJUDA = {
    empresas: "Pedidos, estoques e notas só destas empresas.",
    marcas: "Produtos só destas marcas.",
    fornecedores: "Produtos e pedidos de compra só destes fornecedores.",
    setores: "Estoque só destes setores.",
    centros_custo: "Contas a pagar e a receber só destes centros de custo.",
    setores_fila: "O estoque enviado pela fila soma só estes setores. Vazio: todos.",
    tabelas_preco: "A fila envia os preços só destas tabelas. Vazio: todas.",
};

export function criarLista($destino, nome, { rotulo, todos }, { itens = [], permitirTodos = "S", semEmpresas = "S" } = {}) {
    let lista = itens.map((i) => ({ codigo: Number(i.codigo), nome: i.nome || "", existe: i.existe !== false }));
    const $c = $(`<div class="col-lg-6 mb-3"><div class="card h-100 mb-0 border" data-lista="${nome}">
        <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
            <h3 class="card-title h6 mb-0 mr-auto">${escapar(rotulo)} <span class="badge badge-light border qtd"></span></h3>
            ${todos ? `<div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input todos" id="todos_${nome}" ${permitirTodos === "S" ? "checked" : ""}>
                <label class="custom-control-label" for="todos_${nome}">Permitir todos</label></div>` : ""}
        </div>
        <div class="card-body p-2">
            <p class="small text-muted mb-2">${escapar(AJUDA[nome] || "")}</p>
            ${nome === "empresas" ? `<div class="custom-control custom-checkbox mb-2 sem-empresas-grupo"><input type="checkbox" class="custom-control-input sem-empresas" id="sem_empresas" ${semEmpresas === "S" ? "checked" : ""}>
                <label class="custom-control-label" for="sem_empresas">Permitir também registros sem empresa</label></div>` : ""}
            <div class="corpo-lista"></div>
            <button type="button" class="btn btn-sm btn-outline-primary mt-2 acao-edicao adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button>
        </div></div></div>`);
    $destino.append($c);

    const temTodos = () => todos && $c.find(".todos").prop("checked");
    const desenhar = () => {
        $c.find(".qtd").text(temTodos() ? "todos" : lista.length);
        $c.find(".corpo-lista, .adicionar, .sem-empresas-grupo").toggleClass("d-none", !!temTodos());
        $c.find(".corpo-lista").html(lista.length
            ? `<ul class="list-group list-group-flush border rounded">${lista.map((i) => `<li class="list-group-item d-flex align-items-center py-1 px-2">
                <span class="grid-numero mr-2">${escapar(i.codigo)}</span><span class="mr-auto">${escapar(i.nome)}${i.existe ? "" : ' <span class="badge badge-danger">não encontrado</span>'}</span>
                <button type="button" class="btn btn-sm btn-link text-danger acao-edicao remover" data-codigo="${i.codigo}" title="Remover ${escapar(i.nome)}"><i class="fas fa-times"></i></button></li>`).join("")}</ul>`
            : `<div class="text-muted small border rounded p-2 text-center">${todos ? "Nenhum escolhido: o token não vê nenhum registro." : "Nenhum escolhido."}</div>`);
        $c.trigger("lista:mudou");
    };
    $c.on("change", ".todos", desenhar);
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

    return {
        nome, $c,
        codigos: () => lista.map((i) => i.codigo),
        todos: () => (temTodos() ? "S" : "N"),
        semEmpresas: () => ($c.find(".sem-empresas").prop("checked") ? "S" : "N"),
        resumo: () => (temTodos() ? 0 : lista.length),
    };
}
