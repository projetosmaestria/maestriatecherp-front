import { escapar } from "../utils/listagem.js";

/*
 * Mapa comparativo da cotação (item × fornecedor), desenhado com o `mapa` de GET /cotacoes_compra/:id: preço líquido
 * por unidade (desconto e IPI), total do item, prazo e marca; o menor preço destacado e o vencedor escolhido. No
 * computador é uma matriz; no celular, um cartão por item. Produtos e serviços ficam em blocos separados ("Serviços" abaixo,
 * com o prazo de execução); os rádios levam data-tipo (P/S) e data-codigo (produto ou serviço) para a tela gravar.
 */

const ehServico = (i) => i.tipo === "S";
const codigoItem = (i) => (ehServico(i) ? i.servico : i.produto);
const nomeRadio = (prefixo, i) => `${prefixo}_${ehServico(i) ? "s" : "p"}${codigoItem(i)}`;
const dadosItem = (i) => `data-tipo="${ehServico(i) ? "S" : "P"}" data-codigo="${codigoItem(i)}"`;

const moeda = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casas) });
const qtd = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const FRETES = { C: "CIF", F: "FOB" };

function detalheOferta(o, servico = false) {
    if (servico) return [o.desconto ? `desc. ${moeda(o.desconto)}` : "", o.prazo_entrega_dias ? `execução em ${o.prazo_entrega_dias} dias` : ""].filter(Boolean).join(" · ");
    return [o.perc_ipi ? `IPI ${qtd(o.perc_ipi, 2)}%` : "", o.desconto ? `desc. ${moeda(o.desconto)}` : "", o.prazo_entrega_dias ? `${o.prazo_entrega_dias} dias` : "", o.marca ? escapar(o.marca) : ""]
        .filter(Boolean).join(" · ");
}

function celula(item, f, o, { editavel, casas }) {
    if (!o || (!o.cotado && !o.indisponivel)) return '<td class="mc-oferta text-muted small">sem preço</td>';
    if (o.indisponivel) return `<td class="mc-oferta text-muted small">${ehServico(item) ? "não faz" : "não tem"}</td>`;
    const classes = ["mc-oferta", o.menor ? "mc-menor" : "", o.vencedor ? "mc-vencedor" : ""].filter(Boolean).join(" ");
    const radio = editavel
        ? `<input type="radio" name="${nomeRadio("venc", item)}" class="mt-1 mc-radio" ${dadosItem(item)} data-fornecedor="${f.fornecedor}" ${o.vencedor ? "checked" : ""} aria-label="Escolher ${escapar(f.nome)} para ${escapar(item.descricao)}">`
        : (o.vencedor ? '<i class="fas fa-check-circle text-primary mt-1" title="Escolhido"></i>' : "");
    const detalhe = detalheOferta(o, ehServico(item));
    return `<td class="${classes}"><label class="mc-escolha">${radio}<span>
        <span class="mc-preco">${moeda(o.custo, ehServico(item) ? 2 : casas)}</span>${o.menor ? ' <span class="badge badge-success">menor</span>' : ""}
        <div class="grid-subtitulo">total ${moeda(o.total)}</div>
        ${detalhe ? `<div class="grid-subtitulo">${detalhe}</div>` : ""}</span></label></td>`;
}

function rodapeFornecedor(f, resumo) {
    const r = f.resposta || {};
    const partes = [
        r.prazos_dias ? `pagto ${escapar(r.prazos_dias)} dias` : (r.condicao_pagamento ? escapar(r.condicao_pagamento) : ""),
        r.tipo_frete ? `frete ${FRETES[r.tipo_frete] || ""}${r.valor_frete ? ` ${moeda(r.valor_frete)}` : ""}` : "",
        r.validade_proposta ? `válida até ${dataBr(r.validade_proposta)}` : "",
        r.prazo_entrega_dias ? `entrega ${r.prazo_entrega_dias} dias` : "",
    ].filter(Boolean);
    return `<div class="grid-numero">${moeda(resumo.total_cotado)}</div>
        <div class="grid-subtitulo">${resumo.itens_cotados} cotado${resumo.itens_cotados === 1 ? "" : "s"}${resumo.itens_nao_cotados + resumo.itens_indisponiveis ? ` · ${resumo.itens_nao_cotados + resumo.itens_indisponiveis} sem preço` : ""}</div>
        ${partes.length ? `<div class="grid-subtitulo">${partes.join(" · ")}</div>` : ""}
        ${resumo.itens_vencedor ? `<div class="small text-primary">escolhido em ${resumo.itens_vencedor}: ${moeda(resumo.total_vencedor)}</div>` : ""}`;
}

