import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES } from "./listagem.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia da cotação de compra na listagem (painel lateral, helpers/painel_detalhe.js), com GET /cotacoes_compra/:id/resumo:
 * prazo e andamento das respostas, fornecedores (situação, contato, total cotado e itens escolhidos), principais itens
 * com o menor preço e o vencedor, totais do mapa e orçamentos gerados.
 */

const digitos = (t) => String(t || "").replace(/\D/g, "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/cotacoes_compra/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");

const CORES_RESPOSTA = { C: "success", D: "danger", N: "light border", E: "info", V: "info", R: "warning", X: "secondary" };

function contato(f) {
    const cel = digitos(f.celular);
    const partes = [];
    if (cel.length >= 10) partes.push(`<a href="https://wa.me/55${cel}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp mr-1"></i>${escapar(f.celular)}</a>`);
    else if (digitos(f.telefone).length >= 10) partes.push(`<a href="tel:+55${digitos(f.telefone)}"><i class="fas fa-phone mr-1"></i>${escapar(f.telefone)}</a>`);
    if (textoValido(f.email)) partes.push(`<a href="mailto:${escapar(f.email)}"><i class="fas fa-envelope mr-1"></i>e-mail</a>`);
    return partes.join(" · ");
}

function fornecedores(o) {
    if (!o.fornecedores.length) return '<p class="text-muted mb-0">Nenhum fornecedor convidado.</p>';
    return o.fornecedores.map((f) => `
        <div class="pd-linha">
            <span><span class="grid-titulo" style="font-size:inherit">${escapar(f.nome)}</span>
                <span class="badge badge-${CORES_RESPOSTA[f.situacao] || "light border"} ml-1">${escapar(f.orcamento ? `Orçamento ${f.orcamento}` : f.situacao_nome)}</span>
                <div class="grid-subtitulo">${[escapar([f.cidade, f.uf].filter(Boolean).join("/")), contato(f)].filter(Boolean).join(" · ")}</div>
                ${f.itens_cotados ? `<div class="grid-subtitulo">${f.itens_cotados} ${f.itens_cotados === 1 ? "item cotado" : "itens cotados"}${f.itens_vencedor ? ` · escolhido em ${f.itens_vencedor}` : ""}</div>` : ""}</span>
            <span class="grid-numero text-nowrap">${f.total_cotado ? moeda(f.total_cotado) : ""}</span>
        </div>`).join("");
}

function servicos(o) {
    const lista = o.servicos || [];
    if (!lista.length) return "";
    return `<section class="pd-secao"><h3>Serviços</h3>${lista.map((s) => `
        <div class="pd-linha">
            <span><span class="grid-titulo" style="font-size:inherit">${escapar(s.descricao)}</span>
                <div class="grid-subtitulo">${qtd(s.quantidade)} ${escapar(s.unidade || "")} · ${s.cotacoes ? `${s.cotacoes} ${s.cotacoes === 1 ? "preço" : "preços"}` : "sem preço"}${s.vencedor ? ` · escolhido: ${escapar(s.vencedor)}` : ""}${(s.solicitacoes || []).length ? ` · ${s.solicitacoes.map((x) => `S-${x}`).join(", ")}` : ""}</div></span>
            <span class="grid-numero text-nowrap">${s.menor_custo ? `${moeda(s.menor_custo)}/un` : ""}</span>
        </div>`).join("")}${o.total_servicos > lista.length ? `<div class="grid-subtitulo">e mais ${o.total_servicos - lista.length}</div>` : ""}</section>`;
}

function itens(o) {
    if (!o.itens.length) return '<p class="text-muted mb-0">Sem produtos.</p>';
    const lista = o.itens.map((i) => `
        <div class="pd-linha">
            <span><span class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}</span>
                <div class="grid-subtitulo">${qtd(i.quantidade)} ${escapar(i.unidade)} · ${i.cotacoes ? `${i.cotacoes} ${i.cotacoes === 1 ? "preço" : "preços"}` : "sem preço"}${i.vencedor ? ` · escolhido: ${escapar(i.vencedor)}` : ""}</div></span>
            <span class="grid-numero text-nowrap">${i.menor_custo ? `${moeda(i.menor_custo)}/un` : ""}</span>
        </div>`).join("");
    return lista + (o.total_itens > o.itens.length ? `<div class="grid-subtitulo">e mais ${o.total_itens - o.itens.length} ${o.total_itens - o.itens.length === 1 ? "produto" : "produtos"}</div>` : "");
}

