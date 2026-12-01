import { escapar } from "../utils/listagem.js";

/*
 * Mapa comparativo da cotação (item × fornecedor), desenhado com o `mapa` de GET /cotacoes_compra/:id: preço líquido
 * por unidade (desconto e IPI), total do item, prazo e marca; o menor preço destacado e o vencedor escolhido. No
 * computador é uma matriz; no celular, um cartão por item. Produtos e serviços ficam em blocos separados ("Serviços" abaixo,
 * com o prazo de execução); os rádios levam data-tipo (P/S) e data-codigo (produto ou serviço) para a tela gravar.
 * Com a avaliação de fornecedores ligada (cotacao.avaliacao), mostra o selo de cada fornecedor e a nota ponderada de cada
 * preço (decisão 12 de 13/11/2026), com a conta na dica.
 * Itens sem cadastro (chave "N:<id>", `sem_cadastro` = id do item): selo "Sem cadastro" e, em cada oferta, a marca, o modelo
 * e a descrição do que o fornecedor oferece; os rádios levam data-tipo="N" e data-codigo = id do item.
 */

const ehServico = (i) => i.tipo === "S";
const ehSemCadastro = (i) => !!i.sem_cadastro;
const codigoItem = (i) => (ehSemCadastro(i) ? i.sem_cadastro : (ehServico(i) ? i.servico : i.produto));
const letraItem = (i) => (ehSemCadastro(i) ? "N" : (ehServico(i) ? "S" : "P"));
const nomeRadio = (prefixo, i) => `${prefixo}_${letraItem(i).toLowerCase()}${codigoItem(i)}`;
const dadosItem = (i) => `data-tipo="${letraItem(i)}" data-codigo="${codigoItem(i)}"`;
const seloSemCadastro = (i) => (ehSemCadastro(i) ? ' <span class="badge badge-warning" title="Cadastre ou associe antes de gerar o orçamento">Sem cadastro</span>' : "");

const moeda = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, casas) });
const qtd = (v, casas = 3) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const FRETES = { C: "CIF", F: "FOB" };
const CLASSE_COR = { A: "#1b7a4b", B: "#2f6f9f", C: "#b7791f", D: "#b42318", O: "#6b7c8c" };
const CLASSE_ROTULO = { A: "Preferencial", B: "Aprovado", C: "Aprovado com restrição", D: "Bloqueado ou em reavaliação", O: "Em observação (poucos recebimentos)" };

/** Selo da avaliação do fornecedor (classe e IQF), quando a avaliação está ligada. */
function selo(av, fornecedor) {
    if (!av || !av.ativa) return "";
    const s = (av.fornecedores || {})[fornecedor] || {};
    if (!s.classe) return '<div><span class="badge badge-light border" title="Fornecedor ainda sem avaliação">sem avaliação</span></div>';
    const iqf = s.iqf !== null && s.iqf !== undefined ? ` · IQF ${Number(s.iqf).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : "";
    const homolog = s.homologacao_rotulo ? ` · ${s.homologacao_rotulo}` : "";
    return `<div><span class="badge" style="background:${CLASSE_COR[s.classe] || "#6b7c8c"};color:#fff" title="${escapar(`${CLASSE_ROTULO[s.classe] || ""}${homolog}${s.eliminatorio ? ` · ${s.eliminatorio}` : ""}`)}">${s.classe === "O" ? "Em obs." : `Classe ${s.classe}`}${iqf}</span></div>`;
}

/** Nota ponderada da oferta (decisão 12), com a conta na dica. */
function notaOferta(av, item, fornecedor) {
    if (!av || !av.ativa) return "";
    const n = (av.notas || []).find((x) => (ehSemCadastro(item) ? (x.sem_cadastro && x.chave === item.chave) : (!x.sem_cadastro && x.tipo === (ehServico(item) ? "S" : "P") && x.codigo === Number(codigoItem(item))))
        && x.fornecedor === Number(fornecedor));
    if (!n || n.nota === null) return "";
    const f1 = (v) => Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    const conta = n.iqf === null
        ? `Nota ${f1(n.nota)} = só o preço (fornecedor sem avaliação ou em observação). O menor preço do item vale 100: ${moeda(n.menor_preco)} ÷ ${moeda(n.custo)} × 100.`
        : `Nota ${f1(n.nota)} = ${n.peso_preco}% × nota do preço ${f1(n.nota_preco)} + ${n.peso_iqf}% × IQF ${f1(n.iqf)}${n.iqf_neutro ? " (IQF neutro: o fornecedor ainda não tem avaliação ou está em observação, então vale o mínimo da classe B)" : ""}. O menor preço do item vale 100 (${moeda(n.menor_preco)}).`;
    return `<div class="small${n.melhor ? " text-success font-weight-bold" : " text-muted"}" title="${escapar(conta)}">nota ${f1(n.nota)}${n.melhor ? " · melhor nota" : ""} <i class="far fa-question-circle"></i></div>`;
}

