import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros > Atualizar tabelas espelho (desktop: gerarTabelasEspelho em _Shared/Funcoes.pas): mostra o que falta em
 * cada tabela (GET /tabelas_espelho) antes de executar (POST).
 */

const SITUACOES = {
    ATUALIZADA: '<span class="badge badge-success">Atualizada</span>',
    PENDENTE: '<span class="badge badge-warning">Pendente</span>',
    SEM_ORIGEM: '<span class="badge badge-secondary">Não usada nesta base</span>',
};
const ACOES = {
    CRIAR_TABELA: (a) => `Criar a tabela (${escapar(a.tipo)})`,
    ADICIONAR_COLUNA: (a) => `Incluir a coluna <b>${escapar(a.coluna)}</b> <span class="text-muted">${escapar(a.tipo)}</span>`,
    ALTERAR_COLUNA: (a) => `Mudar a coluna <b>${escapar(a.coluna)}</b> <span class="text-muted">de ${escapar(a.tipo_atual)} para ${escapar(a.tipo)}</span>`,
    REMOVER_COLUNA: (a) => `Retirar a coluna <b>${escapar(a.coluna)}</b> <span class="text-muted">(não existe mais na origem)</span>`,
    CRIAR_CHAVE: (a) => `Criar a chave primária <b>${escapar(a.coluna)}</b>`,
};
const MAXIMO_ACOES = 8;

let tabelas = [];
const pendentes = () => tabelas.filter((t) => t.situacao === "PENDENTE");

function desenharAcoes(tabela) {
    const itens = tabela.acoes.map((a) => `<li>${ACOES[a.acao](a)}</li>`);
    if (!itens.length) return '<span class="grid-subtitulo">—</span>';
    const visiveis = `<ul class="pl-3 mb-0">${itens.slice(0, MAXIMO_ACOES).join("")}</ul>`;
    if (itens.length <= MAXIMO_ACOES) return visiveis;
    return `${visiveis}<details><summary>Mais ${itens.length - MAXIMO_ACOES}</summary><ul class="pl-3 mb-0">${itens.slice(MAXIMO_ACOES).join("")}</ul></details>`;
}

function desenhar(erros = new Map()) {
    $("#tabela_espelho tbody").html(tabelas.map((t) => `
        <tr>
            <td><div class="grid-titulo">${escapar(t.nome)}</div><div class="grid-subtitulo">${escapar(t.tabela)}</div></td>
            <td>${SITUACOES[t.situacao] || ""}</td>
            <td>${desenharAcoes(t)}${erros.has(t.tabela) ? `<div class="text-danger mt-1">Não foi possível atualizar: ${escapar(erros.get(t.tabela))}</div>` : ""}</td>
        </tr>`).join(""));
    const total = pendentes().length;
    $("#resumo_tabelas").text(total ? `· ${total} ${total === 1 ? "tabela pendente" : "tabelas pendentes"}` : "· tudo atualizado");
    $("#btnAtualizar").prop("disabled", !total);
}

async function conferir() {
    const r = await api_requisicao("GET", "/tabelas_espelho");
    if (!r.ok) {
        $("#resumo_tabelas").text("");
        avisarErroApi(r, "Não foi possível conferir as tabelas");
        return;
    }
    tabelas = r.dados.tabelas;
    desenhar();
}

async function atualizar() {
    const retiradas = pendentes().flatMap((t) => t.acoes.filter((a) => a.acao === "REMOVER_COLUNA").map((a) => `${t.tabela}.${a.coluna}`));
    const confirmacao = await Swal.fire({
        icon: "warning", title: "Atualizar as tabelas espelho?",
        html: `${pendentes().length} ${pendentes().length === 1 ? "tabela será alterada" : "tabelas serão alteradas"}. As notas guardadas não são apagadas. Durante a atualização, o faturamento pode ficar lento.`
            + (retiradas.length ? `<br><br>Estas colunas serão retiradas, com o conteúdo: <b>${retiradas.map(escapar).join(", ")}</b>.` : ""),
        showCancelButton: true, confirmButtonText: "Atualizar", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    $("#btnAtualizar, #btnConferir").prop("disabled", true);
    const r = await api_requisicao("POST", "/tabelas_espelho");
    $("#btnConferir").prop("disabled", false);
    if (!r.ok) {
        await avisarErroApi(r, "Não foi possível atualizar as tabelas");
        conferir();
        return;
    }
    tabelas = r.dados.tabelas;
    desenhar(new Map(r.dados.resultado.filter((t) => t.erro).map((t) => [t.tabela, t.erro])));
    if (r.dados.falhas) toastr["warning"]("Algumas tabelas não foram atualizadas. Veja o motivo na lista.");
    else toastr["success"]("Tabelas espelho atualizadas.", "Sucesso");
}

$(function () {
    conferir();
    $("#btnConferir").on("click", conferir);
    $("#btnAtualizar").on("click", atualizar);
});
