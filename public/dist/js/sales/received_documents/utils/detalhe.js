import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, base, moeda, dataBr, qtd } from "../../../helpers/acoes_registro.js";
import { menuAcoes, motivoSemDanfe, motivoSemXml, motivoSemLancar } from "./acoes.js";
import { registros, seloTipo, seloSituacao, seloManifesto, chaveFormatada, htmlPrazo } from "./listagem.js";

/*
 * Prévia do documento recebido (GET /dfe/documentos/:id): identificação, prazos, eventos da manifestação e, na NF-e,
 * a conferência para o lançamento da entrada (fornecedor e produtos, na ordem de busca do desktop); no CT-e, as partes e
 * os documentos transportados.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const ou = (v) => (v === null || v === undefined || v === "" ? "—" : escapar(v));

function htmlPrazos(d) {
    const p = d.prazos || {};
    const partes = [];
    if (d.tipo === "CTE") {
        if (p.desacordo_ate) partes.push(linha("Desacordo até", `${dataBr(p.desacordo_ate)}`));
    } else {
        if (p.ciencia_ate) partes.push(linha("Ciência até", dataBr(p.ciencia_ate)));
        if (p.conclusiva_ate) partes.push(linha("Conclusiva até", dataBr(p.conclusiva_ate)));
    }
    if (p.pendente) partes.push(linha("Pendente", htmlPrazo(p)));
    else if (p.ciencia_vencida) partes.push('<p class="small text-muted mb-0 mt-1">O prazo da ciência venceu: a SEFAZ não aceita mais a ciência desta nota. A manifestação conclusiva (confirmação, desconhecimento ou operação não realizada) continua aceita até a data acima.</p>');
    return partes.join("");
}

function htmlEventos(d) {
    if (!d.eventos.length) return '<p class="small text-muted mb-0">Nenhuma manifestação registrada.</p>';
    return `<ul class="list-unstyled small mb-0">${d.eventos.map((e) => `
        <li class="border-bottom py-1">
            <div class="d-flex justify-content-between" style="gap:.5rem"><strong>${escapar(e.rotulo)}</strong><span class="text-muted text-nowrap">${escapar(dataBr(e.quando))}</span></div>
            <div class="text-muted">${escapar(e.origem)}${e.usuario ? ` · ${escapar(e.usuario)}` : ""}${e.protocolo ? ` · protocolo ${escapar(e.protocolo)}` : ""}${e.cstat ? ` · ${escapar(e.cstat)}` : ""}</div>
            ${e.justificativa ? `<div>Justificativa: ${escapar(e.justificativa)}</div>` : ""}
        </li>`).join("")}</ul>`;
}

function htmlConferencia(d) {
    const fornecedor = d.fornecedor
        ? linha("Fornecedor", `<span class="text-success"><i class="fas fa-check mr-1"></i>${escapar(`${d.fornecedor.codigo} - ${d.fornecedor.nome}`)}</span>`)
        : linha("Fornecedor", '<span class="text-danger"><i class="fas fa-times mr-1"></i>Sem cadastro</span>');
    const pend = d.pendencias.length ? `<ul class="small text-warning pl-3 mb-2">${d.pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` : '<p class="small text-success mb-2"><i class="fas fa-check mr-1"></i>Fornecedor e produtos cadastrados.</p>';
    const itens = d.itens.length ? `<div class="pd-exemplos">${d.itens.map((i) => linha(
        `<span class="pd-produto">${escapar(`${i.item}. ${i.descricao}`)}</span><br><small class="text-muted">cód. ${escapar(i.codigo)} · ${qtd(i.quantidade)} ${escapar(i.unidade)} · ${moeda(i.total)}</small>`,
        i.cadastrado ? `<span class="badge badge-success" title="${escapar(i.produto ? `${i.produto.codigo} - ${i.produto.descricao}` : "")}">${escapar(i.achado_por)}</span>` : '<span class="badge badge-danger">sem cadastro</span>',
    )).join("")}</div>` : "";
    return `${fornecedor}${pend}${itens}`;
}

function htmlCte(d) {
    const c = d.cte;
    const pessoa = (rotulo, p) => (p && (p.nome || p.doc) ? linha(rotulo, `${escapar(p.nome)}<br><small class="text-muted">${escapar(p.doc)}</small>`) : "");
    const partes = c ? [linha("Trajeto", `${escapar(c.inicio)} → ${escapar(c.fim)}`), pessoa("Remetente", c.remetente), pessoa("Destinatário", c.destinatario), pessoa("Expedidor", c.expedidor),
        pessoa("Recebedor", c.recebedor), linha("Valor da carga", moeda(c.valor_carga)), c.produto ? linha("Produto", escapar(c.produto)) : ""].join("")
        : [linha("Remetente", ou(d.cte_remetente)), linha("Destinatário", ou(d.cte_destinatario))].join("");
    const docs = d.documentos_cte.length ? `<div class="small text-muted mt-2 mb-1">Documentos transportados:</div><ul class="list-unstyled small text-monospace mb-0">${d.documentos_cte.map((x) => `<li>${escapar(chaveFormatada(x))}</li>`).join("")}</ul>` : "";
    return partes + docs;
}

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    const avisoEmpresa = !d.empresa_web && d.motivo_desktop ? `<div class="alert alert-light border small mb-2"><i class="fas fa-info-circle mr-1"></i>${escapar(d.motivo_desktop)}</div>` : "";
    const avisoXml = d.tipo === "NFE" && !d.xml_completo ? '<div class="alert alert-light border small mb-2"><i class="fas fa-file-code mr-1"></i>Só o resumo da NF-e está gravado: os itens e a conferência dos produtos aparecem depois de baixar o XML completo (exige a ciência ou a confirmação).</div>' : "";
    const identificacao = [
        linha("Chave", `<span class="text-monospace small">${escapar(chaveFormatada(d.chave))}</span>`),
        linha("Número / série", `${escapar(d.numero)}${d.serie ? ` / ${escapar(d.serie)}` : ""}`),
        linha("Emissão", escapar(dataBr(d.emissao))), linha("Autorização", ou(dataBr(d.autorizacao))), linha("Valor", moeda(d.valor)),
        linha("Empresa", escapar(d.empresa_nome)), linha("NSU", ou(d.nsu)), linha("Protocolo", ou(d.protocolo)),
        d.nota ? linha("Nota no Maestria ERP", `<a href="${base()}/financial/billings/view/${d.nota.codigo}">${escapar(`${d.nota.serie}/${d.nota.numero}`)}</a>`) : "",
    ].join("");
    // Sem o XML, o botão fica acinzentado; o clique (e o título) explica o motivo
    const botao = (motivo, href, classe, icone, texto) => (motivo
        ? `<a href="#" class="btn ${classe}" style="opacity:.6" aria-disabled="true" data-indisponivel="${escapar(motivo)}" title="${escapar(motivo)}"><i class="fas ${icone} mr-1"></i>${texto}</a>`
        : `<a href="${href}" target="_blank" rel="noopener" class="btn ${classe}"><i class="fas ${icone} mr-1"></i>${texto}</a>`);
    const pedirCompleto = d.tipo === "NFE" && !d.danfe_disponivel && d.empresa_web;
    // Lançar a entrada aparece quando o documento está pronto; o motivo de não estar fica no menu "Mais ações"
    const avisoLancar = avisoPermissao("lancar");
    const lancar = motivoSemLancar(d) ? "" : `<a href="#" ${avisoLancar ? `data-sem-permissao="${escapar(avisoLancar)}"` : `data-acao-dfe="lancar" data-codigo="${d.id}"`} class="btn btn-primary"><i class="fas fa-file-import mr-1"></i>${d.tipo === "CTE" ? "Lançar o frete" : "Lançar a entrada"}</a>`;
    const botoes = [
        lancar,
        pedirCompleto ? `<a href="#" data-acao-dfe="xml_completo" data-codigo="${d.id}" class="btn btn-primary"><i class="fas fa-cloud-download-alt mr-1"></i>Baixar XML completo</a>` : "",
        d.tipo === "NFE" && !pedirCompleto ? botao(motivoSemDanfe(d), `${base()}/sales/received_documents/danfe/${d.id}`, lancar ? "btn-light border" : "btn-primary", "fa-file-pdf", "Ver DANFE") : "",
        botao(motivoSemXml(d), `${base()}/sales/received_documents/xml/${d.id}`, "btn-light border", "fa-file-code", "Baixar XML"),
    ].join("");
    return {
        titulo: escapar(d.emitente || "(sem nome)"),
        subtitulo: `${seloTipo(d.tipo)} ${seloSituacao(d.situacao)} ${seloManifesto(d)} <span class="ml-1">${escapar(d.emitente_doc)}</span>`,
        corpo: [
            avisoEmpresa, avisoXml,
            bloco("Documento", identificacao),
            bloco("Prazos", htmlPrazos(d)),
            bloco("Manifestação", htmlEventos(d)),
            d.tipo === "NFE" ? bloco("Conferência para o lançamento", htmlConferencia(d)) : bloco("Transporte", htmlCte(d)),
        ].join(""),
        rodape: `${botoes}
            <div class="btn-group dropup w-100">
                <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                <div class="dropdown-menu w-100 menu-acoes-registro">${menuAcoes(d)}</div>
            </div>`,
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "documentos_recebidos",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/dfe/documentos/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
