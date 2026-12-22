/*
 * Filtros das telas de mala direta, descritos em uma lista: cada campo da tela é o elemento #filtro_<nome>.
 *
 *   criarFiltros({ chave, campos, aoMudar })
 *     chave    nome no sessionStorage (os filtros voltam ao reabrir a tela na mesma aba)
 *     campos   [{ nome, padrao, mais, descrever, ativo, aplicar }]
 *       padrao     valor inicial, ou função que o devolve ("" quando não informado)
 *       mais       true = fica no painel "Mais filtros" e conta no selo do botão
 *       descrever  (texto, valor) => trecho do resumo ("" ou null para não aparecer)
 *       ativo      () => false quando o campo não vale para o que está escolhido (ex.: grupo na origem Pedido)
 *       aplicar    () => ajusta a tela quando o valor muda (ex.: subgrupos do grupo escolhido)
 *     aoMudar  chamado a cada mudança
 *
 *     Lista de escolha múltipla (select multiple): o valor são os códigos separados por vírgula.
 *
 *   campoDeBusca({ nome, buscar, texto, titulo, params })
 *     campo escolhido num modal de busca: #filtro_<nome> (código, escondido) e #filtro_<nome>_texto (o que aparece)
 */

const $campo = (nome) => $(`#filtro_${nome}`);
const valorPadrao = (c) => String((typeof c.padrao === "function" ? c.padrao() : c.padrao) ?? "");
const valorDe = (c) => String($campo(c.nome).val() ?? "").trim();
const vale = (c) => !c.ativo || c.ativo();

/** Texto do valor escolhido: a opção do select, o texto do campo de busca ou o que foi digitado. */
function textoDe(c) {
    const $c = $campo(c.nome);
    if ($c.is("select")) return $c.find("option:selected").toArray().map((o) => o.text.trim()).join(", ");
    const $texto = $campo(`${c.nome}_texto`);
    return $texto.length ? String($texto.val()).trim() : valorDe(c);
}

function gravar(c, valor, texto = "") {
    const $c = $campo(c.nome);
    $c.val($c.is("select[multiple]") ? String(valor).split(",").filter(Boolean) : valor).trigger("change.select2");
    $campo(`${c.nome}_texto`).val(texto);
    $(`#btnLimpar_${c.nome}`).toggleClass("d-none", !valor);
    if (c.aplicar) c.aplicar();
}

export function criarFiltros({ chave, campos, aoMudar = () => {} }) {
    const ler = () => Object.fromEntries(campos.filter(vale).map((c) => [c.nome, valorDe(c)]).filter(([, v]) => v !== ""));

    const descrever = () => campos
        .filter((c) => c.descrever && vale(c) && valorDe(c) !== "")
        .map((c) => c.descrever(textoDe(c), valorDe(c)))
        .filter(Boolean);

    const quantosMais = () => campos.filter((c) => c.mais && vale(c) && valorDe(c) !== valorPadrao(c)).length;

    function atualizar() {
        const n = quantosMais();
        $("#qtd_mais_filtros").text(n).toggleClass("d-none", !n);
        $("#resumo_filtros").text(descrever().join(" · "));
        aoMudar();
    }

    function voltarAoPadrao() {
        campos.forEach((c) => gravar(c, valorPadrao(c)));
        atualizar();
    }

    function limpar() {
        try { sessionStorage.removeItem(chave); } catch (e) { /* armazenamento indisponível */ }
        voltarAoPadrao();
    }

    function guardar() {
        const salvos = Object.fromEntries(campos.map((c) => [c.nome, { valor: valorDe(c), texto: textoDe(c) }]));
        try { sessionStorage.setItem(chave, JSON.stringify(salvos)); } catch (e) { /* armazenamento indisponível */ }
    }

    /** Valores da última pesquisa; opção que não existe mais volta ao padrão. */
    function restaurar() {
        let salvos = null;
        try { salvos = JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { salvos = null; }
        if (!salvos) return;
        campos.filter((c) => salvos[c.nome]).forEach((c) => {
            const { valor, texto } = salvos[c.nome];
            gravar(c, valor, valor ? texto : "");
            if ($campo(c.nome).is("select") && $campo(c.nome).val() === null) gravar(c, valorPadrao(c));
        });
        atualizar();
        if (quantosMais()) $("#painel_mais_filtros").removeClass("d-none");
        $("#btnMaisFiltros").attr("aria-expanded", !$("#painel_mais_filtros").hasClass("d-none"));
    }

    campos.forEach((c) => $campo(c.nome).on("input change", () => {
        if (c.aplicar) c.aplicar();
        atualizar();
    }));
    voltarAoPadrao();

    return { ler, descrever, atualizar, limpar, guardar, restaurar };
}

export function campoDeBusca({ nome, buscar, texto, titulo, params }) {
    const definir = (codigo, descricao) => {
        $campo(`${nome}_texto`).val(descricao);
        $(`#btnLimpar_${nome}`).toggleClass("d-none", !codigo);
        $campo(nome).val(codigo).trigger("change");
    };
    const abrir = () => buscar({
        titulo,
        params,
        aoSelecionar: (r) => definir(r.codigo, texto(r)),
        aoLimpar: () => definir("", ""),
        temValor: () => !!$campo(nome).val(),
    });
    $(`#btnBuscar_${nome}, #filtro_${nome}_texto`).on("click", abrir);
    $(`#btnLimpar_${nome}`).on("click", () => definir("", ""));
}
