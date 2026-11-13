<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\PlanilhaCarregamento;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * PPCP > Previsão de carregamento (recurso exclusivo: Config\Empresas 'previsao_carregamento', hoje a Amplisign).
 * Painel com os itens dos pedidos de venda que têm ordem de produção, agrupados por pedido (cliente, dealer, região,
 * VT, survey e projeto do projeto do pedido), a situação de cada item, a exportação e o checklist de carregamento.
 * Os dados vêm de GET /previsao_carregamento e /previsao_carregamento/checklist (API, controllers/ppcp/previsao_carregamento.js).
 *
 * Permissões (Aba PPCP > Producao > 1028 - Previsão de carregamento): .01 Consultar, .02 Checklist de carregamento, .03 Relatórios.
 */
class LoadingForecast extends BaseController
{
    private const CONSULTAR = '1028.01';
    private const CHECKLIST = '1028.02';
    private const RELATORIOS = '1028.03';
    private const SITUACOES = ['carregado' => 'Carregado', 'concluido' => 'Concluído', 'aguardando' => 'Aguardando informações', 'pendente' => 'Pendente'];
    private const CORES = ['carregado' => '#0069d9', 'concluido' => '#28a745', 'aguardando' => '#d39e00', 'pendente' => '#dc3545'];
    private const ORDENS = ['pedido', 'data_pedido', 'cliente', 'data_programada'];
    private const MAX_CHECKLIST = 10;

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Previsão de carregamento',
            'controller' => '\App\Controllers\Ppcp\LoadingForecast',
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Recurso feito para uma empresa: as demais não têm a tela (nem pelo endereço). */
    private function semRecurso(): bool
    {
        return !empresa_recurso('previsao_carregamento');
    }

    public function index()
    {
        if ($this->semRecurso()) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        $this->context['styles'] = [
            '/plugins/toastr/toastr.min.css',
            '/plugins/select2/css/select2.min.css',
            '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
        ];
        $this->context['scripts'] = [
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js',
            '/plugins/toastr/toastr.min.js',
        ];
        $this->context['scripts_m'] = ['/dist/js/ppcp/loading_forecast/index.js'];
        return view('ppcp/loading_forecast/index', $this->context);
    }

