<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil e Escrita > Relatórios gerenciais > Posição do estoque inventariado (SAX desktop: CONTABIL/RelPosicaoInvent.pas,
 * com as correções do commit 23e3fe89d do desktop): saldo de cada produto numa data, a partir do último inventário
 * encerrado da empresa mais o movimento das notas. Só leitura: a grid consulta a API (/contabil_posicao_inventario) pelo
 * JS e a exportação (XLSX, CSV e o relatório em PDF) sai daqui, com todas as linhas dos filtros.
 *
 * Permissão: 096.05 (Relatórios de Inventários), a mesma que o desktop pede para o relatório.
 */
class Inventory_position extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Escrita Fiscal > 096 - Inventários > 05 - Relatórios
    private const PERMISSAO = '096.05';
    private const TELA = 'accounting/inventory_position';
    private const UNIDADES = ['entrada' => 'Padrão de entrada', 'saida' => 'Padrão de saída', 'todas' => 'Todas as unidades'];
    private const SITUACOES = ['todas' => 'Todas', 'negativo' => 'Negativo', 'positivo' => 'Positivo'];
    private const ORDENS = ['descricao', 'codigo', 'saldo'];

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('accounting/inventories'));
        }
        return view('accounting/inventory_position/index', [
            'pagetitle' => 'Posição do estoque inventariado',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/inventory_position/index.js'],
        ]);
    }

    /** Filtros da tela (os mesmos da grid), já conferidos; a API confere de novo. */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $tipos = array_values(array_filter(explode(',', $g('tipos')), fn($t) => preg_match('/^\d{1,2}$/', $t)));
        return [
            'filial'        => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'data'          => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g('data')) ? $g('data') : '',
            'produto'       => preg_match('/^\d+$/', $g('produto')) ? $g('produto') : '',
            'produto_texto' => mb_substr($g('produto_texto'), 0, 200),
            'tipos'         => implode(',', $tipos),
            'tipos_texto'   => mb_substr($g('tipos_texto'), 0, 400),
            'unidade'       => isset(self::UNIDADES[$g('unidade')]) ? $g('unidade') : 'entrada',
            'situacao'      => isset(self::SITUACOES[$g('situacao')]) ? $g('situacao') : 'todas',
            'zerados'       => $g('zerados') === 'S' ? 'S' : 'N',
            'texto'         => mb_substr($g('texto'), 0, 200),
        ];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function quantidade($valor, int $casas): string
    {
        return number_format((float) $valor, $casas, ',', '.');
    }

    /**
     * Exporta a posição com os filtros e a ordem da tela, com todas as linhas.
     * GET accounting/inventory_position/exportar/{csv|xlsx|pdf}?filial=&data=&produto=&tipos=&unidade=&situacao=&zerados=&texto=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'accounting/inventories')) {
            return $negado;
        }

        $f = $this->lerFiltros();
        $ordem = in_array($this->request->getGet('ordem'), self::ORDENS, true) ? $this->request->getGet('ordem') : 'descricao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';
        $resposta = $this->curl->request('GET', 'contabil_posicao_inventario/', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter([
                'filial' => $f['filial'], 'data' => $f['data'], 'produto' => $f['produto'], 'tipos' => $f['tipos'], 'unidade' => $f['unidade'],
                'situacao' => $f['situacao'], 'zerados' => $f['zerados'], 'texto' => $f['texto'],
            ], fn($v) => $v !== '') + ['limit' => 0, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a posição do estoque inventariado agora. Volte e tente novamente.');
        }

        $casas = (int) ($dados->casas ?? 2);
        $arquivo = 'posicao-estoque-inventariado-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($f, $dados);
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            // Muitos produtos: o dompdf precisa de mais memória e tempo que o padrão
            ini_set('memory_limit', '1024M');
            set_time_limit(600);
            $colunas = [
                ['titulo' => 'Código', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Cód. de barras', 'largura' => '12%'],
                ['titulo' => 'Referência', 'largura' => '11%'],
                ['titulo' => 'Descrição do produto', 'largura' => '34%'],
                ['titulo' => 'No inventário', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Movimento', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Saldo', 'largura' => '10%', 'classe' => 'num'],
                ['titulo' => 'Unid.', 'largura' => '6%'],
            ];
            $linhas = array_map(fn($r) => [
                (int) $r->produto, (string) $r->num_fabricante, (string) $r->num_original, (string) $r->descricao,
                self::quantidade($r->qtde_inventario, $casas), self::quantidade($r->movimento, $casas),
                (float) $r->saldo < 0 ? ['texto' => self::quantidade($r->saldo, $casas), 'cor' => '#fee2e2'] : self::quantidade($r->saldo, $casas),
                (string) $r->unidade,
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Posição do estoque inventariado', $colunas, $linhas, $descricao, 'landscape', [
                'empresa' => $this->empresa($f['filial']),
            ]);
        }

        $linhas = [['Código', 'Cód. de barras', 'Referência', 'Descrição do produto', 'Tipo do produto', 'Unidade', 'Fator de quantidade',
            'Quantidade no inventário', 'Movimento no período', 'Saldo']];
        foreach ($dados->data as $r) {
            $linhas[] = [
                (int) $r->produto, (string) $r->num_fabricante, (string) $r->num_original, (string) $r->descricao, (string) $r->tipo_nome,
                (string) $r->unidade, (float) $r->fator_qtde, round((float) $r->qtde_inventario, $casas), round((float) $r->movimento, $casas), (float) $r->saldo,
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Posição do estoque', $linhas, $descricao, [2, 3], 'E2');
    }

    /** Empresa escolhida, para o cabeçalho do PDF (no lugar da primeira ativa); null usa o padrão. */
    private function empresa($filial)
    {
        $resposta = $this->curl->request('GET', 'empresa/' . (int) $filial, ['http_errors' => false]);
        $empresa = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 && isset($empresa->codigo) ? $empresa : null;
    }

    private function descreverFiltros(array $f, object $dados): string
    {
        $empresa = $dados->empresa ?? null;
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : $f['filial'])];
        $partes[] = 'Movimentos até ' . self::data($f['data']);
        $partes[] = !empty($dados->inventario)
            ? 'Inventário base: ' . $dados->inventario->codigo . ' (encerrado em ' . self::data($dados->inventario->data_final) . ')'
            : 'Sem inventário encerrado anterior à data';
        $partes[] = 'Período: ' . ($dados->periodo_texto ?? '');
        $partes[] = 'Saldo no ' . mb_strtolower(self::UNIDADES[$f['unidade']]);
        if ($f['produto'] !== '') {
            $partes[] = 'Produto: ' . ($f['produto_texto'] !== '' ? $f['produto_texto'] : $f['produto']);
        } elseif ($f['tipos_texto'] !== '') {
            $partes[] = 'Tipos: ' . $f['tipos_texto'];
        }
        if ($f['situacao'] !== 'todas') {
            $partes[] = 'Situação: ' . self::SITUACOES[$f['situacao']];
        }
        $partes[] = $f['zerados'] === 'S' ? 'Com estoque zerado' : 'Sem estoque zerado';
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        $partes[] = 'Negativos: ' . number_format((int) ($dados->negativos ?? 0), 0, ',', '.');
        return implode(' · ', $partes);
    }
}
