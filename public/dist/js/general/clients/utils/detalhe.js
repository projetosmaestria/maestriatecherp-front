import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, telefoneValido, textoValido } from "./listagem.js";
import { itensMenu } from "./acoes.js";

/*
 * Prévia do cliente na listagem (painel lateral, helpers/painel_detalhe.js), com os dados de GET /cliente/:id/resumo:
 * identificação, contato (ligar, WhatsApp, e-mail), comercial, resumo de compras e financeiro e endereços com mapa.
 * Blocos sem permissão continuam visíveis e o clique mostra o aviso com o caminho para liberar.
 */

const ATIVIDADES = {
    D: "Distribuidora", I: "Indústria", R: "Revendedora", P: "Prestadora de serviços", O: "O.N.G.",
    M: "Órgão público municipal", E: "Órgão público estadual", F: "Órgão público federal", U: "Outro",
};
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const diasDesde = (d) => Math.max(0, Math.round((Date.now() - new Date(`${String(d).slice(0, 10)}T12:00:00`).getTime()) / 86400000));
const digitos = (t) => String(t || "").replace(/\D/g, "");
const cepValido = (c) => /[1-9]/.test(digitos(c));

async function carregarResumo(codigo) {
    const r = await api_requisicao("GET", `/cliente/${encodeURIComponent(codigo)}/resumo`);
    // 404 sem mensagem da API é rota inexistente (API desatualizada), não cliente inexistente
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    return r.dados;
}

function linha(rotulo, valor) {
    return valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "";
}

/** Telefone com ligação e, no celular (ou quando tem 11 dígitos), WhatsApp. */
function telefone(numero, icone, titulo) {
    const t = telefoneValido(numero);
    if (!t) return "";
    const d = digitos(t);
    const zap = d.length === 11 ? `<a class="btn btn-sm btn-outline-success py-0 ml-auto" href="https://wa.me/55${d}" target="_blank" rel="noopener" title="Conversar no WhatsApp"><i class="fab fa-whatsapp"></i></a>` : "";
    return `<div class="pd-contato"><i class="fas ${icone} fa-fw" title="${titulo}"></i><a href="tel:+55${d}">${escapar(t)}</a>${zap}</div>`;
}

function endereco(c, sufixo) {
    const campo = (nome) => textoValido(c[nome + sufixo]);
    const rua = [campo("endereco"), campo("numero")].filter(Boolean).join(", ");
    if (!rua && !campo("cidade")) return "";
    const local = [campo("bairro"), [campo("cidade"), campo("estado")].filter(Boolean).join("/")].filter(Boolean).join(" · ");
    const cep = cepValido(c["cep" + sufixo]) ? `CEP ${escapar(c["cep" + sufixo])}` : "";
    const busca = encodeURIComponent([rua, campo("bairro"), campo("cidade"), campo("estado")].filter(Boolean).join(", "));
    return `
        <div class="mb-1">${escapar(rua)}${campo("complemento") ? ` <span class="text-muted">— ${escapar(campo("complemento"))}</span>` : ""}</div>
        <div class="grid-subtitulo">${escapar(local)}${cep ? ` · ${cep}` : ""}</div>
        <div class="mt-1" style="display:flex;gap:.4rem">
            <a class="btn btn-sm btn-light border" href="https://www.google.com/maps/search/?api=1&query=${busca}" target="_blank" rel="noopener"><i class="fas fa-map-marker-alt mr-1"></i>Ver no mapa</a>
            <a class="btn btn-sm btn-light border" href="https://www.google.com/maps/dir/?api=1&destination=${busca}" target="_blank" rel="noopener"><i class="fas fa-route mr-1"></i>Traçar rota</a>
        </div>`;
}

function enderecos(c) {
    const lista = [["Principal", ""], ["Cobrança", "_c"], ["Entrega", "_e"]].map(([nome, s]) => [nome, endereco(c, s)]).filter(([, html]) => html);
    if (!lista.length) return '<p class="text-muted mb-0">Sem endereço no cadastro.</p>';
    if (lista.length === 1) return lista[0][1];
    return `
        <ul class="nav nav-pills nav-sm mb-2" role="tablist" style="gap:.25rem">
            ${lista.map(([nome], i) => `<li class="nav-item"><a class="nav-link py-1 px-2${i ? "" : " active"}" data-toggle="pill" href="#pd_end_${i}" role="tab">${nome}</a></li>`).join("")}
        </ul>
        <div class="tab-content">${lista.map(([, html], i) => `<div class="tab-pane fade${i ? "" : " show active"}" id="pd_end_${i}" role="tabpanel">${html}</div>`).join("")}</div>`;
}

/** Bloco bloqueado: aparece, e o clique mostra o aviso com o caminho da permissão (vindo da API). */
function bloqueado(texto, mensagem) {
    const aviso = escapar(mensagem || "");
    return `<a href="#" class="pd-bloqueado" data-sem-permissao="${aviso}"><i class="fas fa-lock mr-1"></i>${texto}</a>`;
}

