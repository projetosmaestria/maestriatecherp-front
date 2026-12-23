import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { SITUACOES, corStatus } from "./listagem.js";
import { itensMenu, lembrar, urlRegistro, conferivel, urlConferencia } from "./acoes.js";

/*
 * Prévia do orçamento/pedido de compra na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /orcamentos_compra/:id/resumo: fornecedor (ligar, WhatsApp, e-mail), comprador, situação e status, empresa,
 * valores, principais itens, parcelas, entrega, aprovação, observações recentes e notas vinculadas. Blocos sem
 * permissão aparecem com cadeado e o clique mostra o caminho para liberar.
 */

const digitos = (t) => String(t || "").replace(/\D/g, "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/orcamentos_compra/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

// Situação da conferência do recebimento (cad_comp.SIT_SEPAR, a "separação" do pedido de compra no desktop)
const CONFERENCIA = { N: "Não conferido", P: "Conferido em parte", I: "Conferido" };

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

function telefone(numero, icone, titulo) {
    const t = telefoneValido(numero);
    if (!t) return "";
    const d = digitos(t);
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw" title="${titulo}"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function fornecedor(o) {
    const f = o.fornecedor;
    const local = [textoValido(f.cidade), textoValido(f.uf)].filter(Boolean).join("/");
    const razao = textoValido(f.razao_social);
    const contatos = [
        telefone(f.telefone, "fa-phone", "Telefone"),
        telefone(f.celular, "fa-mobile-alt", "Celular"),
        textoValido(f.email) ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(f.email)}">${escapar(f.email)}</a></div>` : "",
    ].join("");
    return `
        <div class="grid-titulo">${escapar(textoValido(f.nome) || `Fornecedor ${f.codigo}`)}</div>
        <div class="grid-subtitulo mb-1">${[razao && razao !== textoValido(f.nome) ? escapar(razao) : "", escapar(f.documento || ""), escapar(local)].filter(Boolean).join(" · ")}</div>
        ${contatos}
        ${textoValido(o.contato) ? `<div class="grid-subtitulo mt-1">Contato: ${escapar(o.contato)}</div>` : ""}
        ${avaliacao(o.avaliacao_fornecedor)}`;
}

const CLASSE_COR = { A: "#1b7a4b", B: "#2f6f9f", C: "#b7791f", D: "#b42318", O: "#6b7c8c" };
/** Selo da avaliação de fornecedores e o que vai impedir a finalização (homologação, classe C/D pelos parâmetros). */
function avaliacao(av) {
    if (!av || !av.ativa) return "";
    const s = av.selo || {};
    const iqf = s.iqf !== null && s.iqf !== undefined ? ` · IQF ${Number(s.iqf).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}` : "";
    const selo = s.classe
        ? `<span class="badge" style="background:${CLASSE_COR[s.classe] || "#6b7c8c"};color:#fff">${s.classe === "O" ? "Em observação" : `Classe ${escapar(s.classe)}`}${iqf}</span> <span class="small text-muted">${escapar(s.rotulo || "")}</span>`
        : '<span class="badge badge-light border">Sem avaliação</span>';
    const avisos = (av.avisos || []).map((t) => `<div class="alert alert-warning py-1 px-2 small mb-1 mt-1">${escapar(t)}</div>`).join("");
    return `<div class="mt-2">${selo}<span class="small text-muted"> · ${escapar(s.homologacao_rotulo || "Sem homologação")}</span></div>${avisos}`;
}

