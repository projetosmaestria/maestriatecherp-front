<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as DataExcel;

/**
 * PPCP > Retrabalhos (permissão 1048; decisões em api/docs/retrabalhos/decisoes.md): listagem com prévia, cadastro curto
 * (pedido ou OP, classificação, descrição, situação, fotos e custos pela OP de retrabalho), painel de análise (Pareto
 * por classificação, dealer, cliente, produto, situação e mês), exportação e importação da planilha antiga.
 * Os dados e as regras ficam na API /retrabalho e /retrabalho_classificacao. Vale para todas as empresas.
 *
 * Permissões (Aba PPCP > Producao > 1048 - Retrabalhos): .01 Consultar, .02 Novo, .03 Alterar, .04 Excluir,
 * .05 Relatórios (exportação e análise), .06 Gerar OP de retrabalho, .07 Importar planilha, .08 Alterar situação
 * (sem ela o retrabalho novo fica Aberto e a situação não muda; a API confere), .09 Termo de entrega (gerar o PDF,
 * enviar a confirmação pelo MaestriaTech Chat ou WhatsApp Web, anexar o assinado; Mais ações > Termo de entrega), .10 Lançar despesas
 * (incluir, alterar e excluir as pendentes, com o comprovante) e .11 Aprovar despesas e gerar financeiro (título a pagar).
 */
class Reworks extends BaseController
{
    private const CONSULTAR = '1048.01';
    private const NOVO = '1048.02';
    private const ALTERAR = '1048.03';
    private const RELATORIOS = '1048.05';
    private const IMPORTAR = '1048.07';
    private const LIMITE_PDF = 1000;
    private const LIMITE_PLANILHA = 5000;
    private const SITUACOES = ['A' => 'Aberto', 'P' => 'Em produção', 'E' => 'Enviado', 'R' => 'Resolvido'];
    private const CORES = ['A' => '#d97706', 'P' => '#2563eb', 'E' => '#db2777', 'R' => '#15803d'];
    private const ORDENACOES = ['codigo', 'data_ocorrencia', 'data_abertura', 'data_resolucao', 'pedido', 'cliente', 'dealer', 'classificacao', 'situacao', 'produto', 'op', 'id_origem', 'op_retrabalho', 'despesas', 'despesas_pendentes', 'termo'];
    // Colunas da planilha do cliente (a linha do cabeçalho é achada por elas: o título e o logo ficam nas linhas de cima)
    private const COLUNAS_PLANILHA = ['ID', 'OP', 'PEDIDO', 'CLIENTE', 'DEALER', 'CIDADE', 'UF', 'DATA ABERTURA', 'DATA DE ABERTURA', 'ABERTURA',
        'DATA DA OCORRENCIA', 'DATA OCORRENCIA', 'OCORRENCIA', 'CLASSIFICACAO', 'DESCRICAO DO PRODUTO', 'DESCRICAO', 'STATUS', 'SITUACAO'];

    private const ACENTOS = ['á' => 'a', 'à' => 'a', 'â' => 'a', 'ã' => 'a', 'ä' => 'a', 'é' => 'e', 'ê' => 'e', 'è' => 'e', 'í' => 'i', 'ì' => 'i',
        'ó' => 'o', 'ô' => 'o', 'õ' => 'o', 'ò' => 'o', 'ú' => 'u', 'ü' => 'u', 'ù' => 'u', 'ç' => 'c', 'Á' => 'A', 'À' => 'A', 'Â' => 'A', 'Ã' => 'A',
        'É' => 'E', 'Ê' => 'E', 'Í' => 'I', 'Ó' => 'O', 'Ô' => 'O', 'Õ' => 'O', 'Ú' => 'U', 'Ü' => 'U', 'Ç' => 'C'];

    protected $context = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Retrabalhos',
            'controller' => '\App\Controllers\Ppcp\Reworks',
            'method' => service('router')->methodName(),
            'situacoes' => self::SITUACOES,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a permissão: aviso e volta (para a listagem, quando ela é permitida). */
    private function semPermissao(string $codigo)
    {
        if ($codigo !== self::CONSULTAR && !has_permission($codigo) && has_permission(self::CONSULTAR)) {
            session()->setFlashdata('error_permissao', aviso_permissao($codigo));
            return redirect()->to(base_url('ppcp/reworks'));
        }
        return sem_permissao($codigo, 'ppcp/home');
    }

