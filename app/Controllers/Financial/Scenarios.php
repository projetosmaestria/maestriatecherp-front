<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Cenários (TFRM_ConsultaCenario / TFRM_CadastroCenario / TFRM_ConsultaPrevisao do desktop, permissão 168):
 * listagem dos cenários, cadastro com a previsão mensal na mesma página, exportação da listagem e da previsão.
 * Os dados e as regras ficam na API /cenario.
 */
class Scenarios extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Movimentação > 168 - Cenários
    private const PERMISSAO_CONSULTAR = '168.01';
    private const PERMISSAO_NOVO = '168.02';
    private const PERMISSAO_ALTERAR = '168.03';
    private const PERMISSAO_RELATORIOS = '168.05';
    private const LIMITE_PDF = 500;

    private const ORDENACOES = ['codigo', 'nome', 'ano', 'empresa', 'centro', 'teto_gastos', 'projeto', 'data_geracao', 'data_alteracao'];
    public const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cenários',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('financial/scenarios'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/scenarios') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/financial/scenarios/index.js';
        return $this->tela('financial/scenarios/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->context['duplicar'] = ctype_digit((string) $this->request->getGet('duplicar')) ? (int) $this->request->getGet('duplicar') : 0;
        $this->scripts_m[] = '/dist/js/financial/scenarios/create.js';
        return $this->tela('financial/scenarios/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/scenarios/edit.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/scenarios/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/scenarios/view.js';
        $this->context['id'] = (int) $id;
        return $this->tela('financial/scenarios/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        return array_filter([
            'texto' => $g('texto'),
            'ano' => preg_match('/^\d{4}$/', $g('ano')) ? $g('ano') : '',
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'centro' => ctype_digit($g('centro')) ? $g('centro') : '',
            'teto' => in_array($g('teto'), ['S', 'N'], true) ? $g('teto') : '',
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os cenários com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/scenarios/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&empresa_texto=&centro_texto=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        // O PDF tem layout próprio, mas precisa do resultado previsto
        $pedidas = $formato === 'pdf' ? 'codigo,nome,ano,empresa,centro,teto_gastos,receita,despesa,resultado' : $colunas;
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('cenario/', array_merge($filtros, array_filter(['colunas' => $pedidas]), [
            'offset' => 0, 'limit' => -1,
        ], $ordem !== '' ? ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] : []));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cenarios-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('empresa_texto'), $g('centro_texto'), $g('avancado_texto'));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' cenários (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%'], ['titulo' => 'Cenário', 'largura' => '30%'], ['titulo' => 'Ano', 'largura' => '6%'],
                ['titulo' => 'Empresa / centro de custo', 'largura' => '22%'], ['titulo' => 'Teto', 'largura' => '6%'],
                ['titulo' => 'Receita', 'largura' => '10%', 'classe' => 'num'], ['titulo' => 'Despesa', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Resultado', 'largura' => '10%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                (string) $r->codigo,
                ['texto' => (string) $r->nome, 'sub' => trim(($r->projeto_texto ?? '') . (!empty($r->atividade_texto) ? ' · ' . $r->atividade_texto : ''))],
                (string) $r->ano,
                ['texto' => $r->empresa !== '' ? (string) $r->empresa : 'Todas as empresas', 'sub' => (string) ($r->centro_texto ?? '')],
                ($r->teto_gastos ?? 'N') === 'S' ? 'Sim' : 'Não',
                self::moeda($r->col_receita ?? 0), self::moeda($r->col_despesa ?? 0), self::moeda($r->col_resultado ?? 0),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Cenários', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cenarios', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cenario' => fn($c) => [[$c->rotulo, fn($r) => (string) $r->nome, false]],
                'texto' => fn($c) => [[$c->rotulo, fn($r) => $c->coluna === 'empresa' && (string) $r->empresa === '' ? 'Todas as empresas' : trim((string) ($r->{$c->dado} ?? '')), true]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Cenários', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Cenário', 'Ano', 'Empresa', 'Centro de custo', 'Projeto', 'Atividade', 'Teto de gastos']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) $r->nome, (int) $r->ano, $r->empresa !== '' ? (string) $r->empresa : 'Todas as empresas',
                (string) ($r->centro_texto ?? ''), (string) ($r->projeto_texto ?? ''), (string) ($r->atividade_texto ?? ''), ($r->teto_gastos ?? 'N') === 'S' ? 'Sim' : 'Não'];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cenários', $linhas, $descricao, [], 'C2');
    }

    /**
     * Previsão mensal de um cenário em planilha (o "Exportar para Excel" da previsão do desktop): conta, tipo, os doze
     * meses e o total, com as sintéticas já somadas e os totais de receita, despesa e resultado no fim.
     * GET financial/scenarios/previsao/{id}/{xlsx|csv}?todas=1
     */
    public function exportarPrevisao($id, $formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx'], true) || !ctype_digit((string) $id)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $resposta = $this->curl->request('GET', 'cenario/' . (int) $id, ['http_errors' => false]);
        $c = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 404) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($resposta->getStatusCode() !== 200 || !isset($c->contas)) {
            return $this->response->setStatusCode($resposta->getStatusCode() === 403 ? 403 : 502)
                ->setBody(strip_tags($c->message ?? 'Não foi possível gerar a planilha da previsão agora. Volte e tente novamente.'));
        }
        $somenteComValor = $this->request->getGet('todas') !== '1';
        $linhas = [array_merge(['Código contábil', 'Conta', 'Tipo', 'Receita/Despesa'], self::MESES, ['Total'])];
        foreach ($c->contas as $conta) {
            $total = array_sum(array_map('floatval', $conta->meses));
            if ($somenteComValor && !$conta->sintetica && abs($total) < 0.005 && !array_filter($conta->meses, fn($v) => abs((float) $v) >= 0.005)) {
                continue;
            }
            $linhas[] = array_merge(
                [(string) $conta->cod_contabil, (string) $conta->nome, $conta->sintetica ? 'Sintética' : 'Analítica',
                    ['R' => 'Receita', 'D' => 'Despesa'][$conta->receita_despesa] ?? ''],
                array_map('floatval', $conta->meses),
                [round($total, 2)]
            );
        }
        $totais = $c->totais ?? null;
        if ($totais) {
            foreach (['receita' => 'Total de receitas', 'despesa' => 'Total de despesas', 'resultado' => 'Resultado'] as $campo => $rotulo) {
                $linhas[] = array_merge(['', $rotulo, '', ''], array_map(fn($m) => (float) $m->$campo, $totais->meses), [(float) $totais->$campo]);
            }
        }
        $arquivo = 'cenario-' . (int) $id . '-previsao-' . date('Ymd-Hi');
        $descricao = 'Cenário ' . $c->codigo . ' - ' . $c->nome . ' · Ano ' . $c->ano . ' · Empresa: ' . ($c->empresa !== '' ? $c->empresa : 'todas')
            . ($c->centro_texto ? ' · Centro de custo: ' . $c->centro_texto : '') . ($somenteComValor ? ' · Só as contas com valor' : '');
        $exportacao = new Exportacao($this->curl);
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Previsão do cenário', $linhas, $descricao, [1], 'C2');
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos cenários agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $empresaTexto, string $centroTexto, string $avancadoTexto): string
    {
        $partes = [];
        if (isset($f['ano'])) $partes[] = 'Ano: ' . $f['ano'];
        if (isset($f['filial'])) $partes[] = 'Empresa: ' . ($empresaTexto !== '' ? $empresaTexto : ($f['filial'] === '0' ? 'todas as empresas' : $f['filial']));
        if (isset($f['centro'])) $partes[] = 'Centro de custo: ' . ($centroTexto !== '' ? $centroTexto : $f['centro']);
        if (isset($f['teto'])) $partes[] = 'Teto de gastos: ' . ($f['teto'] === 'S' ? 'sim' : 'não');
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os cenários';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
