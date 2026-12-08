import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloStatus, quando } from "./listagem.js";

/*
 * Prévia da solicitação de viagem na listagem (GET /solicitacao_viagem/:id): viagem, despesas, adiantamento,
 * aprovação/rejeição e o pagamento gerado, sem sair da grid (as abas Observações e Motivo Rejeição do desktop).
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const texto = (t) => `<span style="white-space:pre-wrap">${escapar(t)}</span>`;

function desenhar(s) {
    const despesas = (s.itens || []).map((i) => linha(`${escapar(i.descricao)}<br><small class="text-muted">${i.quantidade} × ${moeda(i.valor_unitario)}</small>`, moeda(i.valor_total))).join("");
    const pag = s.pagamento_dados;
    const aberta = s.status === "AGUARDANDO";
    const podeAlterar = aberta && !avisoPermissao("solicitar");
    return {
        titulo: escapar(s.destino),
        subtitulo: [`N.º ${escapar(s.codigo)}`, seloStatus(s)].join(" · "),
        corpo: [
            bloco("Viagem", [
                linha("Solicitante", `${escapar(s.colaborador_nome)} <small class="text-muted">(${escapar(s.colaborador)})</small>`),
                linha("Empresa", escapar(s.empresa_nome || s.empresa)),
                linha("Saída", quando(s.data_saida, s.hora_saida) || "—"),
                linha("Retorno", quando(s.data_retorno, s.hora_retorno) || "—"),
                s.dias ? linha("Dias", String(s.dias)) : "",
                linha("Veículo", s.solicita_veiculo === "S" ? escapar(s.veiculo_descricao || "A definir") : "Não"),
                linha("Solicitada em", dataBr(s.cadastro) + (s.cadastrado_por_nome && s.cadastrado_por !== s.colaborador ? ` por ${escapar(s.cadastrado_por_nome)}` : "")),
            ].join("")),
            bloco(`Despesas (${(s.itens || []).length})`, despesas + linha("<b>Valor das despesas</b>", `<b>${moeda(s.valor_total)}</b>`)),
            bloco("Adiantamento", [
                linha("Solicita adiantamento", s.solicita_adiantamento === "S" ? "Sim" : "Não"),
                s.plano ? linha("Plano financeiro", escapar(`${s.plano} - ${s.plano_nome}`)) : "",
                s.centro ? linha("Centro de custo", escapar(`${s.centro} - ${s.centro_nome}`)) : "",
                s.tipo_pagamento && !aberta ? linha("Tipo de pagamento", escapar(s.tipo_pagamento_nome || s.tipo_pagamento)) : "",
                s.conta && !aberta ? linha("Conta", escapar(`${s.conta} - ${s.conta_nome || ""}`)) : "",
                pag ? linha("Contas a pagar", `<a href="${base()}/financial/payments/view/${pag.codigo}" target="_blank" rel="noopener">${pag.codigo}</a> · ${moeda(pag.valor)}${pag.data_pagamento ? ` · pago em ${dataBr(pag.data_pagamento)}` : " · em aberto"}`) : "",
            ].join("")),
            !aberta ? bloco(s.status === "REJEITADA" ? "Rejeição" : "Aprovação", [
                linha("Em", dataBr(s.alteracao) || "—"),
                linha("Por", escapar(s.alterado_por_nome) || "—"),
                s.status === "REJEITADA" ? linha("Motivo", texto(s.motivo_rejeicao) || "—") : "",
            ].join("")) : "",
            s.observacao ? bloco("Observações", `<p class="mb-0">${texto(s.observacao)}</p>`) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/financial/travel_requests/${podeAlterar ? "edit" : "view"}/${s.codigo}`,
            rotuloAbrir: podeAlterar ? "Abrir solicitação" : "Ver solicitação",
            editar: null,
            menu: menuAcoes(s),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "solicitacao_viagem",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/solicitacao_viagem/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