    private function tela(string $view, array $scriptsM, bool $grid = false, bool $graficos = false)
    {
        $estilos = ['/plugins/toastr/toastr.min.css'];
        $scripts = ['/plugins/toastr/toastr.min.js'];
        if ($grid) {
            $estilos = array_merge($estilos, [
                '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css',
                '/plugins/select2/css/select2.min.css',
                '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css',
            ]);
            $scripts = array_merge([
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            ], $scripts, ['/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js']);
        }
        if ($graficos) {
            // O filtro avançado da análise também usa o select2
            $estilos = array_merge($estilos, ['/plugins/select2/css/select2.min.css', '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css']);
            $scripts = array_merge($scripts, ['/plugins/select2/js/select2.full.min.js', '/plugins/select2/js/i18n/pt-BR.js', '/plugins/chart.js/Chart.min.js']);
        }
        $this->context['styles'] = $estilos;
        $this->context['scripts'] = $scripts;
        $this->context['scripts_m'] = $scriptsM;
        return view($view, $this->context);
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::CONSULTAR)) {
            return $negado;
        }
        return $this->tela('ppcp/reworks/index', ['/dist/js/ppcp/reworks/index.js'], true);
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::NOVO)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Novo retrabalho';
        return $this->tela('ppcp/reworks/form', ['/dist/js/ppcp/reworks/create.js']);
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::ALTERAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        $this->context['pagetitle'] = 'Alterar retrabalho';
        return $this->tela('ppcp/reworks/form', ['/dist/js/ppcp/reworks/edit.js']);
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::CONSULTAR)) {
            return $negado;
        }
        $this->context['id'] = (int) $id;
        return $this->tela('ppcp/reworks/form', ['/dist/js/ppcp/reworks/view.js']);
    }

    /** Painel de análise (Pareto por classificação, dealer, cliente, produto, situação e mês) — 1048.05. */
    public function analysis()
    {
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $this->context['pagetitle'] = 'Análise de retrabalhos';
        return $this->tela('ppcp/reworks/analysis', ['/dist/js/ppcp/reworks/analysis.js'], false, true);
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : '';
        return array_filter([
            'busca' => mb_substr($g('busca'), 0, 100),
            'situacao' => preg_match('/^[APER](,[APER]){0,3}$/', $g('situacao')) ? $g('situacao') : '',
            'classificacao' => $g('classificacao') === 'sem' || ctype_digit($g('classificacao')) ? $g('classificacao') : '',
            'dealer' => $g('dealer') === 'sem' || ctype_digit($g('dealer')) ? $g('dealer') : '',
            'projeto' => $g('projeto') === 'sem' || preg_match('/^\d+(,\d+){0,99}$/', $g('projeto')) ? $g('projeto') : '',
            'data_inicio' => $data($g('data_inicio')),
            'data_fim' => $data($g('data_fim')),
            'avancado' => $g('avancado'),
            'ids' => preg_match('/^\d+(,\d+){0,999}$/', $g('ids')) ? $g('ids') : '',
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os retrabalhos com os filtros, o filtro avançado, os selecionados (ids) e a ordem da grid; XLSX e CSV com
     * as colunas do usuário, PDF no modelo padrão.
     * GET ppcp/reworks/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&classificacao_texto=&dealer_texto=&projeto_texto=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $pedidas = $formato === 'pdf' ? 'codigo,data_ocorrencia,pedido,cliente,dealer,classificacao,situacao,produto,custo_total' : $colunas;
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : '';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $resposta = $this->curl->request('GET', 'retrabalho', ['http_errors' => false, 'query' => array_merge($filtros, array_filter(['colunas' => $pedidas]), [
            'offset' => 0, 'limit' => -1,
        ], $ordem !== '' ? ['ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])] : [])]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos retrabalhos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'retrabalhos-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('classificacao_texto'), $g('dealer_texto'), $g('avancado_texto'), mb_substr($g('projeto_texto'), 0, 400));
        $data = fn($d) => !empty($d) && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
        $cliente = fn($r) => trim((string) ($r->cliente_apelido ?: ($r->cliente_nome ?? '')));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' retrabalhos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Nº', 'largura' => '6%'], ['titulo' => 'Ocorrência', 'largura' => '8%'], ['titulo' => 'Pedido', 'largura' => '9%'],
                ['titulo' => 'Cliente / dealer', 'largura' => '19%'], ['titulo' => 'Classificação', 'largura' => '10%'],
                ['titulo' => 'Descrição / produto', 'largura' => '30%'], ['titulo' => 'Situação', 'largura' => '9%'], ['titulo' => 'Custo', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->codigo, 'sub' => (string) ($r->id_origem ?? '')],
                $data($r->data_ocorrencia ?: $r->data_abertura),
                (string) ($r->pedido_numero ?? ''),
                ['texto' => $cliente($r), 'sub' => trim(($r->dealer ?? '') . (!empty($r->cidade) ? ' · ' . $r->cidade . (!empty($r->uf) ? '/' . $r->uf : '') : ''), ' ·')],
                (string) ($r->classificacao_nome ?? 'Sem classificação'),
                ['texto' => mb_strimwidth((string) $r->descricao, 0, 300, '…'), 'sub' => (string) ($r->produto_descricao ?? '')],
                ['texto' => self::SITUACOES[$r->situacao] ?? $r->situacao, 'cor' => self::CORES[$r->situacao] ?? '#6b7280'],
                number_format((float) ($r->col_custo_total ?? 0), 2, ',', '.'),
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Retrabalhos', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('retrabalhos', explode(',', $colunas), $dados->data, $colunasTexto, [
                'retrabalho' => fn($c) => [[$c->rotulo, fn($r) => (int) $r->codigo, false]],
                'pedido' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->pedido_numero ?? ''), true]],
                'cliente' => fn($c) => [[$c->rotulo, $cliente, false], ['Cidade/UF', fn($r) => trim(($r->cidade ?? '') . (!empty($r->uf) ? '/' . $r->uf : ''), '/'), false]],
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? (string) $r->situacao, false]],
                'termo' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->termo_situacao_nome ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Retrabalhos', $linhas, $descricao, $colunasTexto, 'B2');
            }
        }
        $linhas = [['Nº', 'ID da planilha', 'Ocorrência', 'Abertura', 'Pedido', 'Cliente', 'Dealer', 'Cidade', 'UF', 'Classificação', 'Descrição', 'Produto', 'Situação', 'Resolução']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, (string) ($r->id_origem ?? ''), $data($r->data_ocorrencia), $data($r->data_abertura), (string) ($r->pedido_numero ?? ''),
                $cliente($r), (string) ($r->dealer ?? ''), (string) ($r->cidade ?? ''), (string) ($r->uf ?? ''), (string) ($r->classificacao_nome ?? ''),
                (string) $r->descricao, (string) ($r->produto_descricao ?? ''), self::SITUACOES[$r->situacao] ?? $r->situacao, $data($r->data_resolucao)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Retrabalhos', $linhas, $descricao, [2, 5], 'B2');
    }

    private function descreverFiltros(array $f, string $classificacaoTexto, string $dealerTexto, string $avancadoTexto, string $projetoTexto = ''): string
    {
        $partes = [];
        if (isset($f['ids'])) $partes[] = 'Selecionados: ' . count(explode(',', $f['ids']));
        if (isset($f['situacao'])) $partes[] = 'Situação: ' . implode(', ', array_map(fn($s) => self::SITUACOES[$s] ?? $s, explode(',', $f['situacao'])));
        if (isset($f['classificacao'])) $partes[] = 'Classificação: ' . ($classificacaoTexto !== '' ? $classificacaoTexto : ($f['classificacao'] === 'sem' ? 'sem classificação' : $f['classificacao']));
        if (isset($f['dealer'])) $partes[] = 'Dealer: ' . ($dealerTexto !== '' ? $dealerTexto : ($f['dealer'] === 'sem' ? 'sem dealer' : $f['dealer']));
        if (isset($f['projeto'])) $partes[] = 'Projeto: ' . ($projetoTexto !== '' ? $projetoTexto : ($f['projeto'] === 'sem' ? 'sem projeto' : $f['projeto']));
        if (isset($f['data_inicio']) || isset($f['data_fim'])) {
            $br = fn($d) => implode('/', array_reverse(explode('-', $d)));
            $partes[] = 'Ocorrência ' . (isset($f['data_inicio']) ? 'de ' . $br($f['data_inicio']) . ' ' : '') . (isset($f['data_fim']) ? 'até ' . $br($f['data_fim']) : '');
        }
        if (isset($f['busca'])) $partes[] = 'Busca: "' . $f['busca'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return $partes ? implode(' · ', $partes) : 'Todos os retrabalhos';
    }

    /**
     * POST ppcp/reworks/importar/ler (multipart: arquivo) — lê a planilha de retrabalhos (XLSX, XLS ou CSV), acha a linha
     * do cabeçalho (o título e o logo ficam nas linhas de cima) e devolve { arquivo, linhas: [{ coluna: valor }], numeros }
     * com as datas do Excel em AAAA-MM-DD. A conferência e a gravação são da API (POST /retrabalho/importar).
     */
    public function lerPlanilha()
    {
        if (!has_permission(self::IMPORTAR)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::IMPORTAR)]);
        }
        $arquivo = $this->request->getFile('arquivo');
        if (!$arquivo || !$arquivo->isValid()) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Escolha a planilha de retrabalhos (XLSX, XLS ou CSV).']);
        }
        $extensao = strtolower($arquivo->getClientExtension());
        if (!in_array($extensao, ['xlsx', 'xls', 'csv'], true) || $arquivo->getSize() > 10 * 1024 * 1024) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Use uma planilha XLSX, XLS ou CSV de até 10 MB.']);
        }
        try {
            if ($extensao === 'csv') {
                $leitor = IOFactory::createReader('Csv');
                $conteudo = (string) file_get_contents($arquivo->getTempName());
                $primeira = strtok($conteudo, "\n") ?: '';
                $leitor->setDelimiter(substr_count($primeira, ';') >= substr_count($primeira, ',') ? ';' : ',');
                $leitor->setInputEncoding(mb_check_encoding($conteudo, 'UTF-8') ? 'UTF-8' : 'ISO-8859-1');
            } else {
                $leitor = IOFactory::createReaderForFile($arquivo->getTempName());
                $leitor->setReadDataOnly(false);
            }
            $aba = $leitor->load($arquivo->getTempName())->getActiveSheet();
        } catch (\Throwable $e) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Não foi possível ler a planilha. Confira se o arquivo é XLSX, XLS ou CSV e se não está protegido.']);
        }

        $ultimaColuna = min(\PhpOffice\PhpSpreadsheet\Cell\Coordinate::columnIndexFromString($aba->getHighestColumn()), 40);
        $ultimaLinha = $aba->getHighestRow();
        $chave = fn($t) => trim(preg_replace('/\s+/', ' ', strtoupper(strtr((string) $t, self::ACENTOS))));

        // Cabeçalho: a primeira linha (até a 30ª) com ao menos 3 das colunas conhecidas, entre elas ID e OP/PEDIDO
        $linhaCabecalho = 0;
        $cabecalho = [];
        for ($r = 1; $r <= min($ultimaLinha, 30) && !$linhaCabecalho; $r++) {
            $nomes = [];
            for ($c = 1; $c <= $ultimaColuna; $c++) {
                $nomes[$c] = trim((string) $aba->getCell([$c, $r])->getCalculatedValue());
            }
            $conhecidas = array_filter($nomes, fn($n) => $n !== '' && in_array($chave($n), self::COLUNAS_PLANILHA, true));
            $temId = (bool) array_filter($conhecidas, fn($n) => $chave($n) === 'ID');
            $temPedido = (bool) array_filter($conhecidas, fn($n) => in_array($chave($n), ['OP', 'PEDIDO'], true));
            if (count($conhecidas) >= 3 && $temId && $temPedido) {
                $linhaCabecalho = $r;
                $cabecalho = array_filter($nomes, fn($n) => $n !== '');
            }
        }
        if (!$linhaCabecalho) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Não achamos o cabeçalho da planilha nas primeiras 30 linhas. Ele precisa ter ao menos as colunas ID e OP (número do pedido), além de CLASSIFICAÇÃO, DESCRIÇÃO DO PRODUTO, STATUS...']);
        }
        $datas = array_keys(array_filter($cabecalho, fn($n) => str_starts_with($chave($n), 'DATA') || in_array($chave($n), ['ABERTURA', 'OCORRENCIA'], true)));

        $linhas = [];
        $numeros = [];
        $ultima = min($ultimaLinha, $linhaCabecalho + self::LIMITE_PLANILHA);
        for ($r = $linhaCabecalho + 1; $r <= $ultima; $r++) {
            $linha = [];
            $vazia = true;
            foreach ($cabecalho as $c => $nome) {
                $celula = $aba->getCell([$c, $r]);
                $valor = $celula->getCalculatedValue();
                if (in_array($c, $datas, true) && is_numeric($valor) && $valor > 20000) {
                    $valor = DataExcel::excelToDateTimeObject($valor)->format('Y-m-d');
                } elseif (is_string($valor)) {
                    $valor = trim($valor);
                } elseif (is_float($valor) && floor($valor) == $valor) {
                    $valor = (string) (int) $valor;
                }
                if ($valor !== null && $valor !== '') {
                    $vazia = false;
                }
                $linha[$nome] = $valor === null ? '' : $valor;
            }
            if (!$vazia) {
                $linhas[] = $linha;
                $numeros[] = $r;
            }
        }
        return $this->response->setJSON([
            'arquivo' => $arquivo->getClientName(),
            'linha_cabecalho' => $linhaCabecalho,
            'cabecalho' => array_values($cabecalho),
            'linhas' => $linhas,
            'numeros' => $numeros,
            'excedeu' => $ultimaLinha > $linhaCabecalho + self::LIMITE_PLANILHA,
        ]);
    }
}