function valores(o) {
    const v = o.valores;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Total</small><strong>${moeda(v.total)}</strong><small>${o.total_itens} produto${o.total_itens === 1 ? "" : "s"}${o.total_servicos ? ` · ${o.total_servicos} serviço${o.total_servicos === 1 ? "" : "s"}` : ""}</small></div>
            <div class="pd-indicador"><small>${v.servicos ? (v.produtos ? "Produtos e serviços" : "Serviços") : "Produtos"}</small><strong>${moeda(v.produtos + v.servicos)}</strong><small>${v.servicos && v.produtos ? `serviços ${moeda(v.servicos)} · ` : ""}${v.descontos ? `desconto ${moeda(v.descontos)}` : "sem desconto"}</small></div>
            <div class="pd-indicador"><small>Frete e despesas</small><strong>${moeda(v.frete + v.outras_despesas)}</strong><small>${escapar(v.tipo_frete || "")}</small></div>
        </div>
        ${linha("IPI / ICMS ST", v.ipi || v.icms_st ? `${moeda(v.ipi)} / ${moeda(v.icms_st)}` : "")}
        ${linha("Forma de pagamento", escapar(textoValido(o.forma_pagamento)))}`;
}

function itens(o) {
    if (!o.itens.length) return '<p class="text-muted mb-0">Sem produtos.</p>';
    const lista = o.itens.map((i) => `
        <div class="pd-linha">
            <span><span class="grid-titulo" style="font-size:inherit">${escapar(i.descricao)}</span>${i.reprovado ? ' <span class="badge badge-danger">Reprovado</span>' : ""}
                <div class="grid-subtitulo">${qtd(i.quantidade)} ${escapar(i.unidade)} × ${moeda(i.unitario)}${i.faturada ? ` · recebido ${qtd(i.faturada)}` : ""}</div></span>
            <span class="grid-numero text-nowrap">${moeda(i.total)}</span>
        </div>`).join("");
    const mais = o.total_itens > o.itens.length ? `<div class="grid-subtitulo">e mais ${o.total_itens - o.itens.length} produto${o.total_itens - o.itens.length === 1 ? "" : "s"} (os de maior valor aparecem aqui)</div>` : "";
    return lista + mais;
}

function parcelas(o) {
    if (!o.parcelas.length) return '<p class="text-muted mb-0">Sem parcelas.</p>';
    const mostradas = o.parcelas.slice(0, 6).map((p) => linha(`${p.parcela}ª · ${dataBr(p.vencimento)}`, `<span class="grid-numero">${moeda(p.valor)}</span>`)).join("");
    const rateio = o.rateado ? `<a href="#" class="d-inline-block mt-1" data-acao-compra="ratear" data-codigo="${escapar(o.codigo)}"><i class="fas fa-percentage mr-1"></i>Rateado: ver o rateio</a>` : "";
    return mostradas + (o.parcelas.length > 6 ? `<div class="grid-subtitulo">e mais ${o.parcelas.length - 6} parcela${o.parcelas.length - 6 === 1 ? "" : "s"}</div>` : "") + rateio;
}

function andamento(o) {
    const e = o.entrega;
    const entrega = e.data ? `${dataBr(e.data)}${e.hora ? ` às ${escapar(e.hora)}` : ""}` : "";
    return `
        ${linha("Cadastro", dataBr(o.data_cadastro))}
        ${linha("Aprovação", o.aprovacao ? `${dataBr(o.aprovacao.data)}${o.aprovacao.usuario ? ` · ${escapar(o.aprovacao.usuario)}` : ""}` : (o.situacao === "EA" ? '<span class="text-muted">aguardando</span>' : ""))}
        ${linha("Pedido", dataBr(o.data_pedido))}
        ${linha("Previsão de entrega", entrega)}
        ${linha("Informações da entrega", escapar(textoValido(e.info)))}
        ${linha("Cancelamento", dataBr(o.data_cancelamento))}
        ${linha("Conferência do recebimento", o.tipo === "pedido" ? (CONFERENCIA[o.sit_separ] || CONFERENCIA.N) : "")}
        ${linha("Pedido no fornecedor", escapar(textoValido(o.numero_pedido_fornecedor)))}`;
}

function observacoes(o) {
    const x = o.observacoes;
    if (x.bloqueado) return bloqueado("Observações: sem permissão", x.mensagem);
    const recentes = x.recentes.map((r) => `
        <div class="mb-2"><div class="grid-subtitulo">${dataBr(r.data)} ${escapar(r.hora || "")}${r.usuario ? ` · ${escapar(r.usuario)}` : ""}</div>
            <div style="white-space:pre-line">${escapar(r.texto)}</div></div>`).join("");
    const texto = textoValido(o.observacoes_texto) ? `<div class="grid-subtitulo mb-1">Observações do ${o.tipo === "pedido" ? "pedido" : "orçamento"}</div><div class="mb-2 small" style="white-space:pre-line;max-height:6.5em;overflow:hidden">${escapar(o.observacoes_texto)}</div>` : "";
    return texto + (recentes || '<p class="text-muted mb-0">Nenhuma observação adicional.</p>')
        + (x.total > x.recentes.length ? `<a href="#" data-acao-compra="${o.tipo === "pedido" ? "observacoes-pedido" : "observacoes"}" data-codigo="${escapar(o.codigo)}">Ver as ${x.total} observações</a>` : "");
}

function notas(o) {
    const x = o.notas;
    if (x.bloqueado) return bloqueado("Notas: sem permissão", x.mensagem);
    if (!x.lista.length) return '<p class="text-muted mb-0">Nenhuma nota de entrada vinculada.</p>';
    return x.lista.map((nf) => linha(
        `<a href="${base()}/financial/billings/view/${nf.codigo}" target="_blank" rel="noopener">NF ${escapar(nf.numero)}</a> · ${dataBr(nf.data)}${nf.cancelada ? ' <span class="badge badge-secondary">Cancelada</span>' : ""}`,
        `<span class="grid-numero">${moeda(nf.valor)}</span>`,
    )).join("");
}

export function desenharResumo(o) {
    lembrar({ ...o, fornecedor_nome: o.fornecedor.nome, status_codigo: o.status ? o.status.codigo : null });
    const [nomeSituacao, cor] = SITUACOES[o.situacao] || [o.situacao_nome, "secondary"];
    const corSt = o.status ? corStatus(o.status.cor) : "";
    const selos = [
        `<span class="badge badge-${cor}">${escapar(nomeSituacao)}</span>`,
        o.destacar ? '<span class="badge badge-warning"><i class="fas fa-star mr-1"></i>Destacado</span>' : "",
        o.status ? `<span class="badge badge-light border">${corSt ? `<i class="fas fa-circle mr-1" style="color:${corSt}"></i>` : ""}${escapar(o.status.nome)}</span>` : "",
    ].filter(Boolean).join(" ");
    const tipo = o.tipo === "pedido" ? "Pedido" : "Orçamento";
    const titulo = `${tipo} ${escapar(o.codigo)} · ${escapar(textoValido(o.fornecedor.nome) || `Fornecedor ${o.fornecedor.codigo}`)}`;
    const subtitulo = `${escapar(o.empresa || "")}${o.comprador ? ` · comprador ${escapar(o.comprador.nome)}` : ""}<br>${selos}`;

    const corpo = `
        <section class="pd-secao"><h3>Fornecedor</h3>${fornecedor(o)}</section>
        <section class="pd-secao"><h3>Valores</h3>${valores(o)}</section>
        <section class="pd-secao"><h3>Principais itens</h3>${itens(o)}</section>
        <section class="pd-secao"><h3>Andamento</h3>
            ${andamento(o)}
            ${linha("Empresa", escapar(o.empresa || ""))}
            ${linha("Comprador", o.comprador ? escapar(o.comprador.nome) : "")}
            ${linha("Solicitante", o.solicitante ? escapar(o.solicitante.nome) : "")}
            ${o.retrabalho ? linha("Retrabalho", `<a href="${base()}/ppcp/reworks/view/${escapar(o.retrabalho.codigo)}">${escapar(o.retrabalho.texto)}</a>`) : ""}
        </section>
        <section class="pd-secao"><h3>Parcelas</h3>${parcelas(o)}</section>
        <section class="pd-secao"><h3>Observações</h3>${observacoes(o)}</section>
        <section class="pd-secao"><h3>Anexos</h3>${o.anexos
        ? `<a href="#" data-acao-compra="anexos" data-codigo="${escapar(o.codigo)}"><i class="fas fa-paperclip mr-1"></i>${o.anexos} arquivo${o.anexos === 1 ? "" : "s"}</a>` : '<p class="text-muted mb-0">Nenhum arquivo anexado.</p>'}</section>
        <section class="pd-secao"><h3>Notas de entrada</h3>${notas(o)}</section>`;

    const rodape = rodapePrevia({
        abrir: urlRegistro(o),
        rotuloAbrir: `Abrir ${tipo.toLowerCase()}`,
        editar: o.situacao === "EA" ? linkPermitido(urlRegistro(o, "edit"), "alterar") : "",
        menu: itensMenu(o),
    });
    // Conferência do recebimento (028.09) direto no rodapé, para o pedido que ainda pode ser conferido
    const conferir = o.tipo === "pedido" && conferivel(o)
        ? `<a ${linkPermitido(urlConferencia(o), "conferir")} class="btn btn-light border"><i class="fas fa-barcode mr-1"></i>Conferir recebimento</a>`
        : "";
    return { titulo, subtitulo, corpo, rodape: conferir ? rodape.replace('<div class="btn-group dropup', `${conferir}<div class="btn-group dropup`) : rodape };
}
