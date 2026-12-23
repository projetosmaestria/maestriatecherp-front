/*
 * Aviso no menu Financeiro > Cartões e marketplace > Conciliação de cartões: quantos pagamentos da Conciliadora estão
 * prontos para conciliar (do dia 1 até hoje, nas empresas liberadas). Os números vêm da rotina agendada da API
 * (GET /conciliacao_cartao/avisos); sem resumo ainda, a API consulta em segundo plano e o menu tenta de novo.
 */
const selo = document.getElementById("aviso_conciliadora");

async function carregar(tentativa = 1) {
    if (!selo || !window.api_url) return;
    try {
        const resposta = await fetch(`${window.api_url}/conciliacao_cartao/avisos`, { headers: window.headers });
        if (!resposta.ok) return;
        const dados = await resposta.json();
        const total = Number(dados.prontos) || 0;
        if (total > 0) {
            const detalhe = (dados.data || []).filter((a) => a.prontos > 0).map((a) => `${a.nome}: ${a.prontos}`).join("\n");
            selo.textContent = total > 999 ? "999+" : String(total);
            selo.title = `${total} pagamento(s) de cartão pronto(s) para conciliar\n${detalhe}`;
            selo.classList.remove("d-none");
        } else {
            selo.classList.add("d-none");
        }
        if (dados.atualizando && tentativa < 3) setTimeout(() => carregar(tentativa + 1), 60000);
    } catch (e) {
        /* aviso é só informativo: sem conexão, o menu fica sem o número */
    }
}

carregar();
