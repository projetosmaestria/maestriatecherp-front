import { escapar } from "../../../helpers/acoes_registro.js";
import { editar, porCimaDeOutra } from "../saida/util.js";

/*
 * Dados do veículo novo no item (grupo "veicProd" da NF-e): janela única da nota de saída manual e do faturar pedido, e a
 * consulta na visualização da nota. O valor é o do corpo da API (`dados_veiculo`). A NF-e leva um veículo por item e
 * exige todos os campos: os que podem ficar em branco vão com zero. A API confere tudo de novo.
 */

const COMBUSTIVEIS = { "01": "Álcool", "02": "Gasolina", "03": "Diesel", "04": "Gasogênio", "05": "Gás metano", "06": "Elétrico, fonte interna", "07": "Elétrico, fonte externa", "08": "Gasolina e GNC", "09": "Álcool e GNC", "10": "Diesel e GNC", "11": "Vide campo observação", "12": "Álcool e GNV", "13": "Gasolina e GNV", "14": "Diesel e GNV", "15": "GNV", "16": "Álcool e gasolina", "17": "Gasolina, álcool e GNV", "18": "Gasolina e elétrico" };
const TIPOS = { "02": "Ciclomotor", "03": "Motoneta", "04": "Motocicleta", "05": "Triciclo", "06": "Automóvel", "07": "Micro-ônibus", "08": "Ônibus", "10": "Reboque", "11": "Semirreboque", "13": "Camioneta", "14": "Caminhão", "17": "Caminhão trator", "18": "Trator de rodas", "19": "Trator de esteiras", "20": "Trator misto", "21": "Quadriciclo", "22": "Chassi plataforma", "23": "Caminhonete", "25": "Utilitário", "26": "Motor-casa" };
const CORES = { "01": "Amarela", "02": "Azul", "03": "Bege", "04": "Branca", "05": "Cinza", "06": "Dourada", "07": "Grená", "08": "Laranja", "09": "Marrom", "10": "Prata", "11": "Preta", "12": "Rosa", "13": "Roxa", "14": "Verde", "15": "Vermelha", "16": "Fantasia" };

