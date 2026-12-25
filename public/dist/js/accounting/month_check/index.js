import { escapar, inteiro, iso, carregarEmpresas, lerSalvos, guardarSalvos, consultar } from "../../helpers/tela_inicial.js";
import { selo, criarLinks, mesBr } from "../utils/mes.js";
import { criarFechamento } from "./fechamento.js";

/*
 * Contábil e Escrita > Conferência do mês (GET /contabil_conferencia_mes/:bloco). Cada bloco é pedido em separado e aparece
 * quando fica pronto: os dos SPEDs montam o arquivo inteiro e demoram mais. O fechamento do mês fica em ./fechamento.js.
 */

const CHAVE = "contabil_conferencia_mes_filtros";
const SELO = { GRAVE: "ATENCAO", AVISO: "PENDENTE" };
const ITENS_ABERTOS = 5;
/** Seção => blocos da API. */
const SECOES = [
    ["Documentos", ["documentos", "numeracao"]],
    ["Escrita fiscal", ["espelho", "ciap", "bloco_k"]],
    ["SPED", ["sped_fiscal", "sped_contribuicoes"]],
];
const NOMES = { documentos: "Documentos e XML", numeracao: "Numeração das notas", espelho: "Espelho fiscal", ciap: "CIAP", bloco_k: "Estoque do bloco K", sped_fiscal: "SPED Fiscal", sped_contribuicoes: "SPED PIS/COFINS" };
/** Item => tela que resolve. */
const DESTINO = {
    sem_autorizacao: "faturamentos", nfse_fora: "faturamentos", xml_emitidos: "faturamentos", xml_recebidos: "faturamentos", numeracao: "series", espelho_pendente: "espelho",
    espelho_diferente: "espelho_diferente", espelho_auditoria: "espelho", ciap: "ciap", bloco_k: "bloco_k", sped_fiscal: "sped_fiscal", sped_contribuicoes: "sped_contribuicoes",
    sped_fiscal_arquivo: "sped_fiscal", sped_contribuicoes_arquivo: "sped_contribuicoes",
};

let pedido = 0;
let resultados = {};
const mes = () => $("#ti_mes").val();
const filial = () => $("#ti_filial").val();
const links = criarLinks({ mes, filial });
const fechamento = criarFechamento({
    mes, filial, recarregar: () => carregar(),
    conferencia: () => ({ pronto: Object.keys(NOMES).every((b) => resultados[b] && resultados[b].itens), itens: Object.values(resultados).flatMap((r) => r.itens || []) }),
});

function exemplos(i) {
    if (!i.exemplos.length) return "";
    const lista = (l) => l.map((x) => `<li>${escapar(x)}</li>`).join("");
    const sobra = i.quantidade - i.exemplos.length;
    const mais = sobra > 0 && i.exemplos.length > ITENS_ABERTOS ? `<li>e mais ${inteiro(sobra)}</li>` : "";
    return `<details class="ti-sub mt-1"><summary>Ver ${i.exemplos.length === 1 ? "o item" : "os itens"}</summary><ul class="pl-3 mb-1 mt-1">${lista(i.exemplos)}${mais}</ul></details>`;
}

function linha(i) {
    const abrir = links.link(DESTINO[i.chave], "Abrir", `Abrir: ${i.titulo}`);
    return `<tr data-item="${escapar(i.chave)}"><td>${escapar(i.titulo)}<span class="ti-sub">${escapar(i.texto)}</span>${exemplos(i)}<span class="ti-so-celular mt-1">${abrir}</span></td>
        <td>${selo(SELO[i.situacao] || i.situacao, i.situacao_nome)}</td><td class="text-right ti-ocultar-celular">${abrir}</td></tr>`;
}

function linhasDoBloco(bloco) {
    const r = resultados[bloco];
    if (!r) return `<tr><td>${escapar(NOMES[bloco])}<span class="ti-sub">Conferindo…</span></td><td>${selo("ANDAMENTO", "Conferindo")}</td><td class="ti-ocultar-celular"></td></tr>`;
    if (!r.itens) {
        return `<tr><td>${escapar(NOMES[bloco])}<span class="ti-sub">${escapar(r.erro)}</span><button type="button" class="btn btn-link btn-sm p-0" data-repetir="${bloco}">Tentar de novo</button></td>
            <td>${selo("ATENCAO", "Não conferido")}</td><td class="ti-ocultar-celular"></td></tr>`;
    }
    return r.itens.map(linha).join("");
}

