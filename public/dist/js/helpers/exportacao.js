/*
 * Menu "Exportar" das listagens (padrão de todas as telas): até LIMITE registros o arquivo sai na hora (PDF em
 * outra aba, planilha/CSV baixados); acima disso a exportação é agendada (App\Controllers\Notificacoes::exportar),
 * gerada no servidor pelo mesmo método exportar() da tela e o sino de notificações avisa quando estiver pronta.
 *
 *   abrirExportacao({ url, formato, tabela, titulo })   (ou total no lugar de tabela)
 *     url    — a URL de exportação da tela, com os filtros (ex.: `${base_url}/general/providers/exportar/xlsx?...`)
 *     tabela — a grid DataTables da listagem: o total vem dos registros com os filtros atuais (recordsDisplay)
 *     titulo — nome da listagem na notificação (ex.: "Fornecedores")
 */

const LIMITE = 1000;

function imediata(url, formato) {
    if (formato === "pdf") {
        window.open(url, "_blank");
    } else {
        toastr["info"]("Gerando o arquivo. O download começa em instantes.");
        location.href = url;
    }
}

export async function abrirExportacao({ url, formato, tabela = null, total = null, titulo = "Listagem" }) {
    // Listas que não são DataTables (ex.: árvore do plano financeiro) exportam sempre na hora
    if (total === null) total = tabela && tabela.page && typeof tabela.page.info === "function" ? tabela.page.info().recordsDisplay : 0;
    if (!(Number(total) > LIMITE)) {
        imediata(url, formato);
        return;
    }
    const confirmacao = await Swal.fire({
        icon: "info",
        title: "Exportação em segundo plano",
        html: `A exportação tem <strong>${Number(total).toLocaleString("pt-BR")} registros</strong> e será gerada em segundo plano.<br>Você pode continuar usando o sistema: o sino <i class="fas fa-bell"></i> no alto da tela avisa quando o arquivo estiver pronto para baixar (ele fica disponível por 2 dias).`,
        showCancelButton: true,
        confirmButtonText: "Exportar",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#3d5170",
    });
    if (!confirmacao.isConfirmed) return;

    const base = window.base_url || "";
    const endereco = new URL(url, location.href);
    // Rota da exportação relativa ao endereço base (ex.: general/clients/exportar/xlsx). Quando a URL começa pelo
    // base, basta tirá-lo; senão (base com outro host/esquema ou subpasta), tira o caminho do base. O servidor ainda
    // descarta prefixos que sobrarem (Notificacoes::exportar).
    const semConsulta = String(url).split("?")[0];
    const caminhoBase = new URL(base || "/", location.href).pathname.replace(/\/$/, "");
    const rota = (base && semConsulta.startsWith(base)
        ? semConsulta.slice(base.length)
        : endereco.pathname.startsWith(caminhoBase) ? endereco.pathname.slice(caminhoBase.length) : endereco.pathname
    ).replace(/^\/+/, "");
    let resposta = null;
    try {
        resposta = await fetch(`${base}/notificacoes/exportar`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
            body: JSON.stringify({ rota, query: Object.fromEntries(endereco.searchParams), titulo, total }),
        });
    } catch (e) { resposta = null; }
    const dados = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !dados || !dados.id) {
        Swal.fire({ icon: "error", title: "Não foi possível iniciar", text: (dados && dados.message) || "Tente novamente em instantes.", confirmButtonColor: "#06afa8" });
        return;
    }
    // keepalive: a geração continua mesmo que o usuário saia da página; o servidor avisa pelo sino
    fetch(`${base}/notificacoes/exportar/processar/${dados.id}`, { method: "POST", keepalive: true, headers: { "X-Requested-With": "XMLHttpRequest" } })
        .catch(() => null)
        .finally(() => window.atualizarNotificacoes && window.atualizarNotificacoes());
    if (window.atualizarNotificacoes) window.atualizarNotificacoes();
    toastr["success"]("A exportação está sendo gerada. O sino avisa quando o arquivo estiver pronto.", "Exportação em segundo plano");
}
