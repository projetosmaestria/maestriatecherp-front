import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { lerNumero, numeroBr, arred } from "./numeros.js";

/*
 * Card de impostos do CT-e. Quem calcula é a API (POST /consulta_cte/cadastro/impostos), pelas regras do CT-e; aqui só se
 * mostra. O imposto com regra fica travado; sem regra (ou com as regras desligadas) vale o que o usuário digitou, guardado
 * em `digitado` para voltar quando a regra deixa de servir.
 */
const ICMS = { cst: "#icms_cst", base: "#icms_base", reducao: "#icms_reducao", aliquota: "#icms_aliquota", beneficio: "#icms_beneficio" };
const PC = { base: "#pc_base", aliq_pis: "#pc_aliq_pis", aliq_cofins: "#pc_aliq_cofins" };

export function criarImpostos({ corpo, cstsComValor, somenteLeitura = false }) {
    const digitado = { icms: { cst: "", base: 0, reducao: 0, aliquota: 0, beneficio: "" }, pis_cofins: { base: 0, aliq_pis: 0, aliq_cofins: 0 } };
    const regra = { icms: false, pis_cofins: false };
    let ultimaChave = "";
    let pedido = 0;
    let espera = null;
    let erros = [];

    const mostrar = (mapa, v) => Object.entries(mapa).forEach(([campo, seletor]) => {
        if (campo === "cst" || campo === "beneficio") $(seletor).val(String(v[campo] ?? ""));
        else $(seletor).val(numeroBr(v[campo] || 0, 2, campo === "base" ? 2 : 4));
    });
    const travar = (mapa, sim) => Object.values(mapa).forEach((s) => $(s).prop(s === "#icms_cst" ? "disabled" : "readonly", sim));

    function valoresIcms(v) {
        $("#icms_valor").val(numeroBr(v.valor || 0));
    }
    function valoresPc(v) {
        $("#pc_valor_pis").val(numeroBr(v.valor_pis || 0));
        $("#pc_valor_cofins").val(numeroBr(v.valor_cofins || 0));
    }
    /** Prévia do digitado enquanto a API não responde. */
    function valoresDigitados() {
        const i = digitado.icms;
        if (!regra.icms) valoresIcms({ valor: cstsComValor.map(String).includes(String(i.cst)) ? arred((i.base * i.aliquota) / 100) : 0 });
        const p = digitado.pis_cofins;
        if (!regra.pis_cofins) valoresPc({ valor_pis: arred((p.base * p.aliq_pis) / 100), valor_cofins: arred((p.base * p.aliq_cofins) / 100) });
    }

    function textoRegra(seletor, tem, nome) {
        $(seletor).text(tem ? `pela regra ${nome || ""}`.trim() : "digitado");
    }

    function mostrarIbsCbs(x, nome) {
        $("#regra_ibscbs").text(x ? `pela regra ${nome || ""}`.trim() : "");
        $("#resumo_ibscbs").html(x
            ? `CST ${escapar(x.cst)} · classificação ${escapar(x.classificacao)} · IBS <b>${moeda(x.ibs)}</b> · CBS <b>${moeda(x.cbs)}</b>`
            : '<span class="text-muted">Sem IBS e CBS: nenhuma regra serve para esta prestação.</span>');
    }

    function avisar(lista, tipo = "warning") {
        $("#avisos_impostos").html(lista.map((a) => `<div class="alert alert-${tipo} small py-2">${escapar(a)}</div>`).join(""));
    }

    function aplicar(r) {
        for (const [chave, mapa, dados] of [["icms", ICMS, r.icms], ["pis_cofins", PC, r.pis_cofins]]) {
            regra[chave] = dados.regra > 0;
            travar(mapa, regra[chave]);
            // Sem regra os campos ficam como o usuário digitou
            if (regra[chave]) mostrar(mapa, dados);
            else if (!Object.values(mapa).some((s) => $(s).is(":focus"))) mostrar(mapa, digitado[chave]);
        }
        valoresIcms(r.icms);
        valoresPc(r.pis_cofins);
        textoRegra("#regra_icms", regra.icms, r.nomes.icms);
        textoRegra("#regra_pis_cofins", regra.pis_cofins, r.nomes.pis_cofins);
        const i = r.ibscbs;
        mostrarIbsCbs(i ? { cst: i.cst, classificacao: i.classificacaoTributaria, ibs: i.ibsEstadual.valor + i.ibsMunicipal.valor, cbs: i.cbs.valor } : null, r.nomes.ibscbs);
        erros = r.erros || [];
        avisar([...erros, ...r.avisos]);
    }

    function destravar() {
        regra.icms = false;
        regra.pis_cofins = false;
        travar(ICMS, false);
        travar(PC, false);
        mostrar(ICMS, digitado.icms);
        mostrar(PC, digitado.pis_cofins);
        textoRegra("#regra_icms", false);
        textoRegra("#regra_pis_cofins", false);
        valoresDigitados();
    }

    async function calcular() {
        const c = corpo();
        const chave = JSON.stringify([c.tipo, c.filial, c.destinatario, c.inicio.uf, c.fim.uf, c.servicos.map((s) => s.valor), c.impostos]);
        if (chave === ultimaChave) return;
        ultimaChave = chave;
        const meu = ++pedido;
        const r = await api_requisicao("POST", "/consulta_cte/cadastro/impostos", c, { silencioso: true });
        if (meu !== pedido) return;
        if (!r.ok) {
            ultimaChave = "";
            avisar(["Não foi possível calcular os impostos agora. Eles são calculados de novo ao salvar."]);
            return;
        }
        if (r.dados.pronto) { aplicar(r.dados); return; }
        erros = [];
        destravar();
        mostrarIbsCbs(null, "");
        $("#resumo_ibscbs").html('<span class="text-muted">Calculados quando o CT-e tiver os dados necessários.</span>');
        avisar($("#imp_calcular").is(":checked") ? [`Para calcular os impostos, informe ${r.dados.faltam.join(", ")}.`] : [], "light border");
    }

    if (!somenteLeitura) {
        const ligar = (mapa, chave) => Object.entries(mapa).forEach(([campo, seletor]) => {
            $(seletor).on("input change", function () {
                if (regra[chave]) return;
                digitado[chave][campo] = campo === "cst" || campo === "beneficio" ? this.value : lerNumero(this.value);
                valoresDigitados();
            });
            if (campo !== "cst" && campo !== "beneficio") $(seletor).on("blur", function () { if (!regra[chave] && Number.isFinite(lerNumero(this.value))) this.value = numeroBr(this.value, 2, campo === "base" ? 2 : 4); });
        });
        ligar(ICMS, "icms");
        ligar(PC, "pis_cofins");
    }

    return {
        coletar: () => ({ calcular: $("#imp_calcular").is(":checked"), icms: { ...digitado.icms }, pis_cofins: { ...digitado.pis_cofins } }),
        /** CST inicial da empresa (Simples ou normal), só quando o usuário ainda não escolheu. */
        cstPadrao(cst) {
            if (digitado.icms.cst !== "") return;
            digitado.icms.cst = String(cst);
            if (!regra.icms) $("#icms_cst").val(String(cst));
        },
        agendar() {
            clearTimeout(espera);
            espera = setTimeout(calcular, 500);
        },
        precisaDeCst: () => !regra.icms && digitado.icms.cst === "",
        erros: () => erros,
        /** CT-e gravado. */
        definir(i) {
            $("#imp_calcular").prop("checked", i.calcular);
            regra.icms = i.icms.regra > 0;
            regra.pis_cofins = i.pis_cofins.regra > 0;
            // Digitados: os gravados, ou o CST da regra como ponto de partida
            digitado.icms = regra.icms ? { ...digitado.icms, cst: String(i.icms.cst) } : { cst: String(i.icms.cst), base: i.icms.base, reducao: i.icms.reducao, aliquota: i.icms.aliquota, beneficio: i.icms.beneficio };
            if (!regra.pis_cofins) digitado.pis_cofins = { base: i.pis_cofins.base, aliq_pis: i.pis_cofins.aliq_pis, aliq_cofins: i.pis_cofins.aliq_cofins };
            mostrar(ICMS, i.icms);
            mostrar(PC, i.pis_cofins);
            travar(ICMS, regra.icms || somenteLeitura);
            travar(PC, regra.pis_cofins || somenteLeitura);
            valoresIcms(i.icms);
            valoresPc(i.pis_cofins);
            textoRegra("#regra_icms", regra.icms, i.icms.regra_nome);
            textoRegra("#regra_pis_cofins", regra.pis_cofins, "");
            const x = i.ibscbs;
            mostrarIbsCbs(x ? { cst: x.cst, classificacao: x.classificacao, ibs: x.ibs_estadual + x.ibs_municipal, cbs: x.cbs } : null, x ? x.regra_nome : "");
            if (!x) $("#resumo_ibscbs").html('<span class="text-muted">CT-e gravado sem IBS e CBS.</span>');
        },
    };
}