/** Item sem cadastro: o que o fornecedor oferece (marca, modelo, descrição da oferta, código). */
function ofertaSemCadastro(o) {
    const linha1 = [o.marca ? escapar(o.marca) : "", o.modelo ? `modelo ${escapar(o.modelo)}` : "", o.codigo_fornecedor ? `cód. ${escapar(o.codigo_fornecedor)}` : ""].filter(Boolean).join(" · ");
    const desc = String(o.descricao_oferta || "").trim();
    return `${linha1 ? `<div class="grid-subtitulo">${linha1}</div>` : ""}${desc ? `<div class="grid-subtitulo" title="${escapar(desc)}">${escapar(desc.length > 90 ? `${desc.slice(0, 90)}…` : desc)}</div>` : ""}`;
}

function detalheOferta(o, servico = false, semCadastro = false) {
    if (semCadastro) return [o.perc_ipi ? `IPI ${qtd(o.perc_ipi, 2)}%` : "", o.desconto ? `desc. ${moeda(o.desconto)}` : "", o.prazo_entrega_dias ? `${o.prazo_entrega_dias} dias` : ""].filter(Boolean).join(" · ");
    if (servico) return [o.desconto ? `desc. ${moeda(o.desconto)}` : "", o.prazo_entrega_dias ? `execução em ${o.prazo_entrega_dias} dias` : ""].filter(Boolean).join(" · ");
    return [o.perc_ipi ? `IPI ${qtd(o.perc_ipi, 2)}%` : "", o.desconto ? `desc. ${moeda(o.desconto)}` : "", o.prazo_entrega_dias ? `${o.prazo_entrega_dias} dias` : "", o.marca ? escapar(o.marca) : ""]
        .filter(Boolean).join(" · ");
}