    /** Parâmetros da listagem repassados à API (filtros rápidos, avançado, seleção e ordem). */
    private function parametros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $query = ['modo' => 'itens', 'limit' => -1];
        foreach (['texto', 'pedido', 'cliente', 'dealer', 'situacao', 'pedidos', 'filial', 'data_de', 'data_ate', 'avancado', 'ordem_itens'] as $campo) {
            if ($g($campo) !== '') $query[$campo] = $g($campo);
        }
        if (preg_match('/^\d+(,\d+){0,999}$/', $g('ids'))) $query['ids'] = $g('ids');
        $query['ordem'] = in_array($g('ordem'), self::ORDENS, true) ? $g('ordem') : 'pedido';
        $query['direcao'] = $g('direcao') === 'asc' ? 'asc' : 'desc';
        return $query;
    }

    private function descreverFiltros(): string
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($d) => $d !== '' ? date('d/m/Y', strtotime($d)) : '…';
        $partes = [$g('pedidos') === 'todos' ? 'Todos os pedidos com OP' : 'Pedidos em aberto com OP'];
        if ($g('ids') !== '') {
            $n = count(explode(',', $g('ids')));
            $partes = [$n === 1 ? 'Somente o pedido selecionado' : "Somente os {$n} pedidos selecionados"];
        }
        if ($g('situacao') !== '' && isset(self::SITUACOES[$g('situacao')])) $partes[] = 'Situação: ' . self::SITUACOES[$g('situacao')];
        if ($g('data_de') !== '' || $g('data_ate') !== '') $partes[] = 'Programados de ' . $data($g('data_de')) . ' a ' . $data($g('data_ate'));
        if ($g('pedido') !== '') $partes[] = 'Pedido: "' . $g('pedido') . '"';
        if ($g('cliente') !== '') $partes[] = 'Cliente: "' . $g('cliente') . '"';
        if ($g('dealer') !== '') $partes[] = 'Dealer: ' . ($g('dealer_nome') !== '' ? $g('dealer_nome') : $g('dealer'));
        if ($g('filial') !== '') $partes[] = 'Empresa: ' . ($g('filial_nome') !== '' ? $g('filial_nome') : $g('filial'));
        if ($g('texto') !== '') $partes[] = 'Busca: "' . $g('texto') . '"';
        if ($g('avancado') !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    /**
     * GET ppcp/loading_forecast/exportar/{csv|xlsx|pdf}: todos os itens dos filtros atuais (ou dos pedidos selecionados).
     * Planilha e CSV: dados do pedido + as colunas escolhidas na grid; o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true) || $this->semRecurso()) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::RELATORIOS, 'ppcp/loading_forecast')) {
            return $negado;
        }

        $resposta = $this->curl->request('GET', 'previsao_carregamento', ['http_errors' => false, 'timeout' => 120, 'query' => $this->parametros()]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::CONSULTAR));
            return redirect()->to(base_url('ppcp/home'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da previsão de carregamento agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'previsao-de-carregamento-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros();
        $dataBr = fn($v) => !empty($v) && substr((string) $v, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $v, 0, 10))) : '';
        $qtd = fn($v) => rtrim(rtrim(number_format((float) $v, 3, ',', '.'), '0'), ',');
        $cliente = fn($r) => trim((string) ($r->cliente_apelido ?: $r->cliente_nome));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Pedido / cliente', 'largura' => '22%'],
                ['titulo' => 'Tipo', 'largura' => '10%'],
                ['titulo' => 'Item', 'largura' => '28%'],
                ['titulo' => 'Qtd.', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Programada', 'largura' => '9%'],
                ['titulo' => 'Situação', 'largura' => '13%'],
                ['titulo' => 'Finalizada', 'largura' => '10%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => 'Pedido ' . $r->pedido_numero . ' · ' . $cliente($r), 'sub' => implode(' · ', array_filter([$r->dealer ?? '', trim(($r->cidade ?? '') . (!empty($r->uf) ? '/' . $r->uf : ''), '/')]))],
                $r->tipo ?? '',
                ['texto' => $r->descricao ?? '', 'sub' => 'Cód. ' . $r->produto . (!empty($r->ops_lista) ? ' · OP ' . $r->ops_lista : '')],
                $qtd($r->quantidade) . ' ' . ($r->unidade ?? ''),
                $dataBr($r->data_programada ?? '') . (($r->atrasado ?? 'N') === 'S' ? ' (vencida)' : ''),
                ['texto' => self::SITUACOES[$r->situacao] ?? '', 'cor' => self::CORES[$r->situacao] ?? '#6c757d'],
                $dataBr($r->data_finalizada ?? ''),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Previsão de carregamento', $colunas, $linhas, $descricaoFiltros, 'landscape');
        }

        // Dados do pedido em todas as linhas + as colunas do item escolhidas na grid
        $fixas = [
            ['Pedido', fn($r) => (string) $r->pedido_numero, true],
            ['Data do pedido', fn($r) => $dataBr($r->data_pedido ?? ''), false],
            ['Cliente', fn($r) => trim((string) $r->cliente_nome), true],
            ['Dealer / marca', fn($r) => (string) ($r->dealer ?? ''), true],
            ['Cidade', fn($r) => (string) ($r->cidade ?? ''), true],
            ['UF', fn($r) => (string) ($r->uf ?? ''), true],
            ['Região', fn($r) => (string) ($r->regiao ?? ''), true],
            ['Projeto (obra)', fn($r) => (string) ($r->projeto ?? ''), true],
            ['Visita técnica (VT)', fn($r) => $dataBr($r->data_vt ?? ''), false],
            ['Survey', fn($r) => $dataBr($r->data_survey ?? ''), false],
            ['Projeto concluído', fn($r) => $dataBr($r->data_projeto ?? ''), false],
        ];
        $chaves = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? explode(',', (string) $this->request->getGet('colunas')) : [];
        $colunasTexto = [];
        $itens = $chaves ? $exportacao->linhasDasColunas('previsao_carregamento', $chaves, $dados->data, $colunasTexto, [
            'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? '', false]],
            'tipo_item' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->tipo ?? ''), true]],
            'produto' => fn($c) => [[$c->rotulo, fn($r) => trim(($r->descricao ?? '') . (!empty($r->complemento) ? ' - ' . $r->complemento : '')), true]],
            'etapas' => fn($c) => [[$c->rotulo, fn($r) => $r->etapas ? $r->etapas_finalizadas . '/' . $r->etapas : '', true]],
            // "Projeto": a data do projeto em dd/mm/aaaa, "Entregue" ou "FALTA PROJETO" (como na planilha de carregamento)
            'projeto_planilha' => fn($c) => [[$c->rotulo, fn($r) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($r->projeto_planilha ?? '')) ? $dataBr($r->projeto_planilha) : (string) ($r->projeto_planilha ?? ''), true]],
        ]) : [];
        if (!$itens) {
            // Sem colunas escolhidas (ou catálogo indisponível): as colunas padrão do item
            $itens = [['Item', 'Código', 'OP', 'Projeto', 'Tipo', 'Descrição', 'UM', 'Quantidade', 'Etapa atual', 'Data programada', 'Data finalizada', 'Situação', 'Observações']];
            foreach ($dados->data as $r) {
                $projeto = (string) ($r->projeto_planilha ?? '');
                $itens[] = [$r->sequencia, $r->produto, (string) ($r->ops_lista ?? ''), preg_match('/^\d{4}-\d{2}-\d{2}$/', $projeto) ? $dataBr($projeto) : $projeto,
                    $r->tipo ?? '', $r->descricao ?? '', $r->unidade ?? '', (float) $r->quantidade, (string) ($r->etapa_atual ?? ''),
                    $dataBr($r->data_programada ?? ''), $dataBr($r->data_finalizada ?? ''), self::SITUACOES[$r->situacao] ?? '', (string) ($r->observacoes ?? '')];
            }
            $colunasTexto = [3, 4, 5, 6, 7, 9, 13];
        }
        $linhas = [array_merge(array_column($fixas, 0), $itens[0])];
        foreach ($dados->data as $i => $r) {
            $linhas[] = array_merge(array_map(fn($f) => ($f[1])($r), $fixas), $itens[$i + 1]);
        }
        $textoFixas = array_keys(array_filter(array_column($fixas, 2)));
        $colunasTexto = array_merge(array_map(fn($i) => $i + 1, $textoFixas), array_map(fn($i) => $i + count($fixas), $colunasTexto));

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Previsão de carregamento', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
    }

    /**
     * GET ppcp/loading_forecast/exportar/carregamento/xlsx: "Planilha de carregamento (Excel)", no formato do "Baixar Excel"
     * do Controle de Obras (App\Libraries\PlanilhaCarregamento). Itens dos filtros atuais (ou dos pedidos selecionados)
     * programados a partir da data "Programada de" da tela (sem ela, de hoje), um bloco por pedido em cada dia.
     * Acima de 1.000 itens a tela agenda a geração em segundo plano (Notificacoes::exportar), que chama este método.
     */
    public function planilhaCarregamento()
    {
        if ($this->semRecurso()) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::RELATORIOS, 'ppcp/loading_forecast')) {
            return $negado;
        }

        // "A partir de": a data inicial do filtro de data programada ou hoje
        $dataDe = trim((string) $this->request->getGet('data_de'));
        $desde = preg_match('/^\d{4}-\d{2}-\d{2}$/', $dataDe) && strtotime($dataDe) ? $dataDe : date('Y-m-d');
        $query = array_merge($this->parametros(), ['ordem' => 'carregamento', 'data_de' => $desde]);
        unset($query['direcao'], $query['ordem_itens']);

        $resposta = $this->curl->request('GET', 'previsao_carregamento', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::CONSULTAR));
            return redirect()->to(base_url('ppcp/home'));
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a planilha de carregamento agora. Volte e tente novamente.');
        }

        $planilha = (new PlanilhaCarregamento())->montar($dados->data, $desde);
        if (!$planilha) {
            return $this->response->setStatusCode(422)->setBody('Nenhum item programado a partir de ' . date('d/m/Y', strtotime($desde)) . ' com os filtros atuais. Volte, ajuste a data "Programada de" ou os filtros e exporte de novo.');
        }
        return (new Exportacao($this->curl))->planilha('Planilha de Carregamento ' . PlanilhaCarregamento::nome($desde), $planilha);
    }

    /**
     * GET ppcp/loading_forecast/checklist?pedidos=1,2: checklist de carregamento em PDF (até 10 pedidos, um por página),
     * com os itens e os insumos para conferir e o bloco de assinaturas.
     */
    public function checklist()
    {
        if ($this->semRecurso()) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::CHECKLIST, 'ppcp/loading_forecast')) {
            return $negado;
        }
        $pedidos = (string) $this->request->getGet('pedidos');
        if (!preg_match('/^\d+(,\d+){0,' . (self::MAX_CHECKLIST - 1) . '}$/', $pedidos)) {
            return $this->response->setStatusCode(422)->setBody('Escolha de 1 a ' . self::MAX_CHECKLIST . ' pedidos para o checklist de carregamento.');
        }

        $resposta = $this->curl->request('GET', 'previsao_carregamento/checklist', ['http_errors' => false, 'timeout' => 60, 'query' => ['pedidos' => $pedidos]]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::CHECKLIST));
            return redirect()->to(base_url('ppcp/loading_forecast'));
        }
        if ($resposta->getStatusCode() !== 200 || empty($dados->data)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 404 ? 404 : 502)
                ->setBody(strip_tags($dados->message ?? 'Não foi possível gerar o checklist de carregamento agora. Volte e tente novamente.'));
        }

        $corpo = view('ppcp/loading_forecast/checklist_pdf', ['pedidos' => $dados->data, 'situacoes' => self::SITUACOES]);
        $estilos = view('ppcp/loading_forecast/checklist_estilos');
        $n = count($dados->data);
        $descricao = $n === 1 ? 'Pedido ' . $dados->data[0]->pedido_numero : $n . ' pedidos';
        $arquivo = 'checklist-carregamento-' . ($n === 1 ? preg_replace('/[^A-Za-z0-9._-]+/', '-', (string) $dados->data[0]->pedido_numero) : date('Ymd-Hi'));
        return (new Exportacao($this->curl))->pdf($arquivo, 'Checklist de carregamento', [], [], $descricao, 'portrait', ['corpo' => $corpo, 'estilos' => $estilos, 'total' => array_sum(array_map(fn($p) => count($p->itens), $dados->data))]);
    }
}