export function desenharResumo(o) {
    lembrar(o);
    const [nomeSituacao, cor] = SITUACOES[o.situacao] || [o.situacao_nome, "secondary"];
    const respondidos = o.fornecedores.filter((f) => f.respondeu).length;
    const titulo = `Cotação ${escapar(o.codigo)}`;
    const subtitulo = `${escapar(o.empresa || "Sem empresa")}${o.comprador ? ` · comprador ${escapar(o.comprador.nome)}` : ""}<br><span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>`;
    const vencido = o.situacao === "EA" && o.prazo_resposta && new Date(o.prazo_resposta.replace(" ", "T")) < new Date() && respondidos < o.fornecedores.length;
    const corpo = `
        <section class="pd-secao">
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Respostas</small><strong>${respondidos} de ${o.fornecedores.length}</strong><small>${o.fornecedores.length - respondidos ? `${o.fornecedores.length - respondidos} aguardando` : "todas recebidas"}</small></div>
                <div class="pd-indicador"><small>Melhor total</small><strong>${moeda(o.totais.menor)}</strong><small>${o.totais.itens_sem_cotacao ? `${o.totais.itens_sem_cotacao} sem preço` : "menor preço por item"}</small></div>
                <div class="pd-indicador"><small>Escolhido</small><strong>${moeda(o.totais.escolhido)}</strong><small>${o.totais.itens_sem_vencedor ? `${o.totais.itens_sem_vencedor} sem escolha` : "todos escolhidos"}</small></div>
            </div>
            ${linha("Prazo para resposta", o.prazo_resposta ? `${dataBr(o.prazo_resposta)}${vencido ? ' <span class="badge badge-danger">vencido</span>' : ""}` : "")}
            ${linha("Cadastro", dataBr(o.data_cadastro))}
            ${linha("Setor de estoque", escapar(o.setor || ""))}
            ${linha("Centro de custo", escapar(o.centro_custo || ""))}
            ${linha("Cancelada em", o.cancelada_em ? `${dataBr(o.cancelada_em)}${o.motivo_cancelamento ? ` · ${escapar(o.motivo_cancelamento)}` : ""}` : "")}
            ${linha("Duplicada da", o.origem_cotacao ? `<a href="${base()}/purchase/quotations/view/${o.origem_cotacao}">cotação ${o.origem_cotacao}</a>` : "")}
        </section>
        <section class="pd-secao"><h3>Fornecedores</h3>${fornecedores(o)}</section>
        ${o.itens.length || !(o.servicos || []).length ? `<section class="pd-secao"><h3>Principais itens</h3>${itens(o)}</section>` : ""}
        ${servicos(o)}
        ${(o.itens_sem_cadastro || []).length ? `<section class="pd-secao"><h3>Itens sem cadastro</h3>
            <div class="alert alert-warning py-1 px-2 small mb-2">${o.total_sem_cadastro === 1 ? "1 item precisa" : `${o.total_sem_cadastro} itens precisam`} ser cadastrado(s) ou associado(s) antes do orçamento.</div>
            ${o.itens_sem_cadastro.map((i) => linha(`${escapar(i.descricao)} <span class="badge badge-warning">sem cadastro</span><div class="grid-subtitulo">${i.tipo === "S" ? "serviço" : "produto"} · ${(Number(i.quantidade) || 0).toLocaleString("pt-BR")} ${escapar(i.unidade || "")}${(i.solicitacoes || []).length ? ` · ${i.solicitacoes.map((c) => `${i.tipo === "S" ? "S" : "N"}-${c}`).join(", ")}` : ""}</div>`,
                `<span class="grid-subtitulo">${i.cotacoes ? `${i.cotacoes} ${i.cotacoes === 1 ? "oferta" : "ofertas"}` : "sem oferta"}${i.vencedor ? " · escolhido" : ""}</span>`)).join("")}</section>` : ""}
        ${o.orcamentos.length ? `<section class="pd-secao"><h3>Orçamentos gerados</h3>${o.orcamentos.map((x) => linha(
            `<a href="${base()}/purchase/purchase_quotes/view/${x.codigo}">Orçamento ${x.codigo}</a> · ${escapar(x.nome)}`, `<span class="grid-numero">${x.total !== null ? moeda(x.total) : ""}</span>`)).join("")}</section>` : ""}
        ${textoValido(o.observacoes) ? `<section class="pd-secao"><h3>Observação interna</h3><div class="small" style="white-space:pre-line">${escapar(o.observacoes)}</div></section>` : ""}`;
    const rodape = rodapePrevia({
        abrir: `${base()}/purchase/quotations/view/${encodeURIComponent(o.codigo)}`,
        rotuloAbrir: "Abrir cotação",
        editar: o.situacao === "EA" ? linkPermitido(`${base()}/purchase/quotations/edit/${encodeURIComponent(o.codigo)}`, "alterar") : "",
        menu: itensMenu(o),
    });
    return { titulo, subtitulo, corpo, rodape };
}
