import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, moeda, dataBr, base, rodapePrevia } from "../../../helpers/acoes_registro.js";
import { ATIVIDADES } from "./listagem.js";
import { itensMenu } from "./acoes.js";
import { seloAvaliacao } from "../../../helpers/selo_avaliacao.js";

/*
 * Prévia do fornecedor na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de
 * GET /fornecedor/:id/resumo: identificação, contato (ligar, WhatsApp, e-mail), dados de pagamento, compras,
 * contas a pagar e crédito (e, com o módulo Shopping, o agrupamento na chamada de capital). Blocos sem permissão aparecem com cadeado e o clique mostra o caminho para liberar.
 */

const REGIMES = { N: "Normal", S: "Simples Nacional", SE: "Simples (excesso de sublimite)" };
const digitos = (t) => String(t || "").replace(/\D/g, "");
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
const telefoneValido = (t) => { const d = digitos(t); return d.length >= 10 && !/^0+$/.test(d.slice(2)) ? String(t).trim() : ""; };
const diasDesde = (d) => Math.max(0, Math.round((Date.now() - new Date(`${String(d).slice(0, 10)}T12:00:00`).getTime()) / 86400000));

export async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/fornecedor/${encodeURIComponent(codigo)}/resumo`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const bloqueado = (texto, mensagem) => `<a href="#" class="pd-bloqueado" data-sem-permissao="${escapar(mensagem || "")}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;

function telefone(numero, icone, titulo) {
    const t = telefoneValido(numero);
    if (!t) return "";
    const d = digitos(t);
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw" title="${titulo}"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function endereco(f) {
    const rua = [textoValido(f.endereco), textoValido(f.numero)].filter(Boolean).join(", ");
    if (!rua && !textoValido(f.cidade)) return '<p class="text-muted mb-0">Sem endereço no cadastro.</p>';
    const local = [textoValido(f.bairro), [textoValido(f.cidade), textoValido(f.estado)].filter(Boolean).join("/")].filter(Boolean).join(" · ");
    const cep = /[1-9]/.test(digitos(f.cep)) ? ` · CEP ${escapar(f.cep)}` : "";
    const busca = encodeURIComponent([rua, textoValido(f.bairro), textoValido(f.cidade), textoValido(f.estado)].filter(Boolean).join(", "));
    return `
        <div class="mb-1">${escapar(rua)}${textoValido(f.complemento) ? ` <span class="text-muted">— ${escapar(f.complemento)}</span>` : ""}</div>
        <div class="grid-subtitulo">${escapar(local)}${cep}</div>
        <div class="mt-1" style="display:flex;gap:.4rem">
            <a class="btn btn-sm btn-light border" href="https://www.google.com/maps/search/?api=1&query=${busca}" target="_blank" rel="noopener"><i class="fas fa-map-marker-alt mr-1"></i>Ver no mapa</a>
            <a class="btn btn-sm btn-light border" href="https://www.google.com/maps/dir/?api=1&destination=${busca}" target="_blank" rel="noopener"><i class="fas fa-route mr-1"></i>Traçar rota</a>
        </div>`;
}