function resumoCompras(c) {
    if (c.compras.bloqueado) return bloqueado("Última compra: sem permissão", c.compras.mensagem);
    if (!c.compras.ultima) return '<p class="text-muted mb-0">Nenhuma compra registrada.</p>';
    const dias = diasDesde(c.compras.ultima);
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador${dias > 180 ? " alerta" : ""}"><small>Última compra</small><strong>${dataBr(c.compras.ultima)}</strong><small>${dias === 0 ? "hoje" : `há ${dias} dia${dias === 1 ? "" : "s"}`}</small></div>
            <div class="pd-indicador"><small>Valor da última</small><strong>${moeda(c.compras.valor_ultima)}</strong>${c.compras.primeira ? `<small>cliente desde ${dataBr(c.compras.primeira).slice(3)}</small>` : ""}</div>
        </div>`;
}

function resumoFinanceiro(c) {
    const f = c.financeiro;
    if (f.bloqueado) return bloqueado("Financeiro: sem permissão", f.mensagem);
    return `
        <div class="pd-indicadores">
            <div class="pd-indicador"><small>A receber</small><strong>${moeda(f.a_receber)}</strong><small>${f.titulos} título${f.titulos === 1 ? "" : "s"} em aberto</small></div>
            <div class="pd-indicador${f.vencido > 0 ? " alerta" : ""}"><small>Vencido</small><strong>${moeda(f.vencido)}</strong><small>${f.vencido > 0 ? `${f.titulos_vencidos} título${f.titulos_vencidos === 1 ? "" : "s"} · desde ${dataBr(f.vencido_desde)}` : "nada vencido"}</small></div>
            <div class="pd-indicador"><small>Crédito</small><strong>${moeda(f.credito)}</strong><small>liberado ${moeda(f.credito_liberado)}</small></div>
        </div>
        ${f.so_os_seus ? '<p class="grid-subtitulo mt-1 mb-0">Só os títulos em que você é o vendedor.</p>' : ""}`;
}

function desenharResumo(c) {
    const base = window.base_url || "";
    const fantasia = textoValido(c.apelido);
    const titulo = escapar(fantasia || c.nome);
    const selos = [
        c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>',
        c.bloqueado === "S" ? `<span class="badge badge-danger" title="${escapar(c.bloqueio_motivo || "")}">Bloqueado</span>` : "",
        c.consumidor_final === "S" ? '<span class="badge badge-light border">Consumidor final</span>' : "",
    ].filter(Boolean).join(" ");
    const subtitulo = `${fantasia && fantasia !== c.nome ? `${escapar(c.nome)}<br>` : ""}Cód. ${escapar(c.codigo)} · ${selos}`;

    const contatos = [
        telefone(c.telefone, "fa-phone", "Telefone comercial"),
        telefone(c.celular, "fa-mobile-alt", "Celular"),
        telefone(c.telefone_res, "fa-home", "Telefone residencial"),
        c.email ? `<div class="pd-contato"><i class="fas fa-envelope fa-fw"></i><a href="mailto:${escapar(c.email)}">${escapar(c.email)}</a></div>` : "",
    ].join("");
    const contato = c.contato && textoValido(c.contato.nome)
        ? `<div class="grid-subtitulo mt-1">Contato: ${escapar(c.contato.nome)}${c.contato.setor ? ` (${escapar(c.contato.setor)})` : ""}${telefoneValido(c.contato.celular || c.contato.telefone) ? ` · ${escapar(telefoneValido(c.contato.celular || c.contato.telefone))}` : ""}</div>`
        : "";

    const corpo = `
        <section class="pd-secao">
            <h3>Identificação</h3>
            ${linha(c.tipo === "F" ? "CPF" : "CNPJ", `<span class="grid-numero">${escapar(c.doc)}</span>`)}
            ${linha(c.tipo === "F" ? "RG" : "Inscrição estadual", escapar(textoValido(c.rg)))}
            ${linha("Atividade", escapar(ATIVIDADES[c.ativ_empr] || ""))}
            ${linha("Cadastro", dataBr(c.data_cadastro))}
        </section>
        <section class="pd-secao">
            <h3>Contato</h3>
            ${contatos || '<p class="text-muted mb-0">Sem telefone ou e-mail no cadastro.</p>'}
            ${contato}
        </section>
        <section class="pd-secao">
            <h3>Comercial</h3>
            ${linha("Vendedor", escapar(c.vendedor || "—"))}
            ${linha("Rede/grupo", escapar(c.rede_grupo || ""))}
            ${linha("Tabela de preços", escapar(c.tabela_precos || ""))}
            ${linha("Forma de pagamento", escapar(c.forma_pagamento || ""))}
        </section>
        <section class="pd-secao"><h3>Compras</h3>${resumoCompras(c)}</section>
        <section class="pd-secao"><h3>Financeiro</h3>${resumoFinanceiro(c)}</section>
        ${Array.isArray(c.filiais) ? '<p class="grid-subtitulo mt-n2 mb-3 px-3"><i class="fas fa-building mr-1" aria-hidden="true"></i>Compras e financeiro só das empresas liberadas para você em Colaboradores &gt; Liberação de filial.</p>' : ""}
        <section class="pd-secao"><h3>Endereços</h3>${enderecos(c)}</section>`;

    // Sem a permissão Alterar (001.03) o botão continua visível e mostra o aviso
    const rodape = `
        <a href="${base}/general/clients/view/${encodeURIComponent(c.codigo)}" class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>Abrir cadastro</a>
        <a ${linkPermitido(`${base}/general/clients/edit/${encodeURIComponent(c.codigo)}`, "alterar")} class="btn btn-light border"><i class="fas fa-pen mr-1"></i>Editar</a>
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-cliente">${itensMenu(c)}</div>
        </div>`;
    return { titulo, subtitulo, corpo, rodape };
}

export { carregarResumo, desenharResumo };
