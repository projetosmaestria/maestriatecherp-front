<?php

namespace App\Controllers\Realty;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Imobiliária > Recibos > Consulta recibos do proprietário (SAX desktop: IMOBILIARIA/forms_consulta/
 * u_consultaRecibosProprietario.pas, com o recibo de u_relRepasseAlugueis.pas e o lote de relatorioReciboProprietarioLote.fr3).
 * Monta a página, a exportação e os recibos em PDF (a mesma view do recibo das ordens de repasse); a listagem é feita
 * pelo JS na API (/recibo_proprietario), que confere a permissão e as empresas liberadas de novo.
 * Permissão única, como o desktop: 457.01 (Relatórios > 457 - Gerenciais) para consultar, exportar, emitir e enviar.
 */
class Owner_receipts extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Imobiliária > Relatórios > 457 - Gerenciais
    private const PERMISSAO = '457.01';
    private const TELA = 'realty/owner_receipts';
    private const LIMITE_LOTE = 100;
    private const LIMITE_ENVIO = 50;
    private const ORDENACOES = ['proprietario', 'ordem', 'ordem_descricao', 'mes_referencia', 'filial', 'documento', 'titulo', 'valor', 'vencimento',
        'data_pagamento', 'data_emissao_recibo', 'usuario_emissor', 'data_envio_email'];
    private const SITUACOES = ['nao_emitidos' => 'Não emitidos', 'emitidos' => 'Emitidos'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];

        $this->context = [
            'pagetitle' => 'Recibos do proprietário',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];

        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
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
        $this->scripts_m[] = '/dist/js/realty/owner_receipts/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('realty/owner_receipts/index', $this->context);
    }

    /**
     * Exporta os recibos com os mesmos filtros e ordem da listagem. XLSX/CSV com as colunas da grid do usuário; o PDF
     * lista como a consulta do desktop (proprietário, empresa, título, valor, ordem e mês, emissão, usuário e envio).
     * GET realty/owner_receipts/exportar/{csv|xlsx|pdf}?texto=&situacao=&email=&proprietario=&proprietario_nome=&filial=&filial_nome=
     *     &referencia_inicio=&referencia_fim=&avancado=&avancado_texto=&colunas=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = $this->lerFiltros();
        $colunas = preg_match('/^[a-z0-9_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'proprietario';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        [$status, $dados] = $this->api('GET', 'recibo_proprietario/', ['query' => array_filter([
            'texto' => $filtros['texto'], 'situacao' => $filtros['situacao'], 'email' => $filtros['email'], 'proprietario' => $filtros['proprietario'],
            'filial' => $filtros['filial'], 'referencia_inicio' => $filtros['referencia_inicio'], 'referencia_fim' => $filtros['referencia_fim'],
            'avancado' => $filtros['avancado'], 'colunas' => $colunas,
        ], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]]);
        if ($status === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($status !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação dos recibos agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'recibos-do-proprietario-' . date('Ymd-Hi');
        $descricaoFiltros = $this->descreverFiltros($filtros) . ' · Total dos títulos: R$ ' . self::moeda($dados->totais->valor ?? 0);
        $ordemMes = fn($r) => 'Ordem ' . $r->ordem . ($r->mes_referencia ? ' · ' . $r->mes_referencia : '');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Proprietário', 'largura' => '24%'],
                ['titulo' => 'Empresa', 'largura' => '10%'],
                ['titulo' => 'Título', 'largura' => '12%'],
                ['titulo' => 'Valor', 'largura' => '9%', 'classe' => 'num direita'],
                ['titulo' => 'Ordem / mês', 'largura' => '12%'],
                ['titulo' => 'Recibo', 'largura' => '13%'],
                ['titulo' => 'Usuário emissor', 'largura' => '11%'],
                ['titulo' => 'E-mail', 'largura' => '9%', 'classe' => 'num'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => (string) $r->proprietario_nome, 'sub' => trim($r->proprietario . ' · ' . $r->proprietario_documento, ' ·')],
                (string) ($r->empresa_nome ?: ('Empresa ' . $r->filial)),
                ['texto' => (string) ($r->documento ?: ('Título ' . $r->titulo)), 'sub' => 'Cód. ' . $r->titulo . ($r->vencimento ? ' · venc. ' . self::data($r->vencimento) : '')],
                self::moeda($r->valor),
                ['texto' => $ordemMes($r), 'sub' => (string) $r->ordem_descricao],
                $r->data_emissao_recibo ? ['texto' => 'Emitido em ' . self::data($r->data_emissao_recibo), 'cor' => '#28a745'] : ['texto' => 'Não emitido', 'cor' => '#d39e00'],
                (string) $r->usuario_emissor_nome,
                $r->data_envio_email ? self::data($r->data_envio_email) : '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Recibos do proprietário', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('recibos_proprietario', explode(',', $colunas), $dados->data, $colunasTexto, [
                'proprietario' => fn($c) => [['Cód. proprietário', fn($r) => (int) $r->proprietario, false], [$c->rotulo, fn($r) => (string) $r->proprietario_nome, false],
                    ['Nome fantasia', fn($r) => (string) $r->proprietario_fantasia, false], ['CPF/CNPJ', fn($r) => (string) $r->proprietario_documento, true]],
                'ordem_recibo' => fn($c) => [['Ordem', fn($r) => (int) $r->ordem, false], ['Mês de referência', fn($r) => (string) $r->mes_referencia, false]],
                'titulo'       => fn($c) => [['Cód. pagar', fn($r) => (int) $r->titulo, false], ['Documento', fn($r) => (string) $r->documento, true]],
                'empresa'      => fn($c) => [['Cód. empresa', fn($r) => (int) $r->filial, false], [$c->rotulo, fn($r) => (string) $r->empresa_nome, false]],
                'emissao'      => fn($c) => [['Emissão do recibo', fn($r) => self::data($r->data_emissao_recibo), false], ['Usuário emissor', fn($r) => (string) $r->usuario_emissor_nome, false]],
                'envio_email'  => fn($c) => [['Envio do e-mail', fn($r) => self::data($r->data_envio_email), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Recibos do proprietário', $linhas, $descricaoFiltros, $colunasTexto, 'B2');
            }
        }

        $linhas = [['Cód. proprietário', 'Proprietário', 'Nome fantasia', 'CPF/CNPJ', 'Empresa', 'Cód. pagar', 'Documento', 'Valor', 'Vencimento', 'Ordem',
            'Mês de referência', 'Emissão do recibo', 'Usuário emissor', 'Envio do e-mail']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->proprietario, (string) $r->proprietario_nome, (string) $r->proprietario_fantasia, (string) $r->proprietario_documento,
                (string) $r->empresa_nome, (int) $r->titulo, (string) $r->documento, (float) $r->valor, self::data($r->vencimento), (int) $r->ordem,
                (string) $r->mes_referencia, self::data($r->data_emissao_recibo), (string) $r->usuario_emissor_nome, self::data($r->data_envio_email)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Recibos do proprietário', $linhas, $descricaoFiltros, [4, 7], 'C2');
    }

    /**
     * Recibos em PDF dos registros escolhidos (um ou vários: um recibo por par ordem + proprietário, em lote como o
     * relatorioReciboProprietarioLote.fr3) e, depois, a emissão gravada nos títulos de ordem faturada.
     * GET realty/owner_receipts/recibo?ids=1,2&data_pagamento=AAAA-MM-DD&data_faturamento=&referencia=&referencia_padrao=
     */
    public function recibo()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $ids = $this->ids($this->request->getGet('ids'));
        $parametros = $this->parametrosRecibo($this->request->getGet());
        if (!$ids) {
            return $this->texto(422, 'Selecione ao menos um recibo.');
        }
        if (count($ids) > self::LIMITE_LOTE) {
            return $this->texto(422, 'Selecione até ' . self::LIMITE_LOTE . ' recibos por vez.');
        }
        [$status, $dados] = $this->api('GET', 'recibo_proprietario/recibos', ['query' => ['ids' => implode(',', $ids)] + $parametros]);
        if ($status !== 200 || !isset($dados->documentos)) {
            return $this->erroRelatorio($status, $dados);
        }
        $exportacao = new Exportacao($this->curl);
        $resposta = $this->pdfRecibos($exportacao, $dados->documentos);
        if ($dados->documentos) {
            $this->api('POST', 'recibo_proprietario/emissao', ['json' => [
                'ids' => $ids, 'lote' => count($ids) > 1, 'referencia' => $parametros['referencia'] ?? '',
                'referencia_padrao' => trim((string) $this->request->getGet('referencia_padrao')),
            ]]);
        }
        return $resposta;
    }

    /**
     * Envia o recibo por e-mail de cada registro escolhido: um e-mail por registro (proprietário + ordem) com o PDF anexo,
     * pelo servidor do financeiro da empresa da ordem (a API envia e grava a data do envio).
     * POST realty/owner_receipts/enviar (JSON): { ids: [1, 2], data_pagamento, data_faturamento, referencia, modelo, mensagem, somente_montar }
     * Resposta: { enviados, falhas: [{ proprietario, nome, motivo }], resultados: [...], message }
     */
    public function enviar()
    {
        if (!has_permission(self::PERMISSAO)) {
            return $this->response->setStatusCode(403)->setJSON(['message' => aviso_permissao(self::PERMISSAO)]);
        }
        $corpo = $this->request->getJSON(true) ?: $this->request->getPost();
        $ids = $this->ids($corpo['ids'] ?? '');
        $parametros = $this->parametrosRecibo($corpo);
        if (empty($parametros['data_pagamento'])) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Você deve digitar uma data para pagamento.']);
        }
        if (!$ids) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Selecione ao menos um recibo.']);
        }
        if (count($ids) > self::LIMITE_ENVIO) {
            return $this->response->setStatusCode(422)->setJSON(['message' => 'Envie até ' . self::LIMITE_ENVIO . ' recibos por vez.']);
        }
        $somenteMontar = in_array($corpo['somente_montar'] ?? false, [true, 'S', '1', 1], true);
        session()->close(); // vários envios: não prende a sessão do usuário

        $resultados = [];
        $falhas = [];
        foreach ($ids as $id) {
            [$st, $dados] = $this->api('GET', 'recibo_proprietario/recibos', ['query' => ['ids' => $id] + $parametros]);
            $primeiro = $dados->documentos[0]->recibos[0]->proprietario ?? null;
            if ($st !== 200 || !$primeiro) {
                $falhas[] = ['proprietario' => $id, 'nome' => 'Registro ' . $id, 'motivo' => $st === 200 ? 'Sem movimento na ordem.' : strip_tags($dados->message ?? 'Erro ao montar o recibo.')];
                continue;
            }
            $nome = $primeiro->codigo . ' - ' . $primeiro->nome;
            $arquivo = tempnam(sys_get_temp_dir(), 'recibo');
            $this->pdfRecibos((new Exportacao($this->curl))->gravarEm($arquivo), $dados->documentos);
            $pdf = base64_encode((string) file_get_contents($arquivo));
            @unlink($arquivo);
            [$st, $envio] = $this->api('POST', 'recibo_proprietario/' . $id . '/enviar', ['timeout' => 90, 'json' => [
                'modelo' => (int) ($corpo['modelo'] ?? 0), 'mensagem' => (string) ($corpo['mensagem'] ?? ''), 'pdf' => $pdf, 'somente_montar' => $somenteMontar,
            ]]);
            if ($st !== 200) {
                $falhas[] = ['proprietario' => (int) $primeiro->codigo, 'nome' => $primeiro->nome, 'motivo' => strip_tags($envio->message ?? 'Erro ao enviar o e-mail.')];
                continue;
            }
            $resultados[] = ['id' => $id, 'proprietario' => (int) $primeiro->codigo, 'nome' => $nome, 'enviado' => !empty($envio->enviado), 'mensagem' => $envio->mensagem ?? null];
        }
        $enviados = count(array_filter($resultados, fn($r) => $r['enviado']));
        return $this->response->setJSON([
            'enviados' => $enviados, 'falhas' => $falhas, 'resultados' => $resultados,
            'message' => $somenteMontar ? count($resultados) . ' mensagem(ns) montada(s), sem envio.'
                : ($enviados ? 'Email enviado com sucesso! (' . $enviados . ')' : 'Nenhum e-mail foi enviado.') . ($falhas ? ' ' . count($falhas) . ' recibo(s) com problema.' : ''),
        ]);
    }

    /** PDF dos recibos (a view do recibo das ordens de repasse, com vários documentos), com a logo de cada empresa. */
    private function pdfRecibos(Exportacao $exportacao, array $documentos)
    {
        $logos = [];
        foreach ($documentos as $doc) {
            $codigo = (int) ($doc->empresa->codigo ?? 0);
            if (!array_key_exists($codigo, $logos)) {
                $logos[$codigo] = $exportacao->logoDaEmpresa($codigo);
            }
        }
        $html = view('realty/transfer_orders/recibo_pdf', [
            'd' => $documentos[0] ?? (object) ['empresa' => (object) [], 'parametros' => (object) ['data_faturamento' => '', 'referencia' => '', 'data_pagamento' => ''], 'recibos' => [], 'ordem' => (object) ['numero' => '']],
            'docs' => $documentos,
            'logos' => $logos,
            'logo' => null,
            'usuario' => session()->get('user_data')['nome'] ?? '',
        ]);
        $ordens = implode(', ', array_map(fn($d) => $d->ordem->numero, $documentos));
        $nome = count($documentos) === 1 ? 'recibo-proprietario-ordem-' . $documentos[0]->ordem->numero : 'recibos-proprietario-' . date('Ymd-Hi');
        return $exportacao->pdfHtml($nome, $html, 'portrait', mb_strimwidth('Ordem: ' . $ordens, 0, 90, '…'));
    }

    /** Parâmetros do recibo vindos da tela (GET ou corpo do envio), no formato da API. */
    private function parametrosRecibo($p): array
    {
        $p = (array) $p;
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        return array_filter([
            'data_pagamento'   => $data($p['data_pagamento'] ?? ''),
            'data_faturamento' => $data($p['data_faturamento'] ?? ''),
            'referencia'       => trim((string) ($p['referencia'] ?? '')),
        ], fn($v) => $v !== '');
    }

    /** Lista de ids (inteiros positivos, sem repetição) de "1,2" ou [1, 2]. */
    private function ids($v): array
    {
        $lista = is_array($v) ? $v : explode(',', (string) $v);
        return array_values(array_unique(array_filter(array_map('intval', $lista), fn($i) => $i > 0)));
    }

    /** Chamada à API: [status, corpo decodificado]. */
    private function api(string $metodo, string $caminho, array $opcoes = []): array
    {
        $resposta = $this->curl->request($metodo, $caminho, ['http_errors' => false, 'timeout' => $opcoes['timeout'] ?? 120] + $opcoes);
        return [$resposta->getStatusCode(), json_decode((string) $resposta->getBody())];
    }

    private function texto(int $status, string $mensagem)
    {
        return $this->response->setStatusCode($status)->setContentType('text/plain; charset=utf-8')->setBody($mensagem);
    }

    /** Resposta de erro do recibo em PDF (a aba mostra a mensagem da API). */
    private function erroRelatorio(int $status, $dados)
    {
        $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', (string) ($dados->message ?? '')));
        return $this->texto(in_array($status, [403, 404, 422], true) ? $status : 502,
            $mensagem !== '' ? $mensagem : 'Não foi possível gerar o recibo do proprietário agora. Volte e tente novamente.');
    }

    /** Filtros da listagem vindos na URL (exportação). */
    private function lerFiltros(): array
    {
        $data = fn($v) => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $v) ? (string) $v : '';
        $situacao = (string) $this->request->getGet('situacao');
        $email = (string) $this->request->getGet('email');
        return [
            'texto'    => trim((string) $this->request->getGet('texto')),
            'situacao' => isset(self::SITUACOES[$situacao]) ? $situacao : '',
            'email'    => in_array($email, ['S', 'N'], true) ? $email : '',
            'proprietario' => (int) $this->request->getGet('proprietario') > 0 ? (string) (int) $this->request->getGet('proprietario') : '',
            'proprietario_nome' => trim((string) $this->request->getGet('proprietario_nome')),
            'filial'   => (int) $this->request->getGet('filial') > 0 ? (string) (int) $this->request->getGet('filial') : '',
            'filial_nome' => trim((string) $this->request->getGet('filial_nome')),
            'referencia_inicio' => $data($this->request->getGet('referencia_inicio')),
            'referencia_fim'    => $data($this->request->getGet('referencia_fim')),
            'avancado' => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        $mes = fn($d) => $d !== '' ? substr($d, 5, 2) . '/' . substr($d, 0, 4) : '';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        $partes[] = 'Situação: ' . (self::SITUACOES[$f['situacao']] ?? 'Todos');
        if ($f['email'] !== '') $partes[] = 'E-mail: ' . ($f['email'] === 'S' ? 'enviado' : 'não enviado');
        if ($f['proprietario'] !== '') $partes[] = 'Proprietário: ' . ($f['proprietario_nome'] !== '' ? mb_strimwidth($f['proprietario_nome'], 0, 80, '…') : $f['proprietario']);
        if ($f['filial'] !== '') $partes[] = 'Empresa: ' . ($f['filial_nome'] !== '' ? mb_strimwidth($f['filial_nome'], 0, 80, '…') : $f['filial']);
        if ($f['referencia_inicio'] !== '' || $f['referencia_fim'] !== '') {
            $partes[] = 'Mês de referência: ' . trim(($f['referencia_inicio'] !== '' ? 'de ' . $mes($f['referencia_inicio']) : '') . ($f['referencia_fim'] !== '' ? ' até ' . $mes($f['referencia_fim']) : ''));
        }
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    public static function moeda($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    public static function data($d): string
    {
        return $d && substr((string) $d, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $d, 0, 10))) : '';
    }
}
