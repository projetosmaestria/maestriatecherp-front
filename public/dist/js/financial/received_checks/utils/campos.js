import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";

/*
 * Campos de busca do cadastro e das janelas dos cheques recebidos (código escondido + texto "código - nome" + lupa).
 *   campoBusca(id, rotulo, { tipo, obrigatorio, ajuda, valor, texto, fixo })   HTML do campo
 *   ligarBuscas($container, aoMudar)   liga os [data-busca] do container à busca do tipo de cada um
 *   valorCampo($container, id)         código escolhido (número, código codificado) ou 0
 *   lerCmc7(texto)                     banco, agência, número e conta lidos pelo leitor de cheques (como a API)
 */

const codigoNome = (codigo, nome) => `${codigo} - ${nome || ""}`.trim();
export const textoConta = (c) => `${c.codigo} - ${c.nome}${c.banco ? ` (banco ${c.banco}${c.agencia ? `, ag. ${c.agencia}` : ""}${c.conta_corrente ? `, c/c ${c.conta_corrente}` : ""})` : ""}`;

export const BUSCAS = {
	plano: { ...configBuscaPlanoFinanceiro(), texto: textoPlanoFinanceiro },
	centro: {
		titulo: "Centro de custo", endpoint: "/centro_custo/", params: { ativo: "S" }, placeholder: "Nome ou código",
		ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => codigoNome(r.codigo, r.nome),
	},
	tipo: {
		titulo: "Tipo de recebimento / pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código",
		ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => codigoNome(r.codigo, r.nome),
	},
	empresa: {
		titulo: "Empresa", endpoint: "/empresa/", params: { situacao: "A" }, placeholder: "Código, nome, razão social ou CNPJ",
		ordem: { campo: "codigo", ordem: "asc" },
		item: (r) => ({ codigo: r.codigo, titulo: r.nome_fantasia || r.nome_reduz || r.razao_social, subtitulo: r.razao_social || "" }),
		texto: (r) => codigoNome(r.codigo, r.nome_fantasia || r.nome_reduz || r.razao_social),
	},
	conta: {
		titulo: "Conta ou caixa de origem", endpoint: "/cheque_recebido/contas", placeholder: "Nome, banco, agência, conta ou código",
		item: (c) => ({
			titulo: c.nome, subtitulo: [c.banco && `Banco ${c.banco}`, c.agencia && `Ag. ${c.agencia}`, c.conta_corrente && `C/C ${c.conta_corrente}`].filter(Boolean).join(" · "),
			detalhes: [{ icone: "fa-building", texto: c.empresa }, { icone: "fa-hashtag", texto: `cód. ${c.codigo}` }],
			selo: c.tipo === "C" ? { texto: "Caixa", cor: "info" } : null,
		}),
		texto: textoConta,
	},
	banco: {
		titulo: "Banco", endpoint: "/banco/", params: { ativo: "S" }, placeholder: "Código ou nome do banco",
		ordem: { campo: "codigo", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: r.codigo }), texto: (r) => r.codigo,
	},
	fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor" }), texto: textoFornecedor },
	cliente: { ...configBuscaCliente({ titulo: "Cliente" }), texto: textoCliente },
};

/** HTML do campo. `fixo`: só mostra o valor (sem lupa). `params`: parâmetros extras da busca (JSON no atributo). */
export function campoBusca(id, rotulo, { tipo = id, obrigatorio = false, ajuda = "", valor = "", texto = "", fixo = false, params = null, placeholder = "" } = {}) {
	const extras = params ? ` data-params='${escapar(JSON.stringify(params))}'` : "";
	return `
		<div class="form-group">
			<label for="${id}_texto"${obrigatorio ? ' class="obrigatorio"' : ""}>${rotulo}</label>
			<div class="input-group">
				<input type="hidden" id="${id}" value="${escapar(valor)}">
				<input type="text" id="${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="${escapar(placeholder || (fixo ? "" : obrigatorio ? "Clique para escolher" : "Opcional"))}"
					${fixo ? "" : `data-busca="${tipo}" data-campo="${id}"${extras}`}>
				${fixo ? "" : `<div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-busca="${tipo}" data-campo="${id}"${extras} aria-label="Buscar ${escapar(rotulo)}"><i class="fas fa-search"></i></button></div>`}
			</div>
			${ajuda ? `<div class="ajuda">${ajuda}</div>` : ""}
		</div>`;
}

// Código escolhido na busca: número, ou o código codificado como veio da API (instalações com códigos codificados)
export const codigoCampo = (v) => { const t = String(v ?? "").trim(); return /^\d+$/.test(t) ? Number(t) : (t || 0); };
export const valorCampo = ($c, id) => codigoCampo($c.find(`#${id}`).val());

export function definirCampo($c, id, tipo, registro) {
	$c.find(`#${id}`).val(registro ? registro.codigo : "");
	$c.find(`#${id}_texto`).val(registro ? BUSCAS[tipo].texto(registro) : "").removeClass("is-invalid");
}

/** Liga as lupas do container. aoMudar(id, registro) roda depois de escolher ou limpar. */
export function ligarBuscas($c, aoMudar = () => {}) {
	$c.on("click", "[data-busca]", function () {
		if ($(this).prop("disabled")) return;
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

/** Dígito do banco por módulo 11 (pesos 4, 3, 2), como o desktop e a API. */
export function digitoBanco(banco) {
	const soma = String(banco).split("").reduce((s, n, i) => s + Number(n) * [4, 3, 2][i], 0);
	const resto = 11 - (soma % 11);
	return resto >= 10 ? (resto === 10 ? "X" : "0") : String(resto);
}

/** Banco no formato 000-0: aceita "341" (dígito calculado), "3417" ou "341-7". */
export function normalizarBanco(v) {
	const d = String(v ?? "").replace(/[^\dXx]/g, "");
	if (d.length < 3 || !/^\d{3}/.test(d)) return String(v ?? "").trim();
	return `${d.slice(0, 3)}-${d.slice(3, 4).toUpperCase() || digitoBanco(d.slice(0, 3))}`;
}

/** CMC7 (<BBBAAAAD<CCCNNNNNNT>DKKKKKKKKKKD): banco, agência, número e conta; null se não for um CMC7 completo. */
export function lerCmc7(texto) {
	const d = String(texto || "").replace(/\D/g, "");
	if (d.length < 30) return null;
	const banco = d.slice(0, 3);
	return { banco: `${banco}-${digitoBanco(banco)}`, agencia: d.slice(3, 7), numero: d.slice(11, 17), conta: String(Number(d.slice(21, 29))) };
}

// Busca aberta por cima da janela da ação: fica na frente e, ao fechar, a página continua travada
if (!window.__chequesRecebidosModaisEmPilha) {
	window.__chequesRecebidosModaisEmPilha = true;
	$(document).on("shown.bs.modal", "#modal-busca-padrao", function () {
		if (!$("#modal-acao-registro").hasClass("show")) return;
		$(this).css("z-index", 1065);
		$(".modal-backdrop").last().css("z-index", 1060);
	});
	$(document).on("hidden.bs.modal", "#modal-busca-padrao", () => {
		if ($(".modal.show").length) $("body").addClass("modal-open");
	});
}
