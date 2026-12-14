import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";
import { dataHoraBr, seloSituacao, seloEfeito, textoNota } from "./listagem.js";

/*
 * Prévia da ocorrência (painel lateral, helpers/painel_detalhe.js) com GET /ocorrencias_entrega/:id: a ocorrência, a nota
 * e o pedido, as datas do rastreio (previsão, coleta e entrega) e a linha do tempo da nota (todo o histórico do rastreio,
 * de qualquer origem: arquivo OCOREN, manual, integrações...). Pendente: "Vincular à nota" no rodapé.
 * O título mostra a nota vinculada (número/série fiscal); quando a série que veio no arquivo é outra (vínculo manual a
 * uma nota de outra série), ela aparece em "Série no arquivo".
 */

export async function carregarResumo(id) {
    const r = await api_requisicao("GET", `/ocorrencias_entrega/${encodeURIComponent(id)}`);
    if (!r.ok) throw { status: r.status, mensagem: r.mensagem || "Não foi possível carregar a prévia agora. Tente novamente; se continuar, avise o suporte." };
    lembrar(r.dados.data);
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const ORIGENS = { ARQUIVO_OCORREN: "Arquivo OCOREN", SAX_MANUAL: "Manual", SAX_AUTOMATICO: "Automático", API: "API", INTEGRACAO: "Integração", ARQUIVO_CONEMB: "Arquivo CONEMB" };
const cnpj = (t) => { const d = String(t || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); return d.length === 14 ? d.replace(/^([0-9A-Z]{2})([0-9A-Z]{3})([0-9A-Z]{3})([0-9A-Z]{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d; }; // CNPJ alfanumérico: letras ficam

function linhaTempo(o, eventos) {
    if (!o.nota_id) return '<p class="text-muted mb-0">A linha do tempo aparece quando a ocorrência estiver vinculada a uma nota.</p>';
    if (!eventos.length) return '<p class="text-muted mb-0">Nenhum registro no rastreio desta nota.</p>';
    const atual = String(o.descricao || "").slice(0, 2);
    return `<ol class="oe-linha-tempo">${eventos.map((h) => `
        <li class="${String(h.tipo || "").startsWith(atual) && String(h.data_hora || "").slice(0, 16) === String(o.data_hora || "").slice(0, 16) ? "atual" : ""}">
            <div class="grid-titulo" style="font-size:.85rem">${escapar(h.tipo || h.descricao || "")}</div>
            <div class="grid-subtitulo">${escapar(dataHoraBr(h.data_hora || h.registrado_em))} · ${escapar(ORIGENS[h.origem] || h.origem || "")}${h.usuario ? ` · ${escapar(h.usuario)}` : ""}</div>
            ${h.descricao && h.descricao !== h.tipo ? `<div class="small">${escapar(h.descricao)}</div>` : ""}
        </li>`).join("")}</ol>`;
}

export function desenharResumo({ data: o, linha_tempo: eventos = [] }) {
    const titulo = `${o.numero_nf ? `NF ${escapar(textoNota(o))}` : "Ocorrência"} ${seloSituacao(o)}`;
    const subtitulo = `${escapar(o.descricao)} · ${escapar(dataHoraBr(o.data_hora))}`;
    const pendente = o.situacao !== "A";
    const corpo = `
        ${pendente ? `<div class="alert alert-warning py-2 small"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(o.mensagem || o.situacao_texto)} Use <strong>Vincular à nota</strong> ou <strong>Procurar a nota de novo</strong>.</div>`
            : o.mensagem ? `<div class="alert alert-info py-2 small"><i class="fas fa-info-circle mr-1"></i>${escapar(o.mensagem)}</div>` : ""}
        <section class="pd-secao">
            <h3>Ocorrência</h3>
            ${linha("Efeito", seloEfeito(o.efeito, o.efeito_texto))}
            ${linha("Texto da transportadora", escapar(o.texto_livre))}
            ${linha("Observação", escapar(o.observacao_texto))}
            ${linha("Conhecimento (CT-e)", o.ct_numero ? `<span class="grid-numero">${escapar([o.ct_filial, o.ct_serie, o.ct_numero].filter((x) => String(x || "").trim()).join(" / "))}</span>` : "")}
            ${linha("Redespacho", escapar([cnpj(o.redespacho_cnpj), o.redespacho_texto].filter(Boolean).join(" · ")))}
        </section>
        <section class="pd-secao">
            <h3>Nota e pedido</h3>
            ${linha("Nota", o.nota_id ? `<span class="grid-numero">${escapar(textoNota(o))}</span>` : "")}
            ${linha("Série no arquivo", o.serie_diferente ? `<span class="grid-numero">${escapar(o.serie_arquivo)}</span> <span class="text-muted">(a nota vinculada é da série ${escapar(o.serie)})</span>` : "")}
            ${linha("Empresa", escapar(o.empresa_nome) || `<span class="text-muted">CNPJ ${escapar(cnpj(o.cnpj_emissor))} não é empresa do sistema</span>`)}
            ${linha("Cliente", escapar(o.cliente_nome))}
            ${linha("Pedido", o.pedido_id ? `<a href="${base()}/sales/details_view/${encodeURIComponent(o.pedido_id)}">${escapar(o.pedido_id)}</a>` : "")}
            ${linha("Vendedor", escapar(o.vendedor_nome))}
            ${linha("Transportadora", escapar(o.transportadora_nome || cnpj(o.transportadora_cnpj)))}
        </section>
        ${o.nota_id ? `<section class="pd-secao">
            <h3>Rastreio da nota</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Previsão</small><strong>${escapar(dataHoraBr(o.previsao)) || "—"}</strong></div>
                <div class="pd-indicador"><small>Coleta</small><strong>${escapar(dataHoraBr(o.coleta)) || "—"}</strong></div>
                <div class="pd-indicador"><small>Entrega</small><strong>${escapar(dataHoraBr(o.entrega)) || "—"}</strong></div>
            </div>
        </section>` : ""}
        <section class="pd-secao"><h3>Linha do tempo da nota</h3>${linhaTempo(o, eventos)}</section>
        <section class="pd-secao">
            <h3>Arquivo</h3>
            ${linha("Nome", escapar(o.nome_arquivo))}
            ${linha("Layout", escapar(o.layout ? `OCOREN ${o.layout}` : ""))}
            ${linha("Importado", escapar([dataHoraBr(o.importado_em), o.usuario_nome].filter(Boolean).join(" · ")))}
            ${linha("Linha do arquivo", escapar(o.linha))}
        </section>`;
    const principal = o.nota_id
        ? `<a href="${base()}/financial/billings/view/${encodeURIComponent(o.nota_id)}" class="btn btn-primary"><i class="fas fa-external-link-alt mr-1"></i>Abrir a nota</a>`
        : `<button type="button" class="btn btn-primary" data-acao-ocorrencia="vincular" data-codigo="${escapar(o.id)}"><i class="fas fa-link mr-1"></i>Vincular à nota</button>`;
    const rodape = `
        ${principal}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(o)}</div>
        </div>`;
    return { titulo, subtitulo, corpo, rodape };
}
