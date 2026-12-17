import { escapar, inteiro, lerSalvos, guardarSalvos, base } from "../../../helpers/tela_inicial.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";

/*
 * Menu "Exportar" do Painel do projeto (1023.05; sem ela o botão mostra o caminho para liberar — data-sem-permissao):
 *  - Relatório do projeto (PDF) e planilha (XLSX), gerados no servidor por ProjectPanel::exportar() com o projeto, o
 *    período e a empresa da tela e as seções marcadas num pequeno modal (a escolha fica no sessionStorage).
 *  - Acima de 1.000 linhas nas seções (estimativa pelos totais do projeto inteiro) abrirExportacao() agenda em segundo
 *    plano e o sino avisa quando o arquivo estiver pronto.
 * Seções sem a permissão da tela de origem continuam marcáveis: saem como "sem permissão" com o caminho.
 */

const CHAVE = "painel_projeto_exportacao";

/** Linhas de cada seção pelos totais da análise (o período só reduz): usado para decidir o segundo plano. */
function linhasEstimadas(d, chave) {
    const r = d.resultado || {};
    const a = d.andamento || {};
    const livre = (x) => (x && !x.bloqueado ? x : null);
    const n = {
        recebimentos: livre(r.receber) && r.receber.titulos,
        pagamentos: livre(r.pagar) && r.pagar.titulos,
        orcamentos_pedidos: livre(r.vendas) && r.vendas.quantidade,
        ops: livre(a.ops) && a.ops.total,
        atividades: livre(a.atividades) && a.atividades.total,
        vendas_vendedor: livre(r.vendas) && Math.max(Number(r.vendas.pedidos) || 0, livre(r.comissoes) ? Number(r.comissoes.vendedores) || 0 : 0),
        equipe: 0,
        retrabalhos: livre(r.retrabalhos) && r.retrabalhos.quantidade,
    }[chave];
    return Number(n) || 0;
}

/** Modal com as seções; resolve com a lista marcada ou null (cancelado). */
async function escolherSecoes(secoes, d, formato) {
    const salvas = lerSalvos(CHAVE).secoes;
    const marcadas = Array.isArray(salvas) ? salvas : Object.keys(secoes);
    const permissao = { recebimentos: "receber", pagamentos: "pagar", orcamentos_pedidos: "vendas", ops: "ops", atividades: "atividades", vendas_vendedor: "vendas", retrabalhos: "retrabalhos" };
    const linhas = Object.entries(secoes).map(([chave, titulo]) => {
        const bloqueada = permissao[chave] && d.permissoes && d.permissoes[permissao[chave]] === false;
        const qtd = linhasEstimadas(d, chave);
        return `<label class="pp-exp-opcao">
            <input type="checkbox" class="pp-exp-secao" value="${chave}"${marcadas.includes(chave) ? " checked" : ""}>
            <span>${escapar(titulo)}${bloqueada ? ' <small class="text-muted"><i class="fas fa-lock" aria-hidden="true"></i> sem permissão</small>' : qtd ? ` <small class="text-muted">· ${inteiro(qtd)}</small>` : ""}</span>
        </label>`;
    }).join("");
    const r = await Swal.fire({
        title: formato === "pdf" ? "Relatório do projeto (PDF)" : "Planilha do projeto (XLSX)",
        html: `<p class="text-left mb-2" style="font-size:.875rem">${formato === "pdf"
            ? "A faixa do projeto, o andamento, o resultado e o previsto × realizado sempre entram. Marque as seções com a lista dos registros:"
            : "A aba \"Resumo\" (indicadores) sempre entra. Marque as seções que viram abas, com todos os registros:"}</p>
            <div class="text-left pp-exp-lista" style="display:grid;gap:6px;font-size:.875rem">${linhas}</div>
            <p class="text-left text-muted mt-2 mb-0" style="font-size:.8rem">O período e a empresa escolhidos filtram as seções e o bloco "No período".</p>`,
        showCancelButton: true,
        confirmButtonText: "Gerar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#375265",
        focusConfirm: true,
        preConfirm: () => Array.from(document.querySelectorAll(".pp-exp-secao:checked")).map((el) => el.value),
    });
    if (!r.isConfirmed) return null;
    guardarSalvos(CHAVE, { secoes: r.value });
    return r.value;
}

/**
 * Liga o menu. contexto() devolve { dados (análise carregada ou null), consulta (URLSearchParams do período/empresa),
 * empresaNome }.
 */
export function ligarExportacao(contexto) {
    let secoes = {};
    try { secoes = JSON.parse($("#pp_painel").attr("data-secoes-exportacao") || "{}") || {}; } catch (e) { secoes = {}; }
    $(document).on("click", ".pp-exportar", async function (e) {
        e.preventDefault();
        const formato = String($(this).data("formato"));
        const { dados, consulta, empresaNome } = contexto();
        if (!dados || !dados.projeto) {
            toastr["warning"]("Escolha um projeto no painel antes de exportar.");
            return;
        }
        const escolhidas = await escolherSecoes(secoes, dados, formato);
        if (escolhidas === null) return;
        const q = new URLSearchParams(consulta);
        q.set("projeto", dados.projeto.codigo);
        q.set("secoes", escolhidas.join(","));
        if (q.get("empresa") && empresaNome) q.set("empresa_nome", empresaNome);
        const total = escolhidas.reduce((s, c) => s + linhasEstimadas(dados, c), 0);
        abrirExportacao({
            url: `${base()}/project/project_panel/exportar/${formato}?${q}`,
            formato,
            total,
            titulo: `Projeto ${dados.projeto.codigo} - ${dados.projeto.descricao || ""}`.slice(0, 80),
        });
    });
}