function celula(item, f, o, { editavel, casas, av }) {
    if (!o || (!o.cotado && !o.indisponivel)) return '<td class="mc-oferta text-muted small">sem preço</td>';
    if (o.indisponivel) return `<td class="mc-oferta text-muted small">${ehServico(item) ? "não faz" : "não tem"}</td>`;
    const classes = ["mc-oferta", o.menor ? "mc-menor" : "", o.vencedor ? "mc-vencedor" : ""].filter(Boolean).join(" ");
    const radio = editavel
        ? `<input type="radio" name="${nomeRadio("venc", item)}" class="mt-1 mc-radio" ${dadosItem(item)} data-fornecedor="${f.fornecedor}" ${o.vencedor ? "checked" : ""} aria-label="Escolher ${escapar(f.nome)} para ${escapar(item.descricao)}">`
        : (o.vencedor ? '<i class="fas fa-check-circle text-primary mt-1" title="Escolhido"></i>' : "");
    const detalhe = detalheOferta(o, ehServico(item), ehSemCadastro(item));
    return `<td class="${classes}"><label class="mc-escolha">${radio}<span>
        <span class="mc-preco">${moeda(o.custo, ehServico(item) ? 2 : casas)}</span>${o.menor ? ' <span class="badge badge-success">menor</span>' : ""}
        <div class="grid-subtitulo">total ${moeda(o.total)}</div>
        ${detalhe ? `<div class="grid-subtitulo">${detalhe}</div>` : ""}${ehSemCadastro(item) ? ofertaSemCadastro(o) : ""}${notaOferta(av, item, f.fornecedor)}</span></label></td>`;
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
    const av = cotacao.avaliacao;
    if (!m.itens.length || !fornecedores.length) return '<p class="text-muted mb-0">Inclua produtos ou serviços e fornecedores para comparar os preços.</p>';
    const resumo = new Map(m.fornecedores.map((f) => [Number(f.fornecedor), f]));
    const produtos = m.itens.filter((i) => !ehServico(i));
    const servicos = m.itens.filter(ehServico);

    const cabecalho = fornecedores.map((f) => `<th class="mc-oferta">${escapar(f.nome)}${selo(av, f.fornecedor)}
        ${f.orcamento ? `<div><a href="${window.base_url || ""}/purchase/purchase_quotes/view/${f.orcamento}" class="small">orçamento ${f.orcamento}</a></div>` : ""}
        ${editavel && resumo.get(f.fornecedor).itens_cotados ? `<div><a href="#" class="small mc-todos" data-fornecedor="${f.fornecedor}">escolher todos deste</a></div>` : ""}</th>`).join("");
    const subtituloItem = (i) => (ehSemCadastro(i)
        ? `${ehServico(i) ? "serviço" : "produto"} sem cadastro · ${qtd(i.quantidade, ehServico(i) ? 2 : casasQtd)} ${escapar(i.unidade || "")}`
        : ehServico(i)
            ? `serviço ${i.servico} · ${qtd(i.quantidade, 2)} ${escapar(i.unidade || "")}`
            : `${i.produto} · ${qtd(i.quantidade, casasQtd)} ${escapar(i.unidade)}`);
    const linhas = (lista) => lista.map((i) => `<tr>
        <td><div class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}${seloSemCadastro(i)}</div><div class="grid-subtitulo">${subtituloItem(i)}</div>
            ${editavel && i.vencedores.length ? `<a href="#" class="small mc-limpar" ${dadosItem(i)}>tirar escolha</a>` : ""}</td>
        ${fornecedores.map((f) => celula(i, f, i.ofertas[f.fornecedor], { editavel, casas, av })).join("")}</tr>`).join("");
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
                <span><b>${escapar(f.nome)}</b>${selo(av, f.fornecedor)}${detalheOferta(o, servico, ehSemCadastro(i)) ? `<div class="grid-subtitulo">${detalheOferta(o, servico, ehSemCadastro(i))}</div>` : ""}${ehSemCadastro(i) ? ofertaSemCadastro(o) : ""}${notaOferta(av, i, f.fornecedor)}</span></span>
            <span class="text-right text-nowrap"><span class="mc-preco">${moeda(o.custo, servico ? 2 : casas)}</span><div class="grid-subtitulo">${moeda(o.total)}</div></span></label>`).join("");
        const sem = fornecedores.length - ofertas.length;
        return `<div class="mapa-cartao mapa-cotacao"><div class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}${servico ? ' <span class="badge badge-light border">serviço</span>' : ""}${seloSemCadastro(i)}</div>
            <div class="grid-subtitulo mb-1">${servico ? `${qtd(i.quantidade, 2)} ${escapar(i.unidade || "")}` : `${qtd(i.quantidade, casasQtd)} ${escapar(i.unidade)}`}${sem ? ` · ${sem} sem preço` : ""}</div>
            ${linhasItem || '<p class="text-muted small mb-0">Nenhum fornecedor informou preço.</p>'}</div>`;
    };
    const cartoes = `${produtos.length && servicos.length ? '<div class="mapa-bloco-titulo">Produtos</div>' : ""}${produtos.map(cartao).join("")}`
        + `${servicos.length ? `<div class="mapa-bloco-titulo">Serviços</div>${servicos.map(cartao).join("")}` : ""}`;
    const totais = `<div class="d-md-none">${m.fornecedores.filter((f) => f.itens_cotados).map((f) => {
        const forn = fornecedores.find((x) => x.fornecedor === Number(f.fornecedor)) || {};
        return `<div class="mapa-cartao"><b>${escapar(forn.nome || "")}</b>${rodapeFornecedor(forn, f)}</div>`;
    }).join("")}</div>`;
    const legenda = av && av.ativa
        ? `<p class="small text-muted mt-2 mb-0"><i class="fas fa-star-half-alt mr-1"></i>Avaliação de fornecedores: nota de cada preço = ${av.peso_preco}% preço (o menor do item vale 100) + ${av.peso_iqf}% IQF do fornecedor${av.iqf_neutro !== null && av.iqf_neutro !== undefined ? ` (sem avaliação ou em observação: IQF ${Number(av.iqf_neutro).toLocaleString("pt-BR")}, o mínimo da classe B)` : ""}. Passe o mouse sobre a nota para ver a conta.</p>`
        : "";
    return `${matriz}<div class="d-md-none">${cartoes}</div>${totais}${legenda}`;
}

/** Texto do resumo do mapa (cabeçalho do card). */
export function resumoMapa(cotacao) {
    const m = cotacao.mapa;
    const moedaS = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    return `· menor total ${moedaS(m.total_menor)} · escolhido ${moedaS(m.total_escolhido)}${m.itens_sem_vencedor ? ` · ${m.itens_sem_vencedor} sem escolha` : ""}`;
}
