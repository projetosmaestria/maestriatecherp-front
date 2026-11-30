import { avisoPermissao } from "../../../helpers/permissao.js";
import { base, abrirTelaFiltrada, condicaoEm, itensMenu as montarItens } from "../../../helpers/acoes_registro.js";

/*
 * "Mais ações" de cada linha do Resumo de faturamentos, conforme o agrupamento:
 *   faturamento          abrir o faturamento (033.01)
 *   cliente/fornecedor   abrir o cadastro (001.01 / 002.01) e ver os faturamentos dele no Gerenciador de faturamentos
 *   produto              abrir o cadastro do produto (009.01)
 *   vendedor, transação, série, empresa, dia, mês e ano   ver os faturamentos no Gerenciador, já filtrado pelo grupo e
 *                        pelo período da tela (033.01)
 * Sem a permissão do item (data-aviso-<ação> na .tela) o item aparece e o clique mostra o aviso; a tela de destino
 * confere de novo.
 */

const registros = new Map();
const CHAVE_GERENCIADOR = "faturamentos";
const ROTA_GERENCIADOR = "financial/billings";

const p2 = (x) => String(x).padStart(2, "0");
const ultimoDia = (ano, mes) => new Date(ano, mes, 0).getDate();

/** Período de uma linha de dia (aaaa-mm-dd), mês (aaaa-mm) ou ano (aaaa). */
function periodoDaLinha(agrupar, chave) {
    const v = String(chave);
    if (agrupar === "dia") return { ini: v, fim: v };
    if (agrupar === "mes") {
        const [a, m] = v.split("-").map(Number);
        return { ini: `${a}-${p2(m)}-01`, fim: `${a}-${p2(m)}-${p2(ultimoDia(a, m))}` };
    }
    if (agrupar === "ano") return { ini: `${v}-01-01`, fim: `${v}-12-31` };
    return null;
}

/** Itens do menu da linha (vazio quando o agrupamento não tem ação). */
export function itensMenu(l, agrupar) {
    registros.set(String(l.chave), { ...l, agrupar });
    const grupos = [];
    const registro = String(l.registro || "");
    if (agrupar === "faturamento" && registro) grupos.push(["Faturamento", [["ver-faturamento", "fa-file-invoice", "Abrir o faturamento"]]]);
    if (agrupar === "cliente_fornecedor" && registro) {
        const fornecedor = registro.startsWith("F:");
        grupos.push(["Cadastro", [[fornecedor ? "ver-fornecedor" : "ver-cliente", fornecedor ? "fa-truck" : "fa-user", fornecedor ? "Abrir o cadastro do fornecedor" : "Abrir o cadastro do cliente"]]]);
    }
    if (agrupar === "produto" && registro) grupos.push(["Cadastro", [["ver-produto", "fa-box", "Abrir o cadastro do produto"]]]);
    if (["cliente_fornecedor", "vendedor", "transacao", "serie", "empresa", "dia", "mes", "ano"].includes(agrupar) && (registro || periodoDaLinha(agrupar, l.chave))) {
        grupos.push(["Notas", [["ver-faturamentos", "fa-list", "Ver os faturamentos no Gerenciador"]]]);
    }
    return grupos.length ? montarItens(grupos, { atributo: "acao-resumo", codigo: l.chave }) : "";
}

const negado = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
    return true;
};

/** Abre o Gerenciador de faturamentos com o filtro da linha e o período / empresa da tela. */
function verFaturamentos(l, filtrosTela) {
    const registro = String(l.registro || "");
    const filtros = { data_inicial: filtrosTela.data_inicial, data_final: filtrosTela.data_final, filial: filtrosTela.filial || "" };
    if (filtrosTela.ent_sai) filtros.ent_sai = filtrosTela.ent_sai;
    let condicao = null;
    const nome = l.nome || "";
    switch (l.agrupar) {
        case "cliente_fornecedor": {
            const [tipo, codigo] = registro.split(":");
            condicao = condicaoEm(tipo === "F" ? "fornecedor" : "cliente", codigo, `${codigo} - ${nome}`);
            break;
        }
        case "vendedor":
            condicao = condicaoEm("vendedor", registro, Number(registro) ? `${registro} - ${nome}` : nome);
            break;
        case "transacao": {
            const [filial, transacao] = registro.split("/");
            filtros.filial = filial;
            condicao = condicaoEm("transacao", transacao, `${transacao} - ${nome}`);
            break;
        }
        case "serie":
            filtros.serie = registro;
            break;
        case "empresa":
            filtros.filial = registro;
            break;
        default: {
            const periodo = periodoDaLinha(l.agrupar, l.chave);
            if (periodo) Object.assign(filtros, { data_inicial: periodo.ini, data_final: periodo.fim });
        }
    }
    abrirTelaFiltrada({ chave: CHAVE_GERENCIADOR, rota: ROTA_GERENCIADOR, condicao, filtros });
}

/** Executa a ação do menu de uma linha. */
export function executar(acao, chave, filtrosTela) {
    const l = registros.get(String(chave));
    if (!l || negado(acao)) return;
    const registro = String(l.registro || "");
    if (acao === "ver-faturamento") location.href = `${base()}/financial/billings/view/${encodeURIComponent(registro)}`;
    else if (acao === "ver-cliente") location.href = `${base()}/general/clients/view/${encodeURIComponent(registro.split(":")[1])}`;
    else if (acao === "ver-fornecedor") location.href = `${base()}/general/providers/view/${encodeURIComponent(registro.split(":")[1])}`;
    else if (acao === "ver-produto") location.href = `${base()}/general/products/view/${encodeURIComponent(registro)}`;
    else if (acao === "ver-faturamentos") verFaturamentos(l, filtrosTela);
}