/** tipo: lista (opcoes; padrao = sem "Escolha"), texto (max), inteiro (max) ou decimal (casas e max). */
const GRUPOS = [
    ["Identificação", [
        { chave: "chassi", rotulo: "Chassi", tipo: "texto", max: 17, obrigatorio: true, col: "col-12 col-md-6", formato: /^[A-Z0-9]{17}$/i, regra: "o chassi deve ter 17 letras e números" },
        { chave: "condicao_vin", rotulo: "Condição do chassi", tipo: "lista", opcoes: { N: "Normal", R: "Remarcado" }, padrao: "N", col: "col-6 col-md-3" },
        { chave: "codigo_marca_modelo", rotulo: "Marca/modelo (RENAVAM)", tipo: "texto", max: 6, numerico: true, obrigatorio: true, col: "col-6 col-md-3", formato: /^\d{1,6}$/, regra: "a marca/modelo deve ter só números" },
        { chave: "tipo_veiculo", rotulo: "Tipo de veículo", tipo: "lista", opcoes: TIPOS, obrigatorio: true, col: "col-12 col-sm-6 col-md-3" },
        { chave: "especie_veiculo", rotulo: "Espécie", tipo: "lista", opcoes: { 1: "Passageiro", 2: "Carga", 3: "Misto", 4: "Corrida", 5: "Tração", 6: "Especial" }, obrigatorio: true, col: "col-12 col-sm-6 col-md-3" },
        { chave: "ano_fabricacao", rotulo: "Ano de fabricação", tipo: "texto", max: 4, numerico: true, obrigatorio: true, col: "col-6 col-md-3", formato: /^(19|20)\d{2}$/, regra: "o ano de fabricação deve ter 4 números" },
        { chave: "ano_modelo", rotulo: "Ano do modelo", tipo: "texto", max: 4, numerico: true, obrigatorio: true, col: "col-6 col-md-3", formato: /^(19|20)\d{2}$/, regra: "o ano do modelo deve ter 4 números" },
    ]],
    ["Cor", [
        { chave: "codigo_cor_denatran", rotulo: "Cor (DENATRAN)", tipo: "lista", opcoes: CORES, obrigatorio: true, col: "col-12 col-sm-6 col-md-3" },
        { chave: "codigo_cor_montadora", rotulo: "Código na montadora", tipo: "texto", max: 4, obrigatorio: true, col: "col-6 col-md-3" },
        { chave: "tipo_pintura", rotulo: "Tipo de pintura", tipo: "texto", max: 1, col: "col-6 col-md-2" },
        { chave: "descricao_cor_montadora", rotulo: "Descrição na montadora", tipo: "texto", max: 40, obrigatorio: true, col: "col-12 col-md-4" },
    ]],
    ["Motor e medidas", [
        { chave: "tipo_combustivel", rotulo: "Combustível", tipo: "lista", opcoes: COMBUSTIVEIS, obrigatorio: true, col: "col-12 col-md-4" },
        { chave: "numero_motor", rotulo: "Número do motor", tipo: "texto", max: 21, col: "col-12 col-md-5" },
        { chave: "serial", rotulo: "Número de série", tipo: "texto", max: 9, col: "col-12 col-md-3" },
        { chave: "potencia_cavalos", rotulo: "Potência (CV)", tipo: "inteiro", max: 9999, col: "col-6 col-md-3" },
        { chave: "cilindradas", rotulo: "Cilindradas (cm³)", tipo: "inteiro", max: 9999, col: "col-6 col-md-3" },
        { chave: "peso_liquido", rotulo: "Peso líquido", tipo: "decimal", casas: 2, max: 99999.99, col: "col-6 col-md-3" },
        { chave: "peso_bruto", rotulo: "Peso bruto", tipo: "decimal", casas: 2, max: 99999.99, col: "col-6 col-md-3" },
        { chave: "capacidade_maxima_tracao", rotulo: "Tração máxima (t)", tipo: "decimal", casas: 4, max: 999.9999, col: "col-6 col-md-3" },
        { chave: "distancia_eixos", rotulo: "Distância entre eixos", tipo: "inteiro", max: 9999, col: "col-6 col-md-3" },
        { chave: "lotacao", rotulo: "Lotação (pessoas)", tipo: "inteiro", max: 999, col: "col-6 col-md-3" },
    ]],
    ["Venda", [
        { chave: "tipo_operacao", rotulo: "Tipo de operação", tipo: "lista", opcoes: { 0: "Outras", 1: "Venda concessionária", 2: "Faturamento direto para consumidor final", 3: "Venda direta para grandes consumidores" }, padrao: "0", col: "col-12 col-md-5" },
        { chave: "condicao_veiculo", rotulo: "Condição do veículo", tipo: "lista", opcoes: { 1: "Acabado", 2: "Inacabado", 3: "Semiacabado" }, padrao: "1", col: "col-12 col-sm-6 col-md-3" },
        { chave: "restricao", rotulo: "Restrição", tipo: "lista", opcoes: { 0: "Não há", 1: "Alienação fiduciária", 2: "Arrendamento mercantil", 3: "Reserva de domínio", 4: "Penhor de veículos", 9: "Outras" }, padrao: "0", col: "col-12 col-sm-6 col-md-4" },
    ]],
];
const CAMPOS = GRUPOS.flatMap(([, campos]) => campos);
const numeroBr = (v, c) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: c.casas || 0, maximumFractionDigits: c.casas || 0 });
/** "1.250,50", "1250,50" ou "1250.50" → 1250.5; NaN se não for número. */
const lerNumero = (t) => Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);

/** "Chassi 9BW... · Reboque · 2026/2027". */
export const textoVeiculo = (v) => [`Chassi ${v.chassi}`, TIPOS[v.tipo_veiculo], `${v.ano_fabricacao}/${v.ano_modelo}`].filter(Boolean).join(" · ");

function campoHtml(c, v) {
    const id = `dv_${c.chave}`;
    const valor = v[c.chave];
    const tem = valor !== undefined && valor !== null && String(valor) !== "";
    let entrada;
    if (c.tipo === "lista") {
        const atual = tem ? String(valor) : c.padrao || "";
        // Object.keys põe os números inteiros antes ("10") dos que começam com zero ("01"): ordena pelo código
        const chaves = Object.keys(c.opcoes).sort((a, b) => a.localeCompare(b));
        entrada = `<select class="form-control" id="${id}">${c.padrao ? "" : '<option value="">Escolha</option>'}${chaves.map((k) => `<option value="${k}" ${k === atual ? "selected" : ""}>${escapar(c.opcoes[k])}</option>`).join("")}</select>`;
    } else if (c.tipo === "texto") {
        entrada = `<input type="text" class="form-control ${c.chave === "chassi" ? "text-uppercase" : ""}" id="${id}" maxlength="${c.max}" autocomplete="off" ${c.numerico ? 'inputmode="numeric"' : ""} value="${tem ? escapar(valor) : ""}">`;
    } else {
        entrada = `<input type="text" class="form-control text-right" id="${id}" autocomplete="off" inputmode="${c.tipo === "inteiro" ? "numeric" : "decimal"}" placeholder="${numeroBr(0, c)}" value="${Number(valor) ? numeroBr(valor, c) : ""}">`;
    }
    return `<div class="form-group ${c.col}"><label for="${id}" ${c.obrigatorio ? 'class="obrigatorio"' : ""}>${escapar(c.rotulo)}</label>${entrada}</div>`;
}

