/*
 * Orçamento online do cliente (orcamento/<código>, sem login). Carrega os dados por POST orcamento/dados (o HTML não
 * traz nada do orçamento) e monta a página: empresa, documento (número, emissão, validade), itens e serviços, totais,
 * condições de pagamento, observações e o contato do vendedor (WhatsApp, telefone, e-mail). "Baixar PDF" (quando a
 * empresa tem modelo de documento) chama POST orcamento/pdf e salva o arquivo. Sem jQuery nem bibliotecas; todo texto
 * vindo do servidor é escapado.
 */

const raiz = document.getElementById("oc");
const codigo = raiz ? raiz.dataset.codigo : "";
const endereco = (rota) => new URL(rota, location.href).toString();

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dataBr = (v) => {
    const t = String(v || "");
    if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10).split("-").reverse().join("/");
    return /^\d{2}\/\d{2}\/\d{4}/.test(t) ? t.slice(0, 10) : "";
};
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const quantidade = (v) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const soDigitos = (t) => String(t || "").replace(/\D/g, "");

function requisicao(rota) {
    return fetch(endereco(rota), {
        method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json", Accept: "application/json, application/pdf" },
        body: JSON.stringify({ codigo }),
    });
}

async function lerJson(r) {
    try { return await r.json(); } catch (e) { return {}; }
}

function telaFim(titulo, texto) {
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `<div class="oc-card oc-fim"><div class="oc-fim-icone" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <h1>${esc(titulo)}</h1><p>${esc(texto)}</p></div>`;
}

