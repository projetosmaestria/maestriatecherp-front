import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";

/*
 * Campos de busca dos formulários e janelas dos cheques emitidos (código escondido + texto "código - nome" + lupa).
 *   campoBusca(id, rotulo, { tipo, obrigatorio, ajuda, valor, texto, fixo })   HTML do campo
 *   ligarBuscas($container, aoMudar)   liga os [data-busca] do container à busca do tipo de cada um
 *   valorCampo($container, id)         código escolhido (número) ou 0
 */

const codigoNome = (codigo, nome) => `${codigo} - ${nome || ""}`.trim();
const textoConta = (c) => `${c.codigo} - ${c.nome}${c.banco ? ` (banco ${c.banco}${c.agencia ? `, ag. ${c.agencia}` : ""}${c.conta_corrente ? `, c/c ${c.conta_corrente}` : ""})` : ""}`;
export { textoConta };

export const BUSCAS = {
	plano: {
		titulo: "Plano financeiro", endpoint: "/plano_financeiro/", params: { ativo: "S", tipo: "O" }, placeholder: "Nome ou código",
		ordem: { campo: "nome", ordem: "asc" },
		item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.cod_contabil || "", selo: r.receita_despesa === "R" ? { texto: "Receita", cor: "success" } : r.receita_despesa === "D" ? { texto: "Despesa", cor: "danger" } : null }),
		texto: (r) => codigoNome(r.codigo, r.nome),
	},
	centro: {
		titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
		ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => codigoNome(r.codigo, r.nome),
	},
	tipo: {
		titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código",
		ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => codigoNome(r.codigo, r.nome),
	},
	empresa: {
		titulo: "Empresa", endpoint: "/empresa/", params: { situacao: "A" }, placeholder: "Código, nome, razão social ou CNPJ",
		ordem: { campo: "codigo", ordem: "asc" },
		item: (r) => ({ codigo: r.codigo, titulo: r.nome_fantasia || r.nome_reduz || r.razao_social, subtitulo: r.razao_social || "" }),
		texto: (r) => codigoNome(r.codigo, r.nome_fantasia || r.nome_reduz || r.razao_social),
	},
	conta: {
		titulo: "Conta", endpoint: "/cheque_emitido/contas", placeholder: "Nome, banco, agência, conta ou código",
		item: (c) => ({
			titulo: c.nome, subtitulo: [c.banco && `Banco ${c.banco}`, c.agencia && `Ag. ${c.agencia}`, c.conta_corrente && `C/C ${c.conta_corrente}`].filter(Boolean).join(" · "),
			detalhes: [{ icone: "fa-building", texto: c.empresa }, { icone: "fa-hashtag", texto: `cód. ${c.codigo}` }],
			selo: c.tipo === "C" ? { texto: "Caixa", cor: "info" } : null,
		}),
		texto: textoConta,
	},
	fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor" }), texto: textoFornecedor },
	cliente: { ...configBuscaCliente({ titulo: "Cliente" }), texto: textoCliente },
};

/** HTML do campo. `fixo`: só mostra o valor (sem lupa). `params`: parâmetros extras da busca (JSON no atributo). */
export function campoBusca(id, rotulo, { tipo = id, obrigatorio = false, ajuda = "", valor = "", texto = "", fixo = false, params = null, placeholder = "" } = {}) {
	return `
		<div class="form-group">
			<label for="${id}_texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
			<div class="input-group">
				<input type="hidden" id="${id}" value="${escapar(valor)}">
				<input type="text" id="${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${escapar(placeholder || (fixo ? "" : obrigatorio ? "Clique para escolher" : "Opcional"))}"
					${fixo ? "" : `data-busca="${tipo}" data-campo="${id}"${params ? ` data-params='${escapar(JSON.stringify(params))}'` : ""}`}>
				${fixo ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="${tipo}" data-campo="${id}"${params ? ` data-params='${escapar(JSON.stringify(params))}'` : ""} aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>`}
			</div>
			${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
		</div>`;
}

export const valorCampo = ($c, id) => Number($c.find(`#${id}`).val()) || 0;

export function definirCampo($c, id, tipo, registro) {
	$c.find(`#${id}`).val(registro ? registro.codigo : "");
	$c.find(`#${id}_texto`).val(registro ? BUSCAS[tipo].texto(registro) : "").removeClass("is-invalid");
}

/** Liga as lupas do container. aoMudar(id, registro) roda depois de escolher ou limpar. */
export function ligarBuscas($c, aoMudar = () => {}) {
	$c.on("click", "[data-busca]", function () {
		const tipo = $(this).data("busca");
		const id = $(this).data("campo");
		const extras = $(this).data("params") || {};
		const cfg = BUSCAS[tipo];
		abrirBusca({
			...cfg,
			params: { ...(cfg.params || {}), ...extras },
			aoSelecionar: (r) => { definirCampo($c, id, tipo, r); aoMudar(id, r); },
			aoLimpar: () => { definirCampo($c, id, tipo, null); aoMudar(id, null); },
			temValor: () => !!$c.find(`#${id}`).val(),
		});
	});
}

// Busca aberta por cima da janela da ação: fica na frente e, ao fechar, a página continua travada
if (!window.__chequesModaisEmPilha) {
	window.__chequesModaisEmPilha = true;
	$(document).on("shown.bs.modal", "#modal-busca-padrao", function () {
		if (!$("#modal-acao-registro").hasClass("show")) return;
		$(this).css("z-index", 1065);
		$(".modal-backdrop").last().css("z-index", 1060);
	});
	$(document).on("hidden.bs.modal", "#modal-busca-padrao", () => {
		if ($(".modal.show").length) $("body").addClass("modal-open");
	});
}
