import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Prévia do faturamento na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /faturamentos/:id/resumo: cliente ou fornecedor (nome conforme o parâmetro do sistema), número, série, chave
 * e situação da NF-e, empresa, transação, valores, principais itens, títulos gerados e pedidos de origem.
 */

const SELO_NFE = { N: "light border", T: "info", R: "secondary", P: "warning", A: "success", D: "dark", C: "danger" };
const SELO_TITULO = { pago: ["success", "Pago"], parcial: ["info", "Pago em parte"], vencido: ["danger", "Vencido"], aberto: ["warning", "Em aberto"] };
const digitos = (t) => String(t || "").replace(/\D/g, "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/faturamentos/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    lembrar(r.dados);
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const valor = (rotulo, v, sinal = "") => (Number(v) ? linha(rotulo, `<span class="grid-numero">${sinal}${moeda(v)}</span>`) : "");
// Chave da NF-e em blocos de 4 dígitos, como no DANFE
const chaveFormatada = (c) => String(c || "").replace(/(\d{4})(?=\d)/g, "$1 ");

function participante(f) {
    const p = f.participante;
    const papel = p.tipo === "F" ? "Fornecedor" : "Cliente";
    const local = [p.cidade, p.estado].filter(Boolean).join("/");
    const fone = telefoneValido(p.celular) || telefoneValido(p.telefone);
    const zap = digitos(telefoneValido(p.celular)).length === 11
        ? ` <a class="btn btn-sm btn-outline-success py-0" href="https://wa.me/55${digitos(p.celular)}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    const cadastro = p.tipo === "F" ? `${base()}/general/providers/view/${encodeURIComponent(p.codigo)}` : `${base()}/general/clients/view/${encodeURIComponent(p.codigo)}`;
    return `
        <section class="pd-secao">
            <h3>${papel}</h3>
            <div class="grid-titulo"><a href="${cadastro}">${escapar(p.nome || `${papel} ${p.codigo}`)}</a></div>
            ${p.nome_secundario ? `<div class="grid-subtitulo">${escapar(p.nome_secundario)}</div>` : ""}
            <div class="grid-subtitulo">Cód. ${escapar(p.codigo)}${p.documento ? ` · <span class="grid-numero">${escapar(p.documento)}</span>` : ""}${local ? ` · ${escapar(local)}` : ""}</div>
            ${fone ? `<div class="pd-contato"><i class="fas fa-phone fa-fw"></i><a href="tel:+55${digitos(fone)}">${escapar(fone)}</a>${zap}</div>` : ""}
            ${p.email ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(p.email)}">${escapar(p.email)}</a></div>` : ""}
        </section>`;
}

/** NF-e, NFC-e ou NFS-e da nota, com a situação dela. */
const documentoDa = (f) => f.documento || { tipo: "nfe", nome: "NF-e", ...f.nfe };

function nota(f) {
    const n = f.nfe;
    const d = documentoDa(f);
    const situacao = `<span class="badge badge-${SELO_NFE[d.situacao] || "light border"}">${escapar(d.situacao_texto)}</span>`;
    return `
        <section class="pd-secao">
            <h3>Nota</h3>
            ${linha("Empresa", `${escapar(f.filial)}${f.empresa ? ` - ${escapar(f.empresa)}` : ""}`)}
            ${linha("Transação", escapar(`${f.transacao.codigo} - ${f.transacao.nome}`))}
            ${linha("Série / modelo", escapar(`${f.serie.nome || f.serie.codigo}${f.serie.modelo ? ` · modelo ${f.serie.modelo}` : ""}${f.serie.propria ? "" : " · de terceiros"}`))}
            ${linha("Emissão", dataBr(f.data_emissao))}
            ${linha(f.tipo === "E" ? "Entrada" : "Saída", dataBr(f.data_saida_entrada))}
            ${linha(f.tipo === "E" ? "Comprador" : "Vendedor", escapar(f.vendedor))}
            ${linha(escapar(d.nome), situacao)}
            ${d.tipo === "nfse" && d.numero ? linha("Número da NFS-e", `<span class="grid-numero">${escapar(d.numero)}</span>`) : ""}
            ${n.chave ? `<div class="pd-linha"><span>Chave de acesso</span><span><button type="button" class="btn btn-sm btn-light border py-0 btn-copiar-chave" data-chave="${escapar(n.chave)}" title="Copiar a chave"><i class="far fa-copy mr-1"></i>Copiar</button></span></div>
                <div class="grid-numero small mb-1" style="word-break:break-word">${escapar(chaveFormatada(n.chave))}</div>` : ""}
            ${linha("Protocolo", n.protocolo ? `<span class="grid-numero">${escapar(n.protocolo)}</span>` : "")}
            ${n.motivo && n.situacao !== "A" ? `<div class="grid-subtitulo mt-1">${escapar(n.motivo)}</div>` : ""}
            ${linha("Cancelada em", f.cancelada ? dataBr(f.data_cancelamento) || "sim" : "")}
            ${linha("Enviada por e-mail", dataBr(d.envio_email))}
        </section>`;
}

function valores(f) {
    const v = f.valores;
    const impostos = [valor("ICMS", v.icms), valor("ICMS ST", v.icms_st), valor("IPI", v.ipi), valor("FCP", v.fcp), valor("ISS", v.iss)].join("");
    return `
        <section class="pd-secao">
            <h3>Valores</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Total da nota</small><strong>${moeda(v.total)}</strong><small>${f.itens_total} ${f.itens_total === 1 ? "item" : "itens"}${f.servicos.length ? ` · ${f.servicos.length}${f.servicos.length === 4 ? "+" : ""} serviço(s)` : ""}</small></div>
            </div>
            ${valor("Produtos", v.produtos)}${valor("Serviços", v.servicos)}${valor("Descontos", v.descontos, "- ")}
            ${valor("Frete", v.frete)}${valor("Seguro", v.seguro)}${valor("Outras despesas", v.outras)}
            ${impostos ? `<div class="grid-subtitulo mt-2 mb-1">Impostos</div>${impostos}` : ""}
        </section>`;
}

// Setor de estoque do item (mvto_produtos.SETOR); vazio quando a nota não movimentou estoque
const setorItem = (i) => (i.setor ? `Setor ${escapar(i.setor)}${i.setor_nome ? " · " + escapar(i.setor_nome) : ""}` : "");

function itens(f) {
    if (!f.itens.length && !f.servicos.length) return "";
    const linhas = [
        ...f.itens.map((i) => `<div class="pd-linha"><span style="min-width:0;flex:1 1 auto"><span class="grid-titulo d-block" style="font-size:.9rem">${escapar(i.descricao)}</span><small class="text-muted">${qtd(i.quantidade)} ${escapar(i.unidade)} × ${moeda(i.unitario)}${i.fator && i.fator !== 1 && i.unidade_base ? ` · = ${qtd(i.quantidade_base)} ${escapar(i.unidade_base)}` : ""}${i.setor ? `<span class="d-block"><i class="fas fa-warehouse fa-fw" aria-hidden="true"></i> ${setorItem(i)}</span>` : ""}</small></span><span class="grid-numero text-nowrap pl-2">${moeda(i.total)}</span></div>`),
        ...f.servicos.map((s) => `<div class="pd-linha"><span style="min-width:0;flex:1 1 auto"><span class="grid-titulo d-block" style="font-size:.9rem">${escapar(s.descricao)}</span><small class="text-muted">Serviço · ${qtd(s.quantidade)}</small></span><span class="grid-numero text-nowrap pl-2">${moeda(s.total)}</span></div>`),
    ];
    const resto = f.itens_total - f.itens.length;
    return `<section class="pd-secao"><h3>Principais itens</h3>${linhas.join("")}${resto > 0 ? `<div class="grid-subtitulo">e mais ${resto} ${resto === 1 ? "item" : "itens"} — veja todos ao abrir o faturamento</div>` : ""}</section>`;
}

function titulos(f) {
    const t = f.titulos;
    const nome = t.tipo === "R" ? "Contas a receber" : "Contas a pagar";
    if (!t.lista.length) return `<section class="pd-secao"><h3>Títulos gerados</h3><p class="text-muted mb-0">A nota não gerou títulos em ${nome.toLowerCase()}.</p></section>`;
    const lista = t.lista.slice(0, 6).map((x) => {
        const [cor, texto] = SELO_TITULO[x.situacao];
        return `<div class="pd-linha"><span>${escapar(x.parcela || "-")}ª · ${dataBr(x.vencimento) || "sem vencimento"} <span class="badge badge-${cor}">${texto}</span></span><span class="grid-numero">${moeda(x.valor)}</span></div>`;
    }).join("");
    return `
        <section class="pd-secao">
            <h3>Títulos gerados <small class="text-muted">(${nome.toLowerCase()})</small></h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Total</small><strong>${moeda(t.total)}</strong><small>${t.lista.length} parcela${t.lista.length === 1 ? "" : "s"}</small></div>
                <div class="pd-indicador${t.vencidos ? " alerta" : ""}"><small>Em aberto</small><strong>${moeda(t.em_aberto)}</strong><small>${t.vencidos ? `${t.vencidos} vencida${t.vencidos === 1 ? "" : "s"}` : "nada vencido"}</small></div>
            </div>
            ${lista}
            ${t.lista.length > 6 ? `<div class="grid-subtitulo">e mais ${t.lista.length - 6} — use "Títulos gerados" em Mais ações</div>` : ""}
        </section>`;
}

function pedidos(f) {
    if (!f.pedidos.length) return "";
    const lista = f.pedidos.map((p) => `<div class="pd-linha"><span><a href="#" data-acao-faturamento="pedido" data-codigo="${escapar(f.codigo)}" data-pedido="${p.pedido}" data-tipo="${p.tipo}">${escapar(p.descricao)} ${p.pedido}</a>${p.id_interna ? ` <small class="text-muted">(${escapar(p.id_interna)})</small>` : ""}
        <small class="text-muted d-block">${[dataBr(p.data), p.situacao].filter(Boolean).map(escapar).join(" · ") || (p.existe ? "" : "não encontrado")}</small></span><span class="grid-numero">${p.valor === null ? "" : moeda(p.valor)}</span></div>`).join("");
    return `<section class="pd-secao"><h3>Pedido${f.pedidos.length > 1 ? "s" : ""} de origem</h3>${lista}</section>`;
}

export function desenharResumo(f) {
    const tipo = f.tipo === "E" ? '<span class="badge badge-primary">Entrada</span>' : '<span class="badge badge-danger">Saída</span>';
    const d = documentoDa(f);
    const situacao = `<span class="badge badge-${SELO_NFE[d.situacao] || "light border"}">${escapar(d.situacao_texto)}</span>`;
    const titulo = `NF ${escapar(f.numero)} · ${escapar(f.participante.nome || "")}`;
    const subtitulo = `Série ${escapar(f.serie.nome || f.serie.codigo)} · Empresa ${escapar(f.filial)} · ${tipo} ${situacao}${f.cancelada && d.situacao !== "C" ? ' <span class="badge badge-danger">Cancelada</span>' : ""}`;
    const corpo = participante(f) + nota(f) + valores(f) + itens(f) + titulos(f) + pedidos(f);
    const rodape = rodapePrevia({
        abrir: `${base()}/financial/billings/view/${encodeURIComponent(f.codigo)}`,
        rotuloAbrir: "Abrir faturamento",
        menu: itensMenu(f),
    });
    return { titulo, subtitulo, corpo, rodape };
}

// Copiar a chave da NF-e
$(document).on("click", ".btn-copiar-chave", function () {
    const chave = String($(this).data("chave"));
    navigator.clipboard?.writeText(chave).then(() => toastr["success"]("Chave copiada."), () => toastr["info"](chave));
});