function desenhar() {
    // Mantém abertas as listas que o usuário abriu enquanto os outros blocos chegam
    const abertos = $("#cm_secoes details[open]").closest("tr").map((k, tr) => $(tr).data("item")).get();
    $("#cm_secoes").html(SECOES.map(([titulo, blocos]) => `<section class="ti-card mb-3"><div class="ti-card-cabecalho"><h2>${escapar(titulo)} <small>· ${mesBr(mes())}</small></h2></div>
        <table class="table table-sm ti-tabela"><thead><tr><th>Item</th><th>Situação</th><th class="ti-ocultar-celular"></th></tr></thead><tbody>${blocos.map(linhasDoBloco).join("")}</tbody></table></section>`).join(""));
    abertos.forEach((c) => $(`#cm_secoes tr[data-item="${c}"] details`).prop("open", true));

    const todos = Object.values(resultados);
    const itens = todos.flatMap((r) => r.itens || []);
    const quantos = (s) => itens.filter((i) => i.situacao === s).length;
    const [graves, avisos, bloqueados] = [quantos("GRAVE"), quantos("AVISO"), quantos("BLOQUEADO")];
    const falhas = todos.filter((r) => !r.itens).length;
    const partes = [];
    if (graves) partes.push(`${graves} ${graves === 1 ? "item" : "itens"} para resolver`);
    if (avisos) partes.push(`${avisos} para conferir`);
    if (bloqueados) partes.push(`${bloqueados} sem permissão`);
    if (falhas) partes.push(`${falhas} não ${falhas === 1 ? "conferido" : "conferidos"}`);
    const pronto = todos.length === Object.keys(NOMES).length;
    if (!partes.length && pronto) partes.push("Tudo em dia");
    if (!pronto) partes.push("conferindo…");
    if (todos.some((r) => r.mes_atual)) partes.push("mês em andamento");
    $("#ti_resumo").text(partes.join(" · "));
    fechamento.desenhar();
}

async function conferir(bloco, meu) {
    delete resultados[bloco];
    const r = await consultar(`/contabil_conferencia_mes/${bloco}?${new URLSearchParams({ filial: filial(), mes: mes() })}`);
    if (meu !== pedido) return; // o filtro mudou enquanto carregava
    resultados[bloco] = r.ok ? r.dados.data : { erro: r.mensagem || "Não foi possível conferir este item." };
    desenhar();
}

function avisar(texto) {
    $("#ti_aviso").toggleClass("d-none", !texto).text(texto);
    $("#cm_secoes").toggleClass("d-none", !!texto);
    if (texto) { $("#ti_resumo").text(""); fechamento.esconder(); }
}

function carregar() {
    const meu = ++pedido;
    resultados = {};
    if (!filial()) { avisar("Nenhuma empresa está liberada para você. Peça a um supervisor a liberação em Colaboradores > Liberação de filial."); return; }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes())) { avisar("Informe o mês."); return; }
    if (mes() > iso(new Date()).slice(0, 7)) { avisar("Escolha um mês que já começou."); return; }
    guardarSalvos(CHAVE, { mes: mes(), filial: filial() });
    avisar("");
    $("#cm_secoes").empty();
    fechamento.carregar();
    desenhar();
    Object.keys(NOMES).forEach((b) => conferir(b, meu));
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    const h = new Date();
    $("#ti_mes").val(salvos.mes || iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)).slice(0, 7));
    await carregarEmpresas("#ti_filial", salvos.filial);
    // Primeiro acesso: a empresa de menor código (a lista vem por nome)
    const codigos = $("#ti_filial option").map((i, o) => Number(o.value)).get();
    if (!salvos.filial && codigos.length) $("#ti_filial").val(Math.min(...codigos));
    links.ligar();
    $("#ti_mes, #ti_filial").on("change", carregar);
    $("#ti_atualizar").on("click", carregar);
    $("#cm_secoes").on("click", "[data-repetir]", function () { const b = $(this).data("repetir"); conferir(b, pedido); desenhar(); });
    carregar();
});