/** HTML do mapa. `editavel`: mostra os rádios e o "escolher todos deste fornecedor". */
export function desenharMapa(cotacao, { editavel = false } = {}) {
    const m = cotacao.mapa;
    const casas = cotacao.regras ? cotacao.regras.decimais_unitario : 2;
    const casasQtd = cotacao.regras ? cotacao.regras.decimais_quantidade : 3;
    const fornecedores = cotacao.fornecedores;
    if (!m.itens.length || !fornecedores.length) return '<p class="text-muted mb-0">Inclua produtos ou serviços e fornecedores para comparar os preços.</p>';
    const resumo = new Map(m.fornecedores.map((f) => [Number(f.fornecedor), f]));
    const produtos = m.itens.filter((i) => !ehServico(i));
    const servicos = m.itens.filter(ehServico);

    const cabecalho = fornecedores.map((f) => `<th class="mc-oferta">${escapar(f.nome)}
        ${f.orcamento ? `<div><a href="${window.base_url || ""}/purchase/purchase_quotes/view/${f.orcamento}" class="small">orçamento ${f.orcamento}</a></div>` : ""}
        ${editavel && resumo.get(f.fornecedor).itens_cotados ? `<div><a href="#" class="small mc-todos" data-fornecedor="${f.fornecedor}">escolher todos deste</a></div>` : ""}</th>`).join("");
    const subtituloItem = (i) => (ehServico(i)
        ? `serviço ${i.servico} · ${qtd(i.quantidade, 2)} ${escapar(i.unidade || "")}`
        : `${i.produto} · ${qtd(i.quantidade, casasQtd)} ${escapar(i.unidade)}`);
    const linhas = (lista) => lista.map((i) => `<tr>
        <td><div class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}</div><div class="grid-subtitulo">${subtituloItem(i)}</div>
            ${editavel && i.vencedores.length ? `<a href="#" class="small mc-limpar" ${dadosItem(i)}>tirar escolha</a>` : ""}</td>
        ${fornecedores.map((f) => celula(i, f, i.ofertas[f.fornecedor], { editavel, casas })).join("")}</tr>`).join("");
    const rodape = `<tr><th>Totais por fornecedor${servicos.length && produtos.length ? " (produtos e serviços)" : ""}</th>${fornecedores.map((f) => `<td class="mc-oferta">${rodapeFornecedor(f, resumo.get(f.fornecedor))}</td>`).join("")}</tr>`;
    const tituloBloco = (texto) => `<tr><th colspan="${fornecedores.length + 1}" class="mapa-bloco-titulo bg-light">${texto}</th></tr>`;
    const corpo = [
        produtos.length ? `${servicos.length ? tituloBloco("Produtos") : ""}${linhas(produtos)}` : "",
        servicos.length ? `${tituloBloco("Serviços")}${linhas(servicos)}` : "",
    ].join("");
    const matriz = `<div class="table-responsive d-none d-md-block"><table class="table table-sm mapa-cotacao mb-0">
        <thead><tr><th>Item</th>${cabecalho}</tr></thead><tbody>${corpo}</tbody><tfoot>${rodape}</tfoot></table></div>`;

    // Celular: um cartão por item com as ofertas, do menor para o maior preço
    const cartao = (i) => {
        const servico = ehServico(i);
        const ofertas = fornecedores.map((f) => ({ f, o: i.ofertas[f.fornecedor] })).filter(({ o }) => o && o.cotado).sort((a, b) => a.o.custo - b.o.custo);
        const linhasItem = ofertas.map(({ f, o }) => `<label class="mc-linha mc-escolha ${o.menor ? "mc-menor" : ""} ${o.vencedor ? "mc-vencedor" : ""}">
            <span class="d-flex" style="gap:.4rem">${editavel ? `<input type="radio" name="${nomeRadio("vencm", i)}" class="mt-1 mc-radio" ${dadosItem(i)} data-fornecedor="${f.fornecedor}" ${o.vencedor ? "checked" : ""}>` : ""}
                <span><b>${escapar(f.nome)}</b>${detalheOferta(o, servico) ? `<div class="grid-subtitulo">${detalheOferta(o, servico)}</div>` : ""}</span></span>
            <span class="text-right text-nowrap"><span class="mc-preco">${moeda(o.custo, servico ? 2 : casas)}</span><div class="grid-subtitulo">${moeda(o.total)}</div></span></label>`).join("");
        const sem = fornecedores.length - ofertas.length;
        return `<div class="mapa-cartao mapa-cotacao"><div class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}${servico ? ' <span class="badge badge-light border">serviço</span>' : ""}</div>
            <div class="grid-subtitulo mb-1">${servico ? `${qtd(i.quantidade, 2)} ${escapar(i.unidade || "")}` : `${qtd(i.quantidade, casasQtd)} ${escapar(i.unidade)}`}${sem ? ` · ${sem} sem preço` : ""}</div>
            ${linhasItem || '<p class="text-muted small mb-0">Nenhum fornecedor informou preço.</p>'}</div>`;
    };
    const cartoes = `${produtos.length && servicos.length ? '<div class="mapa-bloco-titulo">Produtos</div>' : ""}${produtos.map(cartao).join("")}`
        + `${servicos.length ? `<div class="mapa-bloco-titulo">Serviços</div>${servicos.map(cartao).join("")}` : ""}`;
    const totais = `<div class="d-md-none">${m.fornecedores.filter((f) => f.itens_cotados).map((f) => {
        const forn = fornecedores.find((x) => x.fornecedor === Number(f.fornecedor)) || {};
        return `<div class="mapa-cartao"><b>${escapar(forn.nome || "")}</b>${rodapeFornecedor(forn, f)}</div>`;
    }).join("")}</div>`;
    return `${matriz}<div class="d-md-none">${cartoes}</div>${totais}`;
}

/** Texto do resumo do mapa (cabeçalho do card). */
export function resumoMapa(cotacao) {
    const m = cotacao.mapa;
    const moedaS = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    return `· menor total ${moedaS(m.total_menor)} · escolhido ${moedaS(m.total_escolhido)}${m.itens_sem_vencedor ? ` · ${m.itens_sem_vencedor} sem escolha` : ""}`;
}
