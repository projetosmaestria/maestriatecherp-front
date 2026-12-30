import { colunasLocais, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarGrade } from "./utils/listagem.js";
import { criarLinks } from "../utils/mes.js";

/*
 * Contábil e Escrita > SPED e arquivos > Contador > Painel do escritório: uma linha por empresa em que a conta MaestriaTech é contadora.
 * A leitura é na hora e chega aos poucos (GET accounting/office_panel/dados, consultado de novo enquanto houver empresa em
 * leitura); a busca e os filtros rápidos são feitos aqui, sobre o que já chegou. O clique num item abre a tela dele: na mesma
 * empresa, direto; em outra, pela troca de empresa (window.SaxEmpresa.trocar).
 */

const CHAVE = "painel_escritorio_filtros";
const MARCAS = { ESPERANDO: "esperando", PRAZO: "prazo", SPED: "sped" };
const base = () => window.base_url || "";
const numero = (n) => Number(n || 0).toLocaleString("pt-BR");
const normalizar = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

function mesAnterior() {
    const h = new Date();
    const d = new Date(h.getFullYear(), h.getMonth() - 1, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
const filtros = () => ({ texto: $("#filtro_texto").val().trim(), mes: $("#filtro_mes").val(), filtro: $("#filtro_rapido").val() });
const mesValido = (m) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(m || "");

$(function () {
    const { chave: chaveLocal, colunas } = JSON.parse($("#painel_colunas").text());
    const estado = colunasLocais(chaveLocal, colunas);
    let dados = null; // última resposta: { empresas, resumo, em_andamento, progresso }
    let grade = null;
    let pedido = 0;

    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE) || "null") || {};
        $("#filtro_texto").val(salvos.texto || "");
        $("#filtro_mes").val(mesValido(salvos.mes) ? salvos.mes : mesAnterior());
        $("#filtro_rapido").val(MARCAS[salvos.filtro] ? salvos.filtro : "").trigger("change");
    } catch (e) { $("#filtro_mes").val(mesAnterior()); }

    /** Mesma regra da API: nome sem acento ou, com 3 caracteres ou mais, parte do CNPJ */
    function visiveis() {
        const f = filtros();
        const texto = normalizar(f.texto);
        const codigo = texto.replace(/[^a-z0-9]/g, "");
        const marca = MARCAS[f.filtro];
        return ((dados && dados.empresas) || []).filter((l) => {
            if (marca && !l.marcas[marca]) return false;
            const busca = normalizar(l.busca);
            return !texto || busca.includes(texto) || (codigo.length >= 3 && /\d/.test(codigo) && busca.replace(/[^a-z0-9]/g, "").includes(codigo));
        });
    }

    function resumo(quantidade) {
        const r = dados.resumo;
        const partes = [quantidade === r.total ? `${numero(r.total)} ${r.total === 1 ? "empresa" : "empresas"}` : `${numero(quantidade)} de ${numero(r.total)} empresas`];
        if (r.atencao) partes.push(`${numero(r.atencao)} ${r.atencao === 1 ? "precisa" : "precisam"} de atenção`);
        if (r.esperando) partes.push(`${numero(r.esperando)} esperando você`);
        if (r.prazo) partes.push(`${numero(r.prazo)} com prazo próximo`);
        if (r.sped) partes.push(`${numero(r.sped)} com SPED a gerar`);
        if (r.sem_leitura) partes.push(`${numero(r.sem_leitura)} sem leitura`);
        if (dados.em_andamento) partes.unshift(`Lendo: ${numero(dados.progresso.lidos)} de ${numero(dados.progresso.total)} clientes`);
        $("#resumo_filtros").text(partes.join(" · "));
    }

    function desenhar() {
        if (!dados) return;
        const lista = visiveis();
        grade.mostrar(lista, dados.em_andamento ? "Lendo as empresas…" : dados.resumo.total ? "Nenhuma empresa com esses filtros." : "Nenhuma empresa em que o seu acesso é de contador.");
        resumo(lista.length);
    }

    function guardar() {
        try { sessionStorage.setItem(CHAVE, JSON.stringify(filtros())); } catch (e) { /* armazenamento indisponível */ }
    }
    function avisar(texto) { $("#painel_aviso").toggleClass("d-none", !texto).text(texto || ""); }
    function ocupado(sim) {
        $("#btnAtualizar").prop("disabled", sim).find("i").toggleClass("fa-spin", sim);
        $("#datatable-list-painel").attr("aria-busy", sim ? "true" : "false");
    }

    async function consultar(parametros) {
        try {
            const r = await fetch(`${base()}/accounting/office_panel/dados?${new URLSearchParams(parametros)}`, { headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" } });
            if (r.redirected) { location.reload(); return new Promise(() => {}); } // a sessão acabou
            return { status: r.status, corpo: await r.json() };
        } catch (e) {
            return { status: 0, corpo: { message: "Não foi possível falar com o servidor agora. Clique em Atualizar para tentar de novo." } };
        }
    }

    /** Lê até todas as empresas responderem. A chave vencida e o servidor que não respondeu na entrada são refeitos uma vez. */
    async function carregar({ atualizar = false } = {}) {
        const { mes } = filtros();
        if (!mesValido(mes)) return;
        const meu = ++pedido;
        let refeita = false;
        let parametros = { mes, ...(atualizar ? { atualizar: 1 } : {}) };
        avisar("");
        ocupado(true);
        if (!dados) $("#resumo_filtros").text("Lendo as empresas…");
        for (;;) {
            const { status, corpo } = await consultar(parametros);
            if (meu !== pedido) return; // o mês mudou ou outra leitura começou
            if (status === 401 && corpo.codigo === "chave_invalida" && !refeita) {
                refeita = true;
                parametros = { ...parametros, nova: 1 };
                continue;
            }
            if (status !== 200) {
                avisar(corpo.message || "Não foi possível carregar o painel agora. Clique em Atualizar para tentar de novo.");
                if (!dados) { $("#resumo_filtros").text(""); grade.mostrar([], "O painel não foi carregado."); }
                break;
            }
            dados = corpo;
            desenhar();
            if (corpo.refazer_entrada && atualizar && !refeita) {
                refeita = true;
                parametros = { mes, atualizar: 1, nova: 1 };
                continue;
            }
            if (!corpo.em_andamento) break;
            parametros = { mes };
            await esperar(700);
            if (meu !== pedido) return;
        }
        ocupado(false);
    }

    /** Abre a tela do item já no mês e na empresa (filial) da linha, trocando de empresa quando é outra */
    function abrir(linha, destino, situacao) {
        const mesma = window.SAX_EMPRESA && window.SAX_EMPRESA.cnpj === linha.cnpj;
        const alvo = destino === "entrar" ? null : criarLinks({ mes: () => dados.mes, filial: () => String(linha.filial) }).abertura(destino, situacao);
        if (!mesma) {
            window.SaxEmpresa.trocar({ cnpj: linha.cnpj, nome: linha.cliente }, alvo ? { destino, filtros: alvo.filtros } : {});
            return;
        }
        try {
            Object.entries(alvo ? alvo.filtros : {}).forEach(([chave, valor]) => sessionStorage.setItem(chave, JSON.stringify(valor)));
            if (alvo && alvo.limpar) sessionStorage.removeItem(alvo.limpar);
        } catch (e) { /* armazenamento indisponível: abre sem o filtro */ }
        location.href = `${base()}/${alvo ? alvo.rota : "modulos"}`;
    }

    const montar = () => {
        if (grade) grade.destruir();
        grade = criarGrade({ colunas: colunasEscolhidas(estado), aoAbrir: abrir });
        desenhar();
    };
    montar();

    let temporizador = null;
    const filtrar = () => { guardar(); desenhar(); };
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(filtrar, 250); });
    $("#filtro_rapido").on("change", filtrar);
    $("#filtro_mes").on("change", () => { if (mesValido($("#filtro_mes").val())) { guardar(); dados = null; grade.mostrar([], "Lendo as empresas…"); carregar(); } });
    $("#btnAtualizar").on("click", () => carregar({ atualizar: true }));
    $("#btnLimparFiltros").on("click", () => {
        const trocouMes = $("#filtro_mes").val() !== mesAnterior();
        $("#filtro_texto").val("");
        $("#filtro_mes").val(mesAnterior());
        $("#filtro_rapido").val("").trigger("change");
        if (trocouMes) $("#filtro_mes").trigger("change");
        $("#filtro_texto").trigger("focus");
    });
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ chaveLocal, estado, aoAplicar: montar, textos: { ajuda: "Marque as colunas que quer ver e use as setas para mudar a ordem. A escolha vale neste navegador." } }));
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!dados || dados.em_andamento) { toastr["info"]("Espere a leitura das empresas terminar para exportar."); return; }
        const formato = $(this).data("formato");
        const params = new URLSearchParams({ ...filtros(), mes: dados.mes, colunas: estado.atuais.join(","), ...grade.ordem() });
        abrirExportacao({ url: `${base()}/accounting/office_panel/exportar/${formato}?${params}`, formato, total: visiveis().length, titulo: "Painel do escritório" });
    });

    grade.mostrar([], "Lendo as empresas…");
    carregar();
});