function compras(f) {
    const c = f.compras;
    if (c.bloqueado) return bloqueado("Compras: sem permissão", c.mensagem);
    if (!c.ultima && !c.pedidos_abertos) return '<p class="text-muted mb-0">Nenhuma compra registrada.</p>';
    const dias = c.ultima ? diasDesde(c.ultima.data) : null;
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>Última nota</small><strong>${c.ultima ? dataBr(c.ultima.data) : "—"}</strong><small>${c.ultima ? `${dias === 0 ? "hoje" : `há ${dias} dia${dias === 1 ? "" : "s"}`} · ${moeda(c.ultima.valor)}` : "nenhuma"}</small></div>
            <div class="pd-indicador"><small>12 meses</small><strong>${moeda(c.valor_12_meses)}</strong><small>${c.notas_12_meses} nota${c.notas_12_meses === 1 ? "" : "s"}</small></div>
            <div class="pd-indicador"><small>Pedidos em aberto</small><strong>${c.pedidos_abertos}</strong><small>${c.ultimo_pedido ? `último em ${dataBr(c.ultimo_pedido)}` : "—"}</small></div>
        </div>`;
}

function financeiro(f) {
    const p = f.financeiro;
    const cr = f.credito;
    const pagar = p.bloqueado ? bloqueado("Contas a pagar: sem permissão", p.mensagem) : `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>A pagar</small><strong>${moeda(p.a_pagar)}</strong><small>${p.titulos} título${p.titulos === 1 ? "" : "s"}${p.proximo ? ` · desde ${dataBr(p.proximo)}` : ""}</small></div>
            <div class="pd-indicador${p.vencido > 0 ? " alerta" : ""}"><small>Vencido</small><strong>${moeda(p.vencido)}</strong><small>${p.vencido > 0 ? `${p.titulos_vencidos} título${p.titulos_vencidos === 1 ? "" : "s"}` : "nada vencido"}</small></div>
            ${cr.bloqueado ? "" : `<div class="pd-indicador"><small>Crédito</small><strong>${moeda(cr.saldo)}</strong><small>${cr.lancamentos} lançamento${cr.lancamentos === 1 ? "" : "s"}</small></div>`}
        </div>`;
    return pagar + (cr.bloqueado ? `<div class="mt-1">${bloqueado("Crédito: sem permissão", cr.mensagem)}</div>` : "");
}

/** Avaliação de fornecedores (só com o parâmetro ligado): classe, IQF, mês e homologação. */
function avaliacao(av) {
    if (!av) return "";
    const mes = /^\d{4}-\d{2}/.test(String(av.periodo || "")) ? String(av.periodo).slice(0, 7).split("-").reverse().join("/") : "";
    return `
        <section class="pd-secao">
            <h3>Avaliação do fornecedor</h3>
            ${linha("Classe", seloAvaliacao(av))}
            ${av.classe ? linha("Mês avaliado", escapar(mes)) : linha("Situação", "Ainda sem recebimentos avaliados")}
            ${av.eliminatorio ? linha("Critério eliminatório", escapar(av.eliminatorio)) : ""}
            ${linha("Homologação", escapar(av.homologacao_rotulo || ""))}
        </section>`;
}

export function desenharResumo(f) {
    const fantasia = textoValido(f.nome_fantasia);
    const razao = textoValido(f.razao_social);
    const titulo = escapar(fantasia || razao);
    const selo = f.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>';
    const classe = f.avaliacao ? ` ${seloAvaliacao(f.avaliacao, { iqf: false })}` : "";
    const subtitulo = `${fantasia && razao && fantasia !== razao ? `${escapar(razao)}<br>` : ""}Cód. ${escapar(f.codigo)} · ${selo}${classe}`;
    const contatos = [
        telefone(f.telefone, "fa-phone", "Telefone"),
        telefone(f.celular, "fa-mobile-alt", "Celular"),
        f.email ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(f.email)}">${escapar(f.email)}</a></div>` : "",
    ].join("");
    const pessoa = f.contato && textoValido(f.contato.nome)
        ? `<div class="grid-subtitulo mt-1">Contato: ${escapar(f.contato.nome)}${textoValido(f.contato.setor) ? ` (${escapar(f.contato.setor)})` : ""}${telefoneValido(f.contato.celular || f.contato.telefone) ? ` · ${escapar(telefoneValido(f.contato.celular || f.contato.telefone))}` : ""}</div>`
        : "";
    const conta = [textoValido(f.banco) && !/^0+-?0*$/.test(f.banco) ? `Banco ${escapar(f.banco)}` : "", textoValido(f.agencia) ? `Ag. ${escapar(f.agencia)}` : "", textoValido(f.conta) ? `Conta ${escapar(f.conta)}` : ""].filter(Boolean).join(" · ");

    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha(f.tipo === "F" ? "CPF" : "CNPJ", `<span class="grid-numero">${escapar(f.cnpj)}</span>`)}
            ${linha("Inscrição estadual", escapar(textoValido(f.inscricao)))}
            ${linha("Atividade", escapar(ATIVIDADES[f.ativ_empr] || ""))}
            ${linha("Regime tributário", escapar(REGIMES[f.regime_tribut] || ""))}
            ${linha("Transportadora", escapar(textoValido(f.transportadora)))}
            ${linha("Cadastro", dataBr(f.data_cadastro))}
            ${f.agrup_chamadacap ? linha("Chamada de capital", f.agrup_chamadacap === "S" ? "Agrupa os imóveis" : "Cada imóvel separado") : ""}
        </section>
        <section class="pd-secao">
            <h3>Contato</h3>
            ${contatos || '<p class="text-muted mb-0">Sem telefone ou e-mail no cadastro.</p>'}
            ${pessoa}
        </section>
        ${avaliacao(f.avaliacao)}
        <section class="pd-secao"><h3>Compras</h3>${compras(f)}</section>
        <section class="pd-secao"><h3>Financeiro</h3>${financeiro(f)}</section>
        ${conta || textoValido(f.chave_pix) ? `<section class="pd-secao"><h3>Pagamento</h3>${linha("Conta", conta)}${linha("Chave PIX", escapar(textoValido(f.chave_pix)))}${linha("Titular", escapar(textoValido(f.titular)))}</section>` : ""}
        <section class="pd-secao"><h3>Endereço</h3>${endereco(f)}</section>`;

    const rodape = rodapePrevia({
        abrir: `${base()}/general/providers/view/${encodeURIComponent(f.codigo)}`,
        editar: linkPermitido(`${base()}/general/providers/edit/${encodeURIComponent(f.codigo)}`, "alterar"),
        menu: itensMenu(f),
    });
    return { titulo, subtitulo, corpo, rodape };
}