function aviso(texto) {
    let el = document.getElementById("oc-aviso");
    if (!el) {
        el = document.createElement("div");
        el.id = "oc-aviso";
        el.className = "oc-aviso";
        el.setAttribute("role", "alert");
        raiz.prepend(el);
    }
    el.textContent = texto;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------------------------------------------------------------- montagem */

function linhaDado(rotulo, valor) {
    return valor ? `<div><dt>${esc(rotulo)}</dt><dd>${esc(valor)}</dd></div>` : "";
}

function blocoItens(titulo, lista) {
    if (!lista.length) return "";
    const temDesconto = lista.some((i) => i.desconto > 0);
    const desc = (i) => `${esc(i.descricao)}${i.complemento ? `<div class="oc-muted">${esc(i.complemento)}</div>` : ""}`;
    const cartoes = lista.map((i) => `<li class="oc-item">
            <div class="oc-item-desc">${desc(i)}</div>
            <div class="oc-item-linha"><span>${quantidade(i.quantidade)} ${esc(i.unidade)} × ${moeda(i.unitario_liquido || i.unitario)}${i.desconto > 0 ? ` <span class="oc-muted">(desconto de ${moeda(i.desconto)})</span>` : ""}</span><strong>${moeda(i.total)}</strong></div>
        </li>`).join("");
    const linhas = lista.map((i) => `<tr>
            <td>${desc(i)}</td>
            <td class="num">${quantidade(i.quantidade)} ${esc(i.unidade)}</td>
            <td class="num">${moeda(i.unitario)}</td>
            ${temDesconto ? `<td class="num">${i.desconto > 0 ? moeda(i.desconto) : "—"}</td>` : ""}
            <td class="num">${moeda(i.total)}</td>
        </tr>`).join("");
    return `<section class="oc-card" aria-label="${esc(titulo)}">
        <h2>${esc(titulo)} <span class="oc-muted">(${lista.length})</span></h2>
        <ul class="oc-itens">${cartoes}</ul>
        <table class="oc-tabela">
            <thead><tr><th>Descrição</th><th class="num">Quantidade</th><th class="num">Unitário</th>${temDesconto ? '<th class="num">Desconto</th>' : ""}<th class="num">Total</th></tr></thead>
            <tbody>${linhas}</tbody>
        </table>
    </section>`;
}

function blocoTotais(t) {
    const linha = (rotulo, valor, sinal = "") => (valor ? `<div><span>${esc(rotulo)}</span><span>${sinal}${moeda(valor)}</span></div>` : "");
    return `<section class="oc-card" aria-label="Totais">
        <h2>Totais</h2>
        <div class="oc-totais">
            ${linha("Produtos", t.produtos_bruto)}
            ${linha("Serviços", t.servicos_bruto)}
            ${linha("Descontos", t.descontos, "− ")}
            ${linha("Frete", t.frete)}
            ${linha("Seguro", t.seguro)}
            ${linha("Outras despesas", t.outras_despesas)}
            ${linha("IPI", t.ipi)}
            ${linha("ICMS ST", t.icms_st)}
            <div class="geral"><span>Total</span><span>${moeda(t.geral)}</span></div>
        </div>
    </section>`;
}

function blocoPagamento(d) {
    const parcelas = d.parcelas || [];
    const doc = d.documento;
    if (!parcelas.length && !doc.forma_pagamento && !doc.tipo_frete && !doc.previsao_entrega) return "";
    const linhas = parcelas.map((p) => `<tr><td>${p.numero ? `${p.numero}ª` : ""}</td><td>${esc(dataBr(p.vencimento))}</td><td>${esc(p.tipo_recebimento)}</td><td class="num">${moeda(p.valor)}</td></tr>`).join("");
    return `<section class="oc-card" aria-label="Condições">
        <h2>Condições</h2>
        <dl class="oc-dados oc-sem-margem">
            ${linhaDado("Pagamento", doc.forma_pagamento)}
            ${linhaDado("Frete", doc.tipo_frete)}
            ${linhaDado("Previsão de entrega", dataBr(doc.previsao_entrega) || doc.previsao_entrega)}
        </dl>
        ${parcelas.length ? `<table class="oc-parcelas"><tbody>${linhas}</tbody></table>` : ""}
    </section>`;
}

function blocoVendedor(v, documento) {
    if (!v.nome && !v.email && !v.celular && !v.telefone) return "";
    const fone = v.celular || v.telefone;
    const texto = encodeURIComponent(`Olá${v.nome ? `, ${v.nome.split(" ")[0]}` : ""}! Sobre o ${documento.tipo.toLowerCase()} nº ${documento.numero}:`);
    const numero = soDigitos(v.whatsapp);
    const whats = numero.length >= 12 && numero.length <= 15 ? `https://wa.me/${numero}?text=${texto}` : "";
    return `<section class="oc-card" aria-label="Fale com o vendedor">
        <h2>Dúvidas? Fale com ${v.nome ? esc(v.nome) : "o vendedor"}</h2>
        <div class="oc-sub">${[fone, v.email].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="oc-contato">
            ${whats ? `<a class="oc-botao principal" href="${esc(whats)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ""}
            ${fone && soDigitos(fone).length >= 8 ? `<a class="oc-botao" href="tel:${esc(soDigitos(fone))}">Ligar</a>` : ""}
            ${v.email ? `<a class="oc-botao" href="mailto:${esc(v.email)}?subject=${encodeURIComponent(`${documento.tipo} nº ${documento.numero}`)}">E-mail</a>` : ""}
        </div>
    </section>`;
}

function montar(d) {
    const e = d.empresa;
    const doc = d.documento;
    const c = d.cliente;
    document.title = `${doc.tipo} nº ${doc.numero}${e.nome ? ` - ${e.nome}` : ""}`;
    const contatosEmpresa = [e.telefone, e.email, e.site].filter(Boolean).map(esc).join(" · ");
    const validade = dataBr(doc.validade);
    const expira = dataBr(d.link && d.link.expira_em);
    raiz.setAttribute("aria-busy", "false");
    raiz.innerHTML = `
        <header class="oc-topo">
            ${e.logo ? `<img class="oc-logo" src="${esc(e.logo)}" alt="">` : ""}
            <div>
                <h1>${esc(e.nome)}</h1>
                <div class="oc-sub">${[e.cidade_uf, contatosEmpresa].filter(Boolean).join(" · ")}</div>
            </div>
        </header>
        <section class="oc-card">
            <div class="oc-documento">
                <div>
                    <h2>${esc(doc.tipo)} nº ${esc(doc.numero)}</h2>
                    ${doc.situacao ? `<span class="oc-selo">${esc(doc.situacao)}</span>` : ""}
                </div>
                <div class="oc-total-destaque"><span class="oc-muted">Total</span><strong>${moeda(d.totais.geral)}</strong></div>
            </div>
            <dl class="oc-dados">
                ${linhaDado("Cliente", c.nome)}
                ${linhaDado("Cidade", c.cidade_uf)}
                ${linhaDado("Emissão", dataBr(doc.data_emissao))}
                ${validade ? `<div><dt>Válido até</dt><dd>${esc(validade)}</dd></div>` : ""}
                ${linhaDado("A/C", doc.contato)}
            </dl>
        </section>
        ${blocoItens("Produtos", d.itens || [])}
        ${blocoItens("Serviços", d.servicos || [])}
        ${blocoTotais(d.totais || {})}
        ${blocoPagamento(d)}
        ${doc.observacoes ? `<section class="oc-card" aria-label="Observações"><h2>Observações</h2><div class="oc-texto">${esc(doc.observacoes)}</div></section>` : ""}
        ${blocoVendedor(d.vendedor || {}, doc)}
        <div class="oc-acoes">
            ${d.pdf ? '<button type="button" class="oc-botao principal" id="oc-pdf">Baixar PDF</button>' : ""}
            <button type="button" class="oc-botao" id="oc-imprimir">Imprimir</button>
        </div>
        <p class="oc-rodape">${expira ? `Este link vale até ${esc(expira)}. ` : ""}${e.razao_social && e.razao_social !== e.nome ? `${esc(e.razao_social)} · ` : ""}${e.cnpj ? `CNPJ ${esc(e.cnpj)}` : ""}</p>`;
    const pdf = document.getElementById("oc-pdf");
    if (pdf) pdf.addEventListener("click", () => baixarPdf(pdf));
    document.getElementById("oc-imprimir").addEventListener("click", () => window.print());
}

/* ---------------------------------------------------------------- ações */

async function baixarPdf(botao) {
    const texto = botao.textContent;
    botao.disabled = true;
    botao.textContent = "Gerando o PDF…";
    try {
        const r = await requisicao("../orcamento/pdf");
        if (!r.ok || !String(r.headers.get("Content-Type") || "").includes("application/pdf")) {
            const j = await lerJson(r);
            if (r.status === 404 && !j.sem_modelo) {
                telaFim("Link inválido ou expirado", "Este orçamento não está mais disponível por este link. Peça um novo link a quem enviou o orçamento.");
                return;
            }
            aviso(j.message || "Não foi possível gerar o PDF agora. Tente de novo em alguns minutos.");
            return;
        }
        const arquivo = await r.blob();
        const nome = (/filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") || "") || [])[1] || "orcamento.pdf";
        const url = URL.createObjectURL(arquivo);
        const a = document.createElement("a");
        a.href = url;
        a.download = nome;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
        aviso("Sem conexão com a internet. Confira a rede e tente de novo.");
    } finally {
        botao.disabled = false;
        botao.textContent = texto;
    }
}

async function iniciar() {
    if (!raiz) return;
    let r;
    try {
        r = await requisicao("../orcamento/dados");
    } catch (e) {
        telaFim("Sem conexão", "Não foi possível abrir o orçamento. Confira a internet e tente de novo.");
        return;
    }
    const d = await lerJson(r);
    if (r.status === 404) return telaFim("Link inválido ou expirado", "Este orçamento não está mais disponível por este link. Peça um novo link a quem enviou o orçamento.");
    if (r.status === 429) return telaFim("Muitas tentativas", "Aguarde alguns minutos e tente de novo.");
    if (!r.ok || !d.documento) return telaFim("Indisponível no momento", d.message || "Não foi possível abrir o orçamento agora. Tente de novo em alguns minutos.");
    montar(d);
}

iniciar();
