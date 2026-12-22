import { escapar, base, moeda, dataBr } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Peças das telas Débitos de CBS e Créditos de CBS/IBS para os pagamentos da Receita ligados à nota: o bloco da prévia
 * e o atalho para a tela Pagamentos de CBS já filtrada. A .tela de cada página grava data-aviso-pagamentos (1063.01).
 * Tudo tolera o campo ausente (banco sem o script dos pagamentos).
 */

const numeroDarf = (n) => String(n || "").replace(/^(\d{2})(\d{2})(\d{5})(\d{7})(\d)$/, "$1.$2.$3.$4-$5");
const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;

/** Abre Pagamentos de CBS filtrada pelo texto (chave da nota ou número do DARF) e, se informada, pela origem. */
export function abrirPagamentos(texto, origem = "") {
    const aviso = avisoPermissao("pagamentos");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6" }); return; }
    try {
        sessionStorage.setItem("pagamentos_cbs_filtros", JSON.stringify({ texto: String(texto || ""), origem, de: "", ate: "", situacao: "", empresa: "" }));
        sessionStorage.removeItem("pagamentos_cbs_filtro_avancado");
    } catch (e) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/accounting/cbs_payments`;
}

/** Lista de recolhimentos (array ou { data }) como lista. */
export const listaRecolhimentos = (v) => (Array.isArray(v) ? v : v && Array.isArray(v.data) ? v.data : []);

/** Linhas da prévia para os pagamentos de uma nota (GET /pagamento_cbs/nota/:chave). */
export function htmlRecolhimentos(lista, chave) {
    const itens = listaRecolhimentos(lista);
    if (!itens.length) return "";
    return `${itens.map((p) => linha(
        `DARF nº ${escapar(numeroDarf(p.numero_darf) || "—")}<br><small class="text-muted">${[p.origem_rotulo ? escapar(p.origem_rotulo) : "", p.data_arrecadacao ? `arrecadado em ${dataBr(p.data_arrecadacao)}` : "", p.situacao_rotulo ? escapar(p.situacao_rotulo) : ""].filter(Boolean).join(" · ")}</small>${p.abatido !== undefined && p.abatido !== null ? `<br><small class="${Number(p.abatido) + 0.05 < Number(p.principal ?? p.total) ? "text-warning" : "text-success"}">Abatido do fornecedor: ${moeda(p.abatido)}</small>` : ""}`,
        moeda(p.total ?? p.valor),
    )).join("")}${chave ? `<a href="#" class="small text-primary font-weight-bold" data-ver-pagamentos="${escapar(chave)}"><i class="fas fa-receipt mr-1"></i>Ver em Pagamentos de CBS</a>` : ""}`;
}

/** Bloco "Recolhido pelo cliente" de Débitos de CBS (recolhido_cliente: { valor, data, numero_darf, receber_aberto }). */
export function htmlRecolhidoCliente(r, chave) {
    const x = r && r.recolhido_cliente;
    if (!x) return "";
    const aberto = x.receber_aberto || r.receber_aberto;
    return [
        linha("Valor recolhido", moeda(x.valor)), x.data ? linha("Arrecadação", dataBr(x.data)) : "",
        x.numero_darf ? linha("Número do DARF", `<span class="grid-numero">${escapar(numeroDarf(x.numero_darf))}</span>`) : "",
        aberto ? '<div class="alert alert-warning small mb-1 mt-1"><i class="fas fa-exclamation-triangle mr-1"></i>O título a receber desta nota está em aberto sem o desconto da CBS que o cliente já recolheu.</div>' : "",
        `<a href="#" class="small text-primary font-weight-bold" data-ver-pagamentos="${escapar(chave || x.numero_darf || "")}" data-origem="RECOLHIDO_POR_CLIENTE"><i class="fas fa-receipt mr-1"></i>Ver em Pagamentos de CBS</a>`,
    ].join("");
}

if (!window.__verPagamentosCbs) {
    window.__verPagamentosCbs = true;
    $(document).on("click", "[data-ver-pagamentos]", function (e) {
        e.preventDefault();
        abrirPagamentos(String($(this).attr("data-ver-pagamentos")), String($(this).attr("data-origem") || ""));
    });
}
