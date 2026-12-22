import "../../general/sales/utils/separacao.js";
import { ligarAcoesContrato } from "../../general/sales_contracts/utils/acoes.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { campoDeBusca } from "../../helpers/mala_direta/filtros.js";
import { buscarCliente, textoCliente } from "../../helpers/buscas/cliente.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { iniciarListagem, preencherSelect } from "../listagem.js";
import { selo } from "../comum.js";
import { SITUACOES, nomeDoStatus, carregarContrato, desenharPrevia, verDetalhes } from "./detalhe.js";
import { menuContratoEditora } from "./menu.js";
import { ligarAcoesEditora } from "./acoes.js";

/* Editora > Vendas > Contrato (SAX desktop: EDITORA/untPlanoContrato.pas). API /editora/contratos. */

const desenhos = {
    contrato: (r) => `<div class="grid-titulo">${escapar(r.cliente_nome || `Cliente ${r.cliente}`)}</div><div class="grid-subtitulo">${escapar(r.periodicos)}</div>`,
    situacao: (r) => `${selo(r.situacao_nome, SITUACOES[r.situacao] || "secondary")}${Number(r.vencido) ? ` ${selo("Parcela vencida", "danger")}` : ""}`,
    status: nomeDoStatus,
    edicoes: (r) => (Number(r.edicoes) ? `<span title="${escapar(`${r.enviadas} enviadas de ${r.edicoes}`)}">${escapar(r.enviadas)} de ${escapar(r.edicoes)}</span>` : ""),
};

/** Status que podem ser dados ao contrato (cadastro de status: ativos e marcados "Mostrar em contrato"). */
async function lerStatus() {
    const r = await api_requisicao("GET", "/status/?situacao=&limit=200&offset=0");
    return ((r.ok && r.dados.data) || []).filter((s) => s.exibir_em_orcamentos !== "N" && s.situacao !== "False").map((s) => ({ codigo: s.codigo, descricao: s.descricao }));
}

async function lerRegras() {
    const [vendas, contratos] = await Promise.all([api_requisicao("GET", "/pedidos_venda/parametros"), api_requisicao("GET", "/pedidos_venda/contratos/parametros")]);
    return { ...(vendas.ok ? vendas.dados : {}), ...(contratos.ok ? contratos.dados : {}) };
}

async function iniciar() {
    let regras = {};
    let listaStatus = [];
    lerRegras().then((r) => { regras = r; });
    lerStatus().then((s) => { listaStatus = s; });
    campoDeBusca({ nome: "cliente", buscar: buscarCliente, texto: textoCliente, titulo: "Filtrar pelo cliente" });
    const painel = criarPainelDetalhe({ chave: "editora_contratos", carregar: carregarContrato, desenhar: desenharPrevia });
    const lista = await iniciarListagem({
        tela: "editora_contratos", rota: "/editora/contratos", pagina: "contracts", nomes: { um: "contrato", varios: "contratos", titulo: "Contratos da Editora" },
        filtros: ["situacao", "status", "periodico", "empresa", "cliente", "data_tipo"], neutros: ["data_tipo"],
        preencher: (o) => ["status", "periodico", "empresa"].forEach((campo) => preencherSelect(`#filtro_${campo}`, o[campo])),
        desenhos, direita: ["edicoes"], prioridades: { cliente: 1, valor: 3, situacao: 4 }, menu: menuContratoEditora, previa: { painel, abrir: verDetalhes },
    });
    const aoConcluir = () => { lista.recarregar({ manterPagina: true }); if (painel.aberto()) painel.abrir(painel.atual()); };
    ligarAcoesEditora({ regras: () => regras, aoConcluir, aoExcluir: () => { painel.fechar(); lista.recarregar({ manterPagina: true }); } });
    ligarAcoesContrato({
        regras: () => regras, listaStatus: () => listaStatus, aoConcluir,
        // O histórico do cliente usa cliente_codigo
        registro: (codigo) => { const r = lista.registro(codigo); return r && { ...r, cliente_codigo: r.cliente }; },
    });
}

iniciar();
