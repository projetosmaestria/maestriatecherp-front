<?php

namespace App\Controllers\General;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use App\Libraries\LeitorPlanilha;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Tagliari > Planilhas de emplacamento: veículos emplacados por mês, importados da planilha, com o acompanhamento da equipe de
 * vendas (pendente, vendido ou perdido). Tela feita sob medida (app/Config/Empresas.php), sem equivalente no SAX desktop.
 * Permissão 1075. Os dados e as regras ficam na API /tagliari_planilha.
 */
class TagliariSheets extends BaseController
{
    public const AJUDA = 'saxweb-planilhas-de-emplacamento';

    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    private const LIMITE_PDF = 500;
    private const LIMITE_LINHAS = 20000;
    private const ORDENACOES = ['mes' => 'mês', 'produto' => 'produto', 'placa' => 'placa', 'proprietario' => 'proprietário', 'cidade' => 'cidade', 'subregiao' => 'sub-região',
        'situacao' => 'situação', 'motivo' => 'motivo', 'chassi' => 'chassi', 'documento' => 'CPF/CNPJ'];

    public function __construct()
    {
        // Nas demais empresas a rota não existe
        if (!empresa_recurso('planilhas_tagliari')) {
            throw PageNotFoundException::forPageNotFound();
        }
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Planilhas de emplacamento',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if ($negado = sem_permissao('1075.01')) return $negado;
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/index.js';
        return $this->tela('general/tagliarisheets/index');
    }

    public function edit($chassi = '')
    {
        if ($negado = sem_permissao('1075.03', 'general/TagliariSheets')) return $negado;
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/edit.js';
        $this->context['id'] = $chassi;
        return $this->tela('general/tagliarisheets/form');
    }

    public function view($chassi = '')
    {
        if ($negado = sem_permissao('1075.01')) return $negado;
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/view.js';
        $this->context['id'] = $chassi;
        return $this->tela('general/tagliarisheets/form');
    }

    public function importar()
    {
        if ($negado = sem_permissao('1075.02', 'general/TagliariSheets')) return $negado;
        $this->scripts_m[] = '/dist/js/general/tagliarisheets/importar.js';
        return $this->tela('general/tagliarisheets/importar');
    }

    /** Lê a planilha enviada e devolve o cabeçalho e as linhas; a conferência e a gravação são da API. */
    public function lerPlanilha()
    {
        if (!has_permission('1075.02')) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao('1075.02')]);
        }
        $lida = (new LeitorPlanilha())->ler($this->request->getFile('arquivo'), 45, self::LIMITE_LINHAS);
        if (isset($lida['erro'])) {
            return $this->response->setStatusCode(422)->setJSON(['message' => $lida['erro']]);
        }
        // Números inteiros grandes (CNPJ, telefone) como texto, sem notação científica
        $texto = fn($v) => $v === null ? '' : (is_float($v) && floor($v) == $v ? number_format($v, 0, '', '') : (string) $v);
        $lida['linhas'] = array_map(fn($l) => array_map($texto, $l), $lida['linhas']);
        return $this->response->setJSON($lida);
    }

    /**
     * Exporta com os filtros e a ordem da grid.
     * GET general/TagliariSheets/exportar/{csv|xlsx|pdf}?texto=&mes_de=&mes_ate=&situacao=&subregiao=&avancado=
     *     &avancado_texto=&filtros_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao('1075.05', 'general/TagliariSheets')) return $negado;

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = isset(self::ORDENACOES[$g('ordem')]) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'mes';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = array_filter([
            'texto' => $g('texto'), 'mes_de' => $g('mes_de'), 'mes_ate' => $g('mes_ate'), 'situacao' => $g('situacao'), 'subregiao' => $g('subregiao'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');

        $resposta = $this->curl->request('GET', 'tagliari_planilha/', [
            'http_errors' => false,
            'query' => array_merge($filtros, array_filter(['colunas' => $colunas]), [
                'offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos emplacamentos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'emplacamentos-' . date('Ymd-Hi');
        $titulo = 'Planilhas de emplacamento';
        $partes = ['Ordenado por ' . (self::ORDENACOES[$ordem] ?? $ordem)];
        if (isset($filtros['texto'])) $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        if ($g('filtros_texto') !== '') $partes[] = mb_strimwidth($g('filtros_texto'), 0, 300, '…');
        if (isset($filtros['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') ?: 'sim', 0, 400, '…');
        if ($dados->total > count($dados->data)) $partes[] = 'Primeiros ' . number_format(count($dados->data), 0, ',', '.') . ' de ' . number_format($dados->total, 0, ',', '.');
        $mes = fn($r) => $r->mes ? substr($r->mes, 5, 2) . '/' . substr($r->mes, 0, 4) : '';
        $local = fn($r) => implode('/', array_filter([$r->cidade, $r->estado]));

        if ($formato === 'pdf') {
            if (count($dados->data) > self::LIMITE_PDF) {
                $partes[] = 'PDF com os primeiros ' . self::LIMITE_PDF . ' de ' . number_format($dados->total, 0, ',', '.') . ' (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Mês', 'largura' => '7%'], ['titulo' => 'Produto', 'largura' => '20%'], ['titulo' => 'Placa', 'largura' => '8%'], ['titulo' => 'Proprietário', 'largura' => '26%'],
                ['titulo' => 'Cidade', 'largura' => '13%'], ['titulo' => 'Sub-região', 'largura' => '13%'], ['titulo' => 'Situação', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($r) => [$mes($r), implode(' · ', array_filter([$r->produto, $r->marca_modelo])), $r->placa, $r->proprietario, $local($r), $r->subregiao_nome,
                $r->situacao_nome . ($r->motivo ? ' (' . $r->motivo . ')' : '')], $dados->data);
            return $exportacao->pdf($arquivo, $titulo, $colunasPdf, $linhas, implode(' · ', $partes));
        }
        $linhas = $exportacao->linhasDasColunas('planilhas_emplacamento', $colunas !== '' ? explode(',', $colunas) : ['mes', 'veiculo', 'placa', 'proprietario', 'cidade', 'subregiao', 'situacao'],
            $dados->data, $colunasTexto, [
                'mes' => fn($c) => [[$c->rotulo, $mes, true]],
                'veiculo' => fn($c) => [['Produto', fn($r) => $r->produto, true], ['Marca/Modelo', fn($r) => $r->marca_modelo, true]],
                'dono' => fn($c) => [['Proprietário', fn($r) => $r->proprietario, true], ['CPF/CNPJ', fn($r) => $r->documento, true]],
                'local' => fn($c) => [['Cidade', fn($r) => $r->cidade, true], ['Estado', fn($r) => $r->estado, true]],
                'situacao' => fn($c) => [['Situação', fn($r) => $r->situacao_nome, true]],
            ]);
        if (!$linhas) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível carregar as colunas da exportação agora. Volte e tente novamente.');
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, implode(' · ', $partes), $colunasTexto, 'A2');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
