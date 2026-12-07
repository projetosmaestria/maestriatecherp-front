import { itensMenu, abrirTelaFiltrada, condicaoEm } from "../../../helpers/acoes_registro.js";
import { config, tipoDaTela } from "./config.js";

/*
 * "Mais ações" da linha da grid (botão ▾ ao lado de "Ver"). O desktop não tem menu de contexto nestas consultas;
 * os atalhos abrem as telas relacionadas já filtradas pelo registro (filtro avançado gravado no sessionStorage):
 *   Mídia     → Eventos desta mídia, Clientes desta mídia
 *   Campanha  → Eventos da campanha, Clientes da campanha
 *   Evento    → Clientes do evento
 * Sem a permissão da tela de destino (Eventos 195.01, Clientes 001.01) o item aparece e o clique mostra o aviso.
 */

// Campo do filtro avançado de Clientes (lista pelo código da mídia/campanha/evento do cliente)
const CAMPO_CLIENTE = { midia: "midia", campanha: "campanha", evento: "evento" };

export function menuAcoes(r) {
    const tipo = tipoDaTela();
    const { singular } = config(tipo);
    const de = tipo === "midia" ? "desta" : tipo === "campanha" ? "da" : "do";
    const itens = [];
    if (tipo !== "evento") itens.push(["eventos", "fa-calendar-check", `Eventos ${de} ${singular}`, { permissao: "eventos" }]);
    itens.push(["clientes", "fa-users", `Clientes ${de} ${singular}`, { permissao: "clientes" }]);
    return itensMenu([["Abrir já filtrado", itens]], { atributo: "acao-crm", codigo: r.codigo });
}

/** Liga os itens do menu (uma vez por tela). `registro(codigo)` devolve os dados da linha. */
export function ligarAcoes(registro) {
    const tipo = tipoDaTela();
    $(document).on("click", "[data-acao-crm]", function (e) {
        e.preventDefault();
        const r = registro(String($(this).data("codigo")));
        if (!r) return;
        const acao = $(this).data("acao-crm");
        if (acao === "eventos") {
            return abrirTelaFiltrada({ chave: "crm_eventos", rota: "crm/eventos", condicao: condicaoEm(tipo, r.codigo, r.descricao), filtros: { situacao: "" } });
        }
        if (acao === "clientes") {
            return abrirTelaFiltrada({ chave: "clientes", rota: "general/clients", condicao: condicaoEm(CAMPO_CLIENTE[tipo], r.codigo, r.descricao), filtros: { ativo: "" } });
        }
    });
}
