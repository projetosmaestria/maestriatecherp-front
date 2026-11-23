import { escapar, janela, base } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";

/*
 * Os dois relatórios de ocorrências do SAX desktop em PDF (486.04), gerados no servidor pelo modelo de relatório do
 * front (Delivery_occurrences::relatorio) com GET /ocorrencias_entrega/relatorio: "Ocorrências por nota" (formato
 * entregas: cada nota com as ocorrências dela e o total de notas) e "Agrupado por ocorrência" (formato agrupado: resumo
 * com a quantidade de cada ocorrência, as notas de cada grupo, total do grupo e total geral). Leem todo o histórico do
 * rastreio das notas (qualquer origem), como o desktop — por isso as pendentes de vínculo (sem nota) não entram; o PDF
 * avisa quantas são. Período e transportadora começam com os filtros da tela.
 */

const TITULOS = { entregas: "Ocorrências por nota", agrupado: "Agrupado por ocorrência" };
const ORIGENS = { "": "Todas as origens", ARQUIVO_OCORREN: "Arquivo OCOREN", SAX_MANUAL: "Lançada à mão", SAX_AUTOMATICO: "Automática do sistema", API: "API", INTEGRACAO: "Integração", ARQUIVO_CONEMB: "Arquivo CONEMB" };

export function abrirRelatorio(formato, { filtros, empresas, transportadora }) {
    const aviso = avisoPermissao("relatorios");
    if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    const $m = janela(`Relatório: ${TITULOS[formato]}`, "Relatório do SAX desktop em PDF, com todo o histórico do rastreio das notas", "modal-lg");
    let transp = transportadora && transportadora.codigo ? { ...transportadora } : null;
    $m.find(".modal-body").html(`
        <form id="oe_rel_form" novalidate>
            <div class="form-row">
                <div class="form-group col-12">
                    <label>Formato</label>
                    <div>
                        ${Object.entries(TITULOS).map(([v, t]) => `<div class="custom-control custom-radio custom-control-inline">
                            <input type="radio" id="oe_rel_${v}" name="oe_rel_formato" value="${v}" class="custom-control-input" ${v === formato ? "checked" : ""}>
                            <label class="custom-control-label" for="oe_rel_${v}">${t}</label></div>`).join("")}
                    </div>
                    <small class="ajuda"><strong>Por nota:</strong> cada nota com as ocorrências dela, da mais recente para a mais antiga, e o total de notas.
                        <strong>Agrupado por ocorrência:</strong> um resumo com a quantidade de cada ocorrência e, em seguida, as notas de cada uma, com o total do grupo e o total geral.
                        Os dois trazem só as ocorrências já ligadas a uma nota: as pendentes de vínculo ficam na tela (filtro Situação).</small>
                </div>
                <div class="form-group col-6 col-md-3"><label for="oe_rel_de">De</label><input type="date" id="oe_rel_de" class="form-control" value="${escapar(filtros.data_inicial || "")}"></div>
                <div class="form-group col-6 col-md-3"><label for="oe_rel_ate">Até</label><input type="date" id="oe_rel_ate" class="form-control" value="${escapar(filtros.data_final || "")}"></div>
                <div class="form-group col-12 col-md-6"><label for="oe_rel_empresa">Empresa</label>
                    <select id="oe_rel_empresa" class="form-control"><option value="">Todas as liberadas</option>${(empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}</select></div>
                <div class="form-group col-12 col-md-6"><label for="oe_rel_transp_texto">Transportadora da nota</label>
                    <div class="input-group">
                        <input type="text" id="oe_rel_transp_texto" class="form-control" readonly placeholder="Todas" value="${escapar(transp ? transp.texto : "")}">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="oe_rel_transp" aria-label="Escolher a transportadora"><i class="fas fa-search"></i></button></div>
                    </div></div>
                <div class="form-group col-12 col-md-6"><label for="oe_rel_origem">Origem</label>
                    <select id="oe_rel_origem" class="form-control">${Object.entries(ORIGENS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
                <div class="form-group col-12">
                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="oe_rel_ultima"><label class="custom-control-label" for="oe_rel_ultima">Só a última ocorrência de cada nota</label></div>
                    <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="oe_rel_previsao"><label class="custom-control-label" for="oe_rel_previsao">Mostrar a previsão de entrega do pedido</label></div>
                </div>
            </div>
        </form>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="oe_rel_gerar"><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>');
    $m.on("click", "#oe_rel_transp", () => buscarFornecedor({
        titulo: "Transportadora",
        params: {},
        aoSelecionar: (r) => { transp = { codigo: r.codigo, texto: textoFornecedor(r) }; $m.find("#oe_rel_transp_texto").val(transp.texto); },
        temValor: () => !!transp,
        aoLimpar: () => { transp = null; $m.find("#oe_rel_transp_texto").val(""); },
    }));
    $m.on("click", "#oe_rel_gerar", () => {
        const de = $m.find("#oe_rel_de").val();
        const ate = $m.find("#oe_rel_ate").val();
        if (de && ate && de > ate) return Swal.fire({ icon: "warning", title: "Período inválido", text: "A data inicial é depois da data final." });
        const params = new URLSearchParams();
        const por = (k, v) => { if (v) params.set(k, v); };
        por("data_inicial", de);
        por("data_final", ate);
        por("empresa", $m.find("#oe_rel_empresa").val());
        por("empresa_nome", $m.find("#oe_rel_empresa").val() ? $m.find("#oe_rel_empresa option:selected").text() : "");
        por("transportadora", transp && transp.codigo);
        por("transportadora_nome", transp && transp.texto);
        por("origem", $m.find("#oe_rel_origem").val());
        por("ultima", $m.find("#oe_rel_ultima").is(":checked") ? "S" : "");
        por("previsao", $m.find("#oe_rel_previsao").is(":checked") ? "S" : "");
        const escolhido = $m.find("input[name=oe_rel_formato]:checked").val() || formato;
        window.open(`${base()}/sales/delivery_occurrences/relatorio/${escolhido}?${params}`, "_blank");
    });
}
