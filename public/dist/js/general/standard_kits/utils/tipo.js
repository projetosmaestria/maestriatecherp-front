/*
 * Tipo do padronizado da tela: produtos (general/standard_kits) ou serviços (general/service_kits). As duas telas usam
 * os mesmos scripts; o tipo e a rota vêm da própria página (data-tipo, data-rota e data-tela-grid em .tela).
 */

const dados = () => (document.querySelector(".tela") || { dataset: {} }).dataset;

export const ehServico = () => dados().tipo === "S";
/** Rota da tela, sem barra no início ("general/standard_kits" ou "general/service_kits"). */
export const rota = () => dados().rota || "general/standard_kits";
/** Nome da tela nas preferências de colunas e nos filtros salvos. */
export const telaGrid = () => dados().telaGrid || (ehServico() ? "padronizados_servicos" : "padronizados");
export const nomeItem = () => (ehServico() ? "serviço" : "produto");
/** Parâmetros da API com o tipo (só os de serviços mandam tipo=S; sem ele a API entende produtos). */
export const comTipo = (params = {}) => (ehServico() ? { ...params, tipo: "S" } : params);
export const tituloTela = () => (ehServico() ? "Serviços padronizados" : "Padronizados");
