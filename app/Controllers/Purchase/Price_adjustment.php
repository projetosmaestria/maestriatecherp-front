<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as DataExcel;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

/**
 * Compras > Custos e preços > Reajuste de preços (VENDAS/ReajustePrecos.pas do desktop, permissão 055.01).
 * A prévia, a conferência da planilha e a gravação são da API (controllers/compra/reajuste_precos.js), que usa o
 * serviço único de preços e confere de novo as permissões (055.01; 009.11 custos; 009.22 efetivar).
 * Aqui ficam a tela, a leitura da planilha (XLSX/CSV), o modelo para baixar e a exportação da prévia e do resultado.
 * A prévia pode ter muitos ajustes (planilha inteira), então a tela grava o estado num arquivo do usuário
 * (estado()) e a exportação lê dali, em vez de levar tudo na URL.
 */
class Price_adjustment extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > Produtos > Reajuste > 055
    private const PERMISSAO = '055.01';
    private const LIMITE_PLANILHA = 20000;

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Reajuste de preços',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index() {
        if ($negado = sem_permissao(self::PERMISSAO)) {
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
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/price_adjustment/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/price_adjustment/index', $this->context);
    }

    /* ---------------------------------------------------------------- estado da prévia (arquivo do usuário) */

    private function arquivoEstado(string $id): string
    {
        $pasta = WRITEPATH . 'reajuste/' . empresa_pasta();
        if (!is_dir($pasta)) {
            mkdir($pasta, 0775, true);
        }
        session();
        return $pasta . '/' . sha1(session_id() . '|' . preg_replace('/[^a-z0-9]/', '', strtolower($id))) . '.json';
    }

    /** Apaga os estados com mais de 2 dias. */
    private function limparEstados(): void
    {
        foreach (glob(WRITEPATH . 'reajuste/' . empresa_pasta() . '/*.json') ?: [] as $f) {
            if (filemtime($f) < time() - 172800) {
                @unlink($f);
            }
        }
    }

    /** POST purchase/price_adjustment/estado — { id, tabela, filtros, ajustes, opcoes, descricao } ou { id, resultado: {...} } */
    public function estado()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'purchase/price_adjustment')) {
            return $this->response->setStatusCode(403)->setJSON(['message' => 'Sem permissão.']);
        }
        $corpo = $this->request->getJSON(true) ?? [];
        $id = (string) ($corpo['id'] ?? '');
        if (!preg_match('/^[a-z0-9]{6,40}$/', $id)) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Estado inválido.']);
        }
        unset($corpo['id']);
        $this->limparEstados();
        file_put_contents($this->arquivoEstado($id), json_encode($corpo));
        return $this->response->setJSON(['ok' => true]);
    }

    private function lerEstado(string $id): ?array
    {
        $arquivo = $this->arquivoEstado($id);
        if (!preg_match('/^[a-z0-9]{6,40}$/', $id) || !is_file($arquivo)) {
            return null;
        }
        $dados = json_decode((string) file_get_contents($arquivo), true);
        return is_array($dados) ? $dados : null;
    }

    /* ---------------------------------------------------------------- exportação */

    /**
     * GET purchase/price_adjustment/exportar/{csv|xlsx|pdf}?estado=<id>&origem=previa|resultado&so_alteradas=1
     * Prévia: refaz a conta na API com todos os registros da carga (POST /preco/reajuste/previa, todas=1).
     * Resultado: os itens devolvidos pela efetivação (gravados no estado pela tela).
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO, 'purchase/price_adjustment')) {
            return $negado;
        }
        $estado = $this->lerEstado((string) $this->request->getGet('estado'));
        if (!$estado) {
            return $this->response->setStatusCode(422)->setBody('A prévia expirou. Volte à tela, carregue os produtos e exporte de novo.');
        }
        $resultado = $this->request->getGet('origem') === 'resultado';
        $soAlteradas = $this->request->getGet('so_alteradas') === '1';
        if ($resultado) {
            $itens = $estado['resultado']['itens'] ?? null;
            if (!is_array($itens)) {
                return $this->response->setStatusCode(422)->setBody('Não há resultado de efetivação para exportar.');
            }
            $itens = json_decode(json_encode($itens));
            $custosBloqueados = !empty($estado['resultado']['custos_bloqueados']);
            $tabela = (string) ($estado['resultado']['tabela'] ?? '');
            $titulo = 'Resultado do reajuste de preços';
        } else {
            $resposta = $this->curl->request('POST', 'preco/reajuste/previa', [
                'http_errors' => false,
                'timeout' => 600,
                'json' => [
                    'tabela' => $estado['tabela'] ?? 0, 'filtros' => $estado['filtros'] ?? (object) [], 'ajustes' => $estado['ajustes'] ?? [],
                    'opcoes' => $estado['opcoes'] ?? (object) [], 'todas' => 1, 'somente_alteradas' => $soAlteradas ? 1 : 0,
                ],
            ]);
            $dados = json_decode((string) $resposta->getBody());
            $status = $resposta->getStatusCode();
            if (in_array($status, [403, 422], true)) {
                return $this->response->setStatusCode($status)->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Não foi possível montar a prévia.')) . ' Volte, ajuste e exporte de novo.');
            }
            if ($status !== 200 || !isset($dados->data)) {
                return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação da prévia agora. Volte e tente novamente.');
            }
            $itens = $dados->data;
            $custosBloqueados = !empty($dados->custos_bloqueados);
            $tabela = (string) ($estado['tabela_descricao'] ?? '');
            $titulo = 'Prévia do reajuste de preços';
        }

        $num = fn($v, $c = 2) => $v === null ? '' : number_format((float) $v, $c, ',', '.');
        $dataBr = fn($d) => $d ? date('d/m/Y', strtotime($d)) : '';
        $descricao = 'Tabela ' . $tabela . ' · ' . count($itens) . ' linha(s)' . ($soAlteradas ? ' (só as alteradas)' : '');
        if (!empty($estado['descricao'])) {
            $descricao .= ' · ' . mb_substr((string) $estado['descricao'], 0, 1500);
        }
        $arquivo = ($resultado ? 'reajuste-resultado-' : 'reajuste-previa-') . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);
        $campos = ['custo' => 'custo médio', 'ult_custo' => 'último custo', 'preco' => 'preço', 'lbv' => 'LBV', 'lbc' => 'LBC', 'margem' => 'margem adicional',
            'promocao' => 'promoção', 'validade' => 'validade', 'desconto' => 'desconto'];
        $mudou = fn($i) => implode(', ', array_map(fn($c) => $campos[$c] ?? $c, $i->alterados ?? []));

        if ($formato === 'pdf') {
            $colunas = [
                ['titulo' => 'Cód.', 'largura' => '6%', 'classe' => 'num'], ['titulo' => 'Produto', 'largura' => '26%'],
                ['titulo' => 'Preço (antes → depois)', 'largura' => '17%', 'classe' => 'num'], ['titulo' => 'Var.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'LBV', 'largura' => '12%', 'classe' => 'num'], ['titulo' => 'Promoção', 'largura' => '16%', 'classe' => 'num'],
                ['titulo' => 'Desconto máx.', 'largura' => '16%', 'classe' => 'num'],
            ];
            if (!$custosBloqueados) {
                array_splice($colunas, 2, 0, [['titulo' => 'Custo médio', 'largura' => '14%', 'classe' => 'num']]);
                $colunas[1]['largura'] = '20%';
            }
            $linhas = array_map(function ($i) use ($num, $dataBr, $custosBloqueados, $mudou) {
                $a = $i->antes;
                $d = $i->depois;
                $linha = [
                    $i->codigo, ['texto' => $i->descricao, 'sub' => trim(($i->unidade ?? '') . ' · ' . ($mudou($i) ?: 'sem alteração'), ' ·')],
                    $num($a->preco) . ' → ' . $num($d->preco), $i->variacao ? $num($i->variacao) . '%' : '—',
                    $num($a->lbv) . '% → ' . $num($d->lbv) . '%',
                    ($a->promocao > 0 || $d->promocao > 0) ? $num($a->promocao) . ' → ' . $num($d->promocao) . ($d->validade ? ' até ' . $dataBr($d->validade) : '') : '—',
                    $num($a->desc_perc) . '% → ' . $num($d->desc_perc) . '% (' . $num($d->desc_valor) . ')',
                ];
                if (!$custosBloqueados) {
                    array_splice($linha, 2, 0, [$num($a->custo, 4) . ' → ' . $num($d->custo, 4)]);
                }
                return $linha;
            }, $itens);
            return $exportacao->pdf($arquivo, $titulo, $colunas, $linhas, $descricao, 'landscape');
        }

        $cabecalho = ['Código', 'Produto', 'Unidade', 'Referência', 'Marca'];
        if (!$custosBloqueados) {
            array_push($cabecalho, 'Custo médio antes', 'Custo médio depois', 'Último custo antes', 'Último custo depois');
        }
        array_push($cabecalho, 'Preço antes', 'Preço depois', 'Variação (%)', 'LBV antes', 'LBV depois', 'LBC depois', 'Margem adicional antes', 'Margem adicional depois',
            'Promoção antes', 'Promoção depois', 'Validade antes', 'Validade depois', 'Desconto máx. % antes', 'Desconto máx. % depois', 'Desconto máx. R$ depois', 'Preço mínimo depois', 'O que muda');
        $linhas = [$cabecalho];
        foreach ($itens as $i) {
            $a = $i->antes;
            $d = $i->depois;
            $linha = [$i->codigo, $i->descricao, $i->unidade ?? '', $i->referencia ?? '', $i->marca ?? ''];
            if (!$custosBloqueados) {
                array_push($linha, (float) $a->custo, (float) $d->custo, (float) $a->ult_custo, (float) $d->ult_custo);
            }
            array_push($linha, (float) $a->preco, (float) $d->preco, $i->variacao ? round((float) $i->variacao, 2) : 0.0, (float) $a->lbv, (float) $d->lbv, (float) $d->lbc,
                (float) $a->comp, (float) $d->comp, (float) $a->promocao, (float) $d->promocao, $dataBr($a->validade), $dataBr($d->validade),
                (float) $a->desc_perc, (float) $d->desc_perc, (float) $d->desc_valor, (float) $d->preco_minimo, $mudou($i) ?: 'sem alteração');
            $linhas[] = $linha;
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, $resultado ? 'Resultado' : 'Prévia', $linhas, $descricao, [1, 4], 'C2');
    }

    /* ---------------------------------------------------------------- planilha */

    private const CABECALHOS = [
        'codigo' => 'id:codigo', 'cod' => 'id:codigo', 'codigo do produto' => 'id:codigo',
        'descricao' => 'ignorar', 'unidade' => 'ignorar', 'marca' => 'ignorar',
        'codigo de barras' => 'id:barras', 'barras' => 'id:barras', 'ean' => 'id:barras', 'gtin' => 'id:barras',
        'referencia' => 'id:referencia', 'identificacao 1' => 'id:referencia', 'identificacao 2' => 'id:ident2',
        'custo medio' => 'custo_medio', 'ultimo custo' => 'ult_custo', 'preco' => 'preco', 'preco de venda' => 'preco', 'lbv' => 'lbv', 'lbv (%)' => 'lbv',
        'promocao' => 'promocao', 'preco promocional' => 'promocao', 'validade' => 'validade', 'validade da promocao' => 'validade',
        'desconto maximo (%)' => 'desconto_perc', 'desconto (%)' => 'desconto_perc', 'desconto maximo %' => 'desconto_perc',
        'desconto maximo (r$)' => 'desconto_valor', 'desconto (r$)' => 'desconto_valor', 'desconto maximo r$' => 'desconto_valor',
    ];

    private function normalizar(string $texto): string
    {
        $t = mb_strtolower(trim($texto));
        $t = strtr($t, ['á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'é' => 'e', 'ê' => 'e', 'í' => 'i', 'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ú' => 'u', 'ç' => 'c']);
        return preg_replace('/\s+/', ' ', $t);
    }

    /**
     * POST purchase/price_adjustment/planilha (multipart: arquivo, tabela, filtros=<json>)
     * Lê a planilha (XLSX, XLS ou CSV), reconhece as colunas pelo cabeçalho e manda as linhas para a conferência da API.
     */
    public function planilha()
    {
        if (sem_permissao(self::PERMISSAO, 'purchase/price_adjustment')) {
            return $this->response->setStatusCode(403)->setJSON(['message' => 'Você não tem permissão para reajustar preços (055.01).']);
        }
        $arquivo = $this->request->getFile('arquivo');
        if (!$arquivo || !$arquivo->isValid()) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha o arquivo da planilha (XLSX ou CSV).']);
        }
        $extensao = strtolower($arquivo->getClientExtension());
        if (!in_array($extensao, ['xlsx', 'xls', 'csv'], true) || $arquivo->getSize() > 10 * 1024 * 1024) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Use uma planilha XLSX, XLS ou CSV de até 10 MB.']);
        }
        try {
            if ($extensao === 'csv') {
                $leitor = IOFactory::createReader('Csv');
                $conteudo = (string) file_get_contents($arquivo->getTempName());
                $leitor->setDelimiter(substr_count(strtok($conteudo, "\n") ?: '', ';') >= substr_count(strtok($conteudo, "\n") ?: '', ',') ? ';' : ',');
                $leitor->setInputEncoding(mb_check_encoding($conteudo, 'UTF-8') ? 'UTF-8' : 'ISO-8859-1');
            } else {
                $leitor = IOFactory::createReaderForFile($arquivo->getTempName());
            }
            $leitor->setReadDataOnly(false);
            $aba = $leitor->load($arquivo->getTempName())->getActiveSheet();
        } catch (\Throwable $e) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Não foi possível ler a planilha. Confira se o arquivo é XLSX ou CSV e se não está protegido.']);
        }

        $maxColuna = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::columnIndexFromString($aba->getHighestColumn());
        $mapa = [];
        $identificador = null;
        $desconhecidas = [];
        for ($c = 1; $c <= $maxColuna; $c++) {
            $titulo = (string) $aba->getCell([$c, 1])->getValue();
            if (trim($titulo) === '') {
                continue;
            }
            $chave = self::CABECALHOS[$this->normalizar($titulo)] ?? null;
            if ($chave === 'ignorar') {
                continue;
            }
            if ($chave === null) {
                $desconhecidas[] = $titulo;
            } elseif (str_starts_with($chave, 'id:')) {
                if ($identificador === null) {
                    $identificador = substr($chave, 3);
                    $mapa[$c] = 'id';
                }
            } else {
                $mapa[$c] = $chave;
            }
        }
        if ($identificador === null) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'A primeira linha precisa ter a coluna do produto: "Código", "Código de barras", "Referência" ou "Identificação 2". Baixe o modelo para ver o formato.']);
        }
        $linhas = [];
        $ultima = min($aba->getHighestRow(), self::LIMITE_PLANILHA + 1);
        for ($r = 2; $r <= $ultima; $r++) {
            $linha = ['linha' => $r, 'id' => '', 'valores' => []];
            $vazia = true;
            foreach ($mapa as $c => $campo) {
                $celula = $aba->getCell([$c, $r]);
                $valor = $celula->getCalculatedValue();
                if ($campo === 'validade' && is_numeric($valor) && DataExcel::isDateTime($celula)) {
                    $valor = DataExcel::excelToDateTimeObject($valor)->format('Y-m-d');
                }
                if ($valor === null || (is_string($valor) && trim($valor) === '')) {
                    continue;
                }
                $vazia = false;
                if ($campo === 'id') {
                    $linha['id'] = is_float($valor) && floor($valor) == $valor ? (string) (int) $valor : trim((string) $valor);
                } else {
                    $linha['valores'][$campo] = is_string($valor) ? trim($valor) : $valor;
                }
            }
            if (!$vazia) {
                $linhas[] = $linha;
            }
        }
        $resposta = $this->curl->request('POST', 'preco/reajuste/planilha', [
            'http_errors' => false,
            'timeout' => 300,
            'json' => [
                'tabela' => $this->request->getPost('tabela'), 'filtros' => json_decode((string) $this->request->getPost('filtros'), true) ?: (object) [],
                'identificador' => $identificador, 'colunas' => array_values(array_unique(array_filter($mapa, fn($v) => $v !== 'id'))), 'linhas' => $linhas,
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody(), true) ?? ['message' => 'A API não respondeu à conferência da planilha.'];
        if ($desconhecidas && is_array($dados)) {
            $dados['colunas_ignoradas'] = $desconhecidas;
        }
        return $this->response->setStatusCode($resposta->getStatusCode() ?: 502)->setJSON($dados);
    }

    /**
     * GET purchase/price_adjustment/modelo?estado=<id> — planilha modelo: com os produtos carregados na prévia e os valores
     * de hoje (é só trocar os valores e importar); sem prévia, o cabeçalho com duas linhas de exemplo.
     * Sem a permissão de custos (009.11) as colunas de custo ficam de fora.
     */
    public function modelo()
    {
        if ($negado = sem_permissao(self::PERMISSAO, 'purchase/price_adjustment')) {
            return $negado;
        }
        $custos = has_permission('009.11');
        $cabecalho = ['Código', 'Descrição', 'Unidade'];
        if ($custos) {
            array_push($cabecalho, 'Custo médio', 'Último custo');
        }
        array_push($cabecalho, 'Preço', 'Promoção', 'Validade da promoção', 'Desconto máximo (%)');
        $linhas = [];
        $estado = $this->lerEstado((string) $this->request->getGet('estado'));
        if ($estado && !empty($estado['tabela'])) {
            $resposta = $this->curl->request('POST', 'preco/reajuste/previa', [
                'http_errors' => false, 'timeout' => 300,
                'json' => ['tabela' => $estado['tabela'], 'filtros' => $estado['filtros'] ?? (object) [], 'ajustes' => [], 'todas' => 1],
            ]);
            $dados = json_decode((string) $resposta->getBody());
            foreach (($resposta->getStatusCode() === 200 && isset($dados->data)) ? $dados->data : [] as $i) {
                $l = [(int) $i->codigo, $i->descricao, $i->unidade];
                if ($custos) {
                    array_push($l, (float) $i->antes->custo, (float) $i->antes->ult_custo);
                }
                array_push($l, (float) $i->antes->preco, (float) $i->antes->promocao, $i->antes->validade ? date('d/m/Y', strtotime($i->antes->validade)) : '', (float) $i->antes->desc_perc);
                $linhas[] = $l;
            }
        }
        if (!$linhas) {
            $linhas[] = $custos ? [101, 'Exemplo: produto A', 'UN', '', '', 59.9, '', '', ''] : [101, 'Exemplo: produto A', 'UN', 59.9, '', '', ''];
            $linhas[] = $custos ? [102, 'Exemplo: produto B', 'UN', '', '', '', 49.9, '31/12/2026', 5] : [102, 'Exemplo: produto B', 'UN', '', 49.9, '31/12/2026', 5];
        }
        $planilha = new Spreadsheet();
        $aba = $planilha->getActiveSheet()->setTitle('Reajuste');
        $aba->fromArray($cabecalho, null, 'A1');
        $aba->fromArray($linhas, null, 'A2', true);
        $ultima = $aba->getHighestColumn();
        $aba->getStyle("A1:{$ultima}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $aba->getStyle("A1:{$ultima}1")->getFill()->setFillType(\PhpOffice\PhpSpreadsheet\Style\Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
        $aba->freezePane('C2');
        foreach (range(1, count($cabecalho)) as $c) {
            $aba->getColumnDimensionByColumn($c)->setAutoSize(true);
        }
        $ajuda = $planilha->createSheet()->setTitle('Como preencher');
        $ajuda->fromArray([
            ['Como preencher a planilha do reajuste de preços'],
            ['A primeira coluna identifica o produto: "Código" (ou troque o título por "Código de barras", "Referência" ou "Identificação 2").'],
            ['Descrição e Unidade só ajudam a conferir: não são importadas.'],
            ['Preencha só o que vai mudar. Célula vazia não altera nada; valor igual ao de hoje também não.'],
            ['Valores em reais na unidade escolhida na tela (padrão de saída, se não mudar). Percentuais sem o símbolo %.'],
            ['Pode acrescentar a coluna "LBV" no lugar de "Preço" (não as duas) e "Desconto máximo (R$)" no lugar do percentual.'],
            ['Antes de gravar, a tela mostra a conferência linha a linha e a prévia com o antes e o depois.'],
        ], null, 'A1');
        $ajuda->getStyle('A1')->getFont()->setBold(true);
        $ajuda->getColumnDimension('A')->setWidth(120);
        $planilha->setActiveSheetIndex(0);
        $saida = fopen('php://temp', 'r+');
        (new Xlsx($planilha))->save($saida);
        rewind($saida);
        $conteudo = stream_get_contents($saida);
        fclose($saida);
        return $this->response->download('modelo-reajuste-precos.xlsx', $conteudo)->setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
}
