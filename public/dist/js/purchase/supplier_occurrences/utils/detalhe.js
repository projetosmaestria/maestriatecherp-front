import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { seloAvaliacao } from "../../../helpers/selo_avaliacao.js";
import { seloTipo, seloSituacao, nomeFornecedor, urlOcorrencia } from "./listagem.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia da ocorrência (painel lateral, helpers/painel_detalhe.js), com GET /fornecedor_ocorrencia/:id/resumo: descrição,
 * plano de ação e resultado completos, contato e classe do fornecedor, pedido e nota ligados e as outras ocorrências
 * dele. Bloco sem permissão aparece com cadeado e o clique mostra o caminho.
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/fornecedor_ocorrencia/${encodeURIComponent(id)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const digitos = (t) => String(t || "").replace(/\D/g, "");
const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span class="text-right">${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
const paragrafo = (t, vazio) => (String(t || "").trim() ? `<p class="fo-paragrafo mb-1">${escapar(t)}</p>` : `<p class="text-muted mb-1">${vazio}</p>`);

function telefone(numero, icone) {
    const d = digitos(numero);
    if (d.length < 10 || /^0+$/.test(d.slice(2))) return "";
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i><span class="sr-only">WhatsApp</span></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw" aria-hidden="true"></i><a href="tel:+55${d}">${escapar(numero)}</a>${zap}</div>`;
}
const email = (e) => (/^\S+@\S+\.\S+$/.test(String(e || "").trim()) ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw" aria-hidden="true"></i><a href="mailto:${escapar(e)}">${escapar(e)}</a></div>` : "");

function contato(c) {
    if (c.bloqueado) return bloqueado("Contato: sem permissão", c.mensagem);
    const pessoa = c.contato || {};
    const vistos = new Set();
    const unico = (v, chave) => (chave && !vistos.has(chave) && vistos.add(chave) ? v : "");
    const partes = [
        ...[[c.telefone, "fa-phone"], [c.celular, "fa-mobile-alt"], [pessoa.telefone, "fa-phone"], [pessoa.celular, "fa-mobile-alt"]].map(([n, i]) => telefone(unico(n, digitos(n)), i)),
        ...[c.email, pessoa.email].map((e) => email(unico(e, String(e || "").toLowerCase()))),
    ].join("");
    return `${pessoa.nome ? `<div class="small text-muted mb-1">Contato: ${escapar(pessoa.nome)}</div>` : ""}${partes || '<p class="text-muted mb-0">Sem telefone ou e-mail no cadastro.</p>'}`;
}

const RESTRITO = '<span class="text-muted" title="O registro é de uma empresa não liberada para você (Colaboradores > Liberação de filial)"><i class="fas fa-lock mr-1"></i>de empresa não liberada</span>';

function vinculos(r) {
    const p = r.pedido_dados;
    const n = r.nota_dados;
    if (!p && !n) return '<p class="text-muted mb-0">Nenhum pedido ou nota ligado a esta ocorrência.</p>';
    let html = "";
    if (p) {
        const abrir = p.restrito ? "" : linkPermitido(`${base()}/purchase/${p.pedido ? "purchase_orders" : "purchase_quotes"}/view/${encodeURIComponent(p.codigo)}`, p.pedido ? "pedidos" : "orcamentos");
        const datas = p.restrito ? "" : [p.data_pedido ? `pedido em ${dataBr(p.data_pedido)}` : p.data ? `cadastrado em ${dataBr(p.data)}` : "", p.previsao_entrega ? `previsão ${dataBr(p.previsao_entrega)}` : ""].filter(Boolean).join(" · ");
        html += linha(p.restrito ? "Pedido de compra" : p.pedido ? "Pedido de compra" : "Orçamento de compra", p.restrito ? RESTRITO
            : `<a ${abrir} class="grid-numero">${escapar(p.codigo)}</a> · ${escapar(p.situacao_nome)}${datas ? `<div class="grid-subtitulo">${datas}</div>` : ""}`);
    }
    if (n) {
        html += linha("Nota fiscal", n.restrito ? RESTRITO
            : `<a ${linkPermitido(`${base()}/financial/billings/view/${encodeURIComponent(n.codigo)}`, "notas")} class="grid-numero">${escapar([n.serie, n.numero].filter(Boolean).join("-"))}</a>${n.cancelada === "S" ? " · cancelada" : ""}<div class="grid-subtitulo">${[n.entrada ? `entrada em ${dataBr(n.entrada)}` : "", n.total === null ? "" : moeda(n.total)].filter(Boolean).join(" · ")}</div>`);
    }
    return html;
}

function outras(o) {
    const total = `<p class="small text-muted mb-2">${o.total} ${o.total === 1 ? "ocorrência" : "ocorrências"} no total, ${o.abertas} ${o.abertas === 1 ? "aberta" : "abertas"} (contando esta).</p>`;
    if (!o.ultimas.length) return total;
    return total + o.ultimas.map((x) => `
        <a href="${urlOcorrencia(x.id)}" class="fo-outra">
            <span class="d-flex flex-wrap align-items-center" style="gap:.35rem"><span class="grid-numero">${dataBr(x.data)}</span>${seloTipo(x)}${seloSituacao(x)}</span>
            <span class="grid-subtitulo d-block">${escapar(x.descricao_resumo)}</span>
        </a>`).join("");
}

export function desenharResumo(r) {
    const razao = String(r.fornecedor_razao || "").trim();
    const av = r.avaliacao;
    const encerrada = r.situacao === "E";
    const corpo = `
        <section class="pd-secao">
            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.4rem">${seloTipo(r)}${seloSituacao(r)}</div>
            ${r.eliminatoria ? '<div class="alert alert-danger py-2 mb-2"><i class="fas fa-ban mr-1"></i>Eliminatória: com a avaliação ligada, o fornecedor vai para a classe D.</div>' : ""}
            ${paragrafo(r.descricao, "Sem descrição.")}
            <div class="grid-subtitulo">Ocorrência de ${dataBr(r.data)}${r.usuario_nome ? ` · registrada por ${escapar(r.usuario_nome)}${r.data_cadastro ? ` em ${dataBr(r.data_cadastro)}` : ""}` : ""}</div>
        </section>
        <section class="pd-secao">
            <h3>Plano de ação</h3>
            ${paragrafo(r.plano_acao, "Nenhum plano de ação informado.")}
            ${linha("Prazo", r.prazo_plano ? `<span class="${r.atrasada ? "text-danger font-weight-bold" : ""}">${dataBr(r.prazo_plano)}${r.atrasada ? " (vencido)" : ""}</span>` : "")}
            ${r.resultado ? `<div class="font-weight-bold small mt-2">Resultado${encerrada ? "" : " do encerramento anterior"}</div>${paragrafo(r.resultado, "")}` : ""}
            ${encerrada ? `<div class="grid-subtitulo">Encerrada${r.encerrada_em ? ` em ${dataBr(r.encerrada_em)}` : ""}${r.encerrada_por ? ` por ${escapar(r.encerrada_por)}` : ""}</div>` : ""}
        </section>
        <section class="pd-secao"><h3>Pedido e nota fiscal</h3>${vinculos(r)}</section>
        <section class="pd-secao">
            <h3>Fornecedor</h3>
            ${linha("CNPJ/CPF", r.fornecedor_documento ? `<span class="grid-numero">${escapar(r.fornecedor_documento)}</span>` : "")}
            ${linha("Cidade/UF", escapar(r.fornecedor_cidade_uf))}
            ${av ? (av.bloqueado ? `<div class="mb-1">${bloqueado("Avaliação: sem permissão", av.mensagem)}</div>` : linha("Avaliação do mês", seloAvaliacao(av))) : ""}
            <div class="mt-1">${contato(r.contato || {})}</div>
        </section>
        <section class="pd-secao"><h3>Ocorrências deste fornecedor</h3>${outras(r.outras)}</section>`;
    return {
        titulo: escapar(nomeFornecedor(r)),
        subtitulo: `Ocorrência nº ${escapar(r.id)}${razao && razao !== nomeFornecedor(r) ? ` · ${escapar(razao)}` : ""}`,
        corpo,
        rodape: rodapePrevia({ abrir: urlOcorrencia(r.id), rotuloAbrir: "Abrir ocorrência", editar: encerrada ? null : linkPermitido(urlOcorrencia(r.id, "edit"), "alterar"), menu: itensMenu(r) }),
    };
}
