import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Formulário dos cadastros do módulo Editora (um módulo para criar, editar e visualizar): carrega o registro, valida
 * os obrigatórios listando todos numa mensagem só (foco no primeiro), grava pela API mantendo os dados na tela em caso
 * de erro (403/409/422 com a mensagem da API), avisa das alterações não salvas e mostra o histórico.
 *
 * iniciarFormularioEditora(modo, {
 *   rota: "periodicities", endpoint: "/editora/periodicidade", tabela: "editora_periodicidade",
 *   nome: "periodicidade", feminino: true,
 *   obrigatorios: [["#nome", "Periodicidade"], ...],   // campo e rótulo
 *   validar: () => ["Mensagem", ...],                  // conferências além dos obrigatórios (opcional)
 *   preencher: (dados) => {},                          // registro -> tela
 *   coletar: () => ({ ... }),                          // tela -> corpo do POST/PUT
 *   aoCarregar: (dados) => {},                         // listas de uso etc. (opcional)
 *   aoIniciar: async (modo) => {},                     // antes de carregar (listas dos selects; opcional)
 * })
 */

const base = () => window.base_url || "";

export function iniciarFormularioEditora(modo, cfg) {
    let alterado = false;
    const artigo = cfg.feminino ? "a" : "o";

    function validar() {
        $(".is-invalid").removeClass("is-invalid");
        const faltando = cfg.obrigatorios.filter(([campo]) => !String($(campo).val() ?? "").trim() || String($(campo).val()) === "0");
        faltando.forEach(([campo]) => $(campo).addClass("is-invalid"));
        const mensagens = [...faltando.map(([, rotulo]) => rotulo), ...(cfg.validar ? cfg.validar() : [])];
        if (!mensagens.length) return true;
        Swal.fire({ icon: "warning", title: "Revise os campos", html: `<ul class="text-left mb-0">${mensagens.map((m) => `<li>${m}</li>`).join("")}</ul>` })
            .then(() => { const primeiro = $(".is-invalid").first(); (primeiro.length ? primeiro : $(cfg.obrigatorios[0][0])).trigger("focus"); });
        return false;
    }

    async function salvar() {
        if (!validar()) return;
        const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
        const corpo = cfg.coletar();
        const resultado = modo === "edit"
            ? await api_requisicao("PUT", `${cfg.endpoint}/${$("#id").val()}`, corpo)
            : await api_requisicao("POST", `${cfg.endpoint}/`, corpo);
        $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
        if (!resultado.ok) {
            avisarErroApi(resultado, `Não foi possível salvar ${artigo} ${cfg.nome}`);
            return;
        }
        alterado = false;
        toastr["success"](resultado.dados.message || "Gravado.", "Sucesso");
        setTimeout(() => (location.href = `${base()}/general/${cfg.rota}/view/${resultado.dados.codigo}`), 600);
    }

    async function carregar() {
        const resultado = await api_requisicao("GET", `${cfg.endpoint}/${$("#id").val()}`);
        if (!resultado.ok || !resultado.dados) {
            await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Registro não encontrado." }, `${cfg.nome.charAt(0).toUpperCase() + cfg.nome.slice(1)} não disponível`);
            location.href = `${base()}/general/${cfg.rota}`;
            return null;
        }
        cfg.preencher(resultado.dados);
        return resultado.dados;
    }

    $(async function () {
        if (cfg.aoIniciar) await cfg.aoIniciar(modo);
        if (modo !== "create") {
            const dados = await carregar();
            if (!dados) return;
            if (cfg.aoCarregar) cfg.aoCarregar(dados);
            iniciarHistorico({ tabela: cfg.tabela, registroId: $("#id").val() });
        }
        if (modo === "view") return;

        $("#btn_salvar").on("click", salvar);
        $("#form-cadastro").on("keydown", "input:not([type=checkbox])", (e) => {
            if (e.key === "Enter") { e.preventDefault(); salvar(); }
        });
        $("#form-cadastro").on("input change", "input, select, textarea", () => (alterado = true));
        $(document).on("editora:alterado", () => (alterado = true));
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
        $(cfg.obrigatorios[0][0]).trigger("focus");
    });
}

export function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