/** Lê a janela: { valor, faltas: [[seletor, mensagem]] }. */
function ler($j) {
    const valor = {};
    const faltas = [];
    for (const c of CAMPOS) {
        const id = `#dv_${c.chave}`;
        const t = String($j.find(id).val() || "").trim();
        const nome = c.rotulo.toLowerCase().replace("renavam", "RENAVAM").replace("denatran", "DENATRAN");
        if (!t) { if (c.obrigatorio) faltas.push([id, `informe ${nome}`]); continue; }
        if (c.formato && !c.formato.test(t)) { faltas.push([id, c.regra]); continue; }
        if (c.tipo === "inteiro" || c.tipo === "decimal") {
            const n = lerNumero(t);
            if (!(n >= 0) || n > c.max || (c.tipo === "inteiro" && !Number.isInteger(n))) { faltas.push([id, `${nome}: use um número de 0 a ${numeroBr(c.max, c)}`]); continue; }
            valor[c.chave] = n;
        } else valor[c.chave] = c.chave === "chassi" ? t.toUpperCase() : t;
    }
    return { valor, faltas };
}

/** opcoes: subtitulo, valor (o digitado), quantidade do item, remover (mostra "Tirar os dados") e aoAplicar(valor | null). */
export function abrirDadosVeiculo({ subtitulo, valor, quantidade = 1, remover = false, aoAplicar }) {
    const v = valor || {};
    const $m = editar({
        titulo: "Dados do veículo", subtitulo, tamanho: "modal-lg",
        corpo: `${Number(quantidade) !== 1 ? '<div class="alert alert-warning py-2"><i class="fas fa-exclamation-triangle mr-1"></i>A NF-e leva um veículo por item e a quantidade deste não é 1. Use um item para cada veículo.</div>' : ""}
            ${GRUPOS.map(([nome, campos]) => `<h6 class="mt-1">${nome}</h6><div class="form-row">${campos.map((c) => campoHtml(c, v)).join("")}</div>`).join("")}
            <div class="ajuda">Para a NF-e de veículo novo. Os campos sem asterisco em branco vão com zero.</div>
            <div class="campo-alerta text-danger mt-2" id="dv_erro" role="alert"></div>`,
        remover: remover ? { rotulo: "Tirar os dados", acao: () => aoAplicar(null) } : null,
        aoConfirmar: ($j) => {
            const { valor: novo, faltas } = ler($j);
            $j.find(".is-invalid").removeClass("is-invalid");
            faltas.forEach(([id]) => $j.find(id).addClass("is-invalid"));
            $j.find("#dv_erro").text(faltas.length ? `Corrija: ${faltas.map((f) => f[1]).join("; ")}.` : "");
            if (faltas.length) { $j.find(faltas[0][0]).trigger("focus"); return false; }
            aoAplicar(novo);
            return true;
        },
    });
    $m.on("input change", "input,select", function () { $(this).removeClass("is-invalid"); if (!$m.find(".is-invalid").length) $m.find("#dv_erro").text(""); });
    porCimaDeOutra($m);
    return $m;
}

/** Consulta dos dados gravados na nota (visualização). */
export function verDadosVeiculo(v, subtitulo = "") {
    const mostrar = (c) => {
        const x = v[c.chave];
        if (c.tipo === "lista") return c.opcoes[x] || x || "—";
        if (c.tipo === "texto") return x || "—";
        return numeroBr(x || 0, c);
    };
    return editar({
        titulo: "Dados do veículo", subtitulo, tamanho: "modal-lg",
        corpo: GRUPOS.map(([nome, campos]) => `<h6 class="mt-1">${nome}</h6><div class="form-row">${campos.map((c) => `<div class="col-6 col-md-4 mb-2"><div class="grid-subtitulo">${escapar(c.rotulo)}</div><div class="text-break">${escapar(mostrar(c))}</div></div>`).join("")}</div>`).join(""),
    });
}
