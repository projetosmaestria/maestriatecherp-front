<?php

namespace App\Controllers\Financial;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;

/**
 * Financeiro > Recebimentos > Cobranças (desktop: ImprimeDuplicatas, permissão 113). Listagem dos títulos com os filtros
 * do desktop e as ações sobre os selecionados: carta de cobrança e 2ª via do boleto por e-mail/WhatsApp (feitas pelo JS
 * na API), 2ª via em PDF, duplicata, recibo, relatório e alterar tipo de recebimento (113.02).
 * Regras e gravações na API: controllers/financeiro/cobranca*.js. Gerar o boleto pela primeira vez, a remessa, o
 * registro na API do banco e o retorno continuam no SAX desktop.
 */
class Collections extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Financeiro > Recebimentos > Cobrança > 113
    private const PERMISSAO_ACESSAR = '113.01';
    // Recebimentos > 102 - Geral > (Re)Imprimir documento de cobrança: boleto e duplicata pedidos pela tela de Recebimentos
    private const PERMISSAO_IMPRIMIR = '102.20';

    private const SITUACOES = ['pendentes' => 'Pendentes', 'recebidos' => 'Recebidos', 'perdidos' => 'Perdidos', 'caucao' => 'Caução', 'cartorio' => 'Cartório'];
    private const TIPOS_DATA = ['vencimento' => 'Vencimento', 'lancamento' => 'Lançamento'];
    private const ORDENACOES = ['codigo', 'documento', 'cliente', 'vencimento', 'valor', 'filial', 'parcela', 'num_bloqueto', 'data_lancamento', 'data_pagamento', 'situacao', 'data_ultima_cobranca'];
    private const SN = ['S' => 'Sim', 'N' => 'Não'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Cobranças',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO_ACESSAR)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO_ACESSAR));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/collections') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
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
        $this->scripts_m[] = '/dist/js/financial/collections/index.js';
        return $this->tela('financial/collections/index');
    }

    /**
     * Relatório/exportação com os filtros e a ordem da grade, ou só os selecionados (codigos=1,2,3), como o
     * "Relatório" do desktop. GET financial/collections/exportar/{csv|xlsx|pdf}
     */
    public function exportar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $filtros = $this->filtros();
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'vencimento';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $query = array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== '');
        if ($colunas !== '') $query['colunas'] = $colunas;
        $resposta = $this->curl->request('GET', 'cobranca/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge($query, ['offset' => 0, 'limit' => -1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]])]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório das cobranças agora. Volte e tente novamente.');
        }

        $nomeExibido = ($dados->nome_exibido ?? 'R') === 'F' ? 'F' : 'R';
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cobrancas-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            // Como o relatório do desktop: código, documento, boleto, cliente, lançamento, vencimento e valor
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '7%', 'classe' => 'num'],
                ['titulo' => 'Documento', 'largura' => '14%'],
                ['titulo' => 'Bloqueto', 'largura' => '12%'],
                ['titulo' => 'Cliente', 'largura' => '33%'],
                ['titulo' => 'Lançamento', 'largura' => '10%'],
                ['titulo' => 'Vencimento', 'largura' => '10%'],
                ['titulo' => 'Valor', 'largura' => '14%', 'classe' => 'num'],
            ];
            $total = 0;
            $linhas = array_map(function ($t) use (&$total, $nomeExibido) {
                $total += (float) ($t->valor ?? 0);
                [$nome, $outro] = $this->cliente($t, $nomeExibido);
                return [
                    $t->codigo,
                    ['texto' => (string) ($t->documento ?? ''), 'sub' => !empty($t->parcela) ? 'parcela ' . $t->parcela : ''],
                    (string) ($t->num_bloqueto ?? ''),
                    ['texto' => $nome . ' (' . ($t->cliente->codigo ?? '') . ')', 'sub' => $outro],
                    self::data($t->data_lancamento ?? null),
                    self::data($t->vencimento ?? null),
                    self::moeda($t->valor ?? 0),
                ];
            }, $dados->data);
            $descricao .= ' · Total: ' . self::moeda($total) . ' em ' . count($dados->data) . ' título(s)';
            return $exportacao->pdf($arquivo, 'Relatório de cobranças', $colunasPdf, $linhas, $descricao, 'portrait');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('cobranca', explode(',', $colunas), $dados->data, $colunasTexto, [
                'cliente' => fn($c) => [
                    ['Cliente', fn($t) => $this->cliente($t, $nomeExibido)[0], false],
                    ['Documento', fn($t) => (string) ($t->documento ?? ''), true],
                ],
                'vencimento' => fn($c) => [['Vencimento', fn($t) => self::data($t->vencimento ?? null), false]],
                'valor' => fn($c) => [['Valor', fn($t) => (float) ($t->valor ?? 0), false]],
                'situacao' => fn($c) => [['Situação', fn($t) => (string) ($t->situacao ?? ''), false]],
                'faturamento' => fn($c) => [['Faturamento (nº NF)', fn($t) => (string) ($t->numero_nf ?? ''), true]],
                'cobranca' => fn($c) => [
                    ['Boleto impresso', fn($t) => !empty($t->cobranca->boleto_impresso) ? 'Sim' : 'Não', false],
                    ['Em remessa/registrado', fn($t) => !empty($t->cobranca->em_remessa) ? 'Sim' : 'Não', false],
                    ['Boleto por e-mail', fn($t) => !empty($t->cobranca->email_enviado) ? 'Sim' : 'Não', false],
                    ['Duplicata impressa', fn($t) => !empty($t->cobranca->duplicata_impressa) ? 'Sim' : 'Não', false],
                ],
                'contato' => fn($c) => [
                    ['E-mail', fn($t) => (string) ($t->contato->email ?? ''), true],
                    ['Celular', fn($t) => (string) ($t->contato->celular ?? ''), true],
                ],
                // Cobrança registrada pelo Maestria ERP: situação do boleto no banco e a mensagem do banco (rejeição)
                'boleto_banco' => fn($c) => [
                    ['Boleto no banco', fn($t) => self::boletoBanco($t->boleto_banco ?? null), false],
                    ['Mensagem do banco', fn($t) => (string) ($t->boleto_banco->mensagem ?? ''), true],
                ],
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Cobranças', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        $linhas = [['Código', 'Empresa', 'Cliente', 'CNPJ/CPF', 'Documento', 'Parcela', 'Bloqueto', 'Lançamento', 'Vencimento', 'Valor',
            'Boleto impresso', 'Em remessa/registrado', 'Boleto por e-mail', 'Duplicata impressa', 'Última cobrança', 'E-mail', 'Celular']];
        foreach ($dados->data as $t) {
            $linhas[] = [
                $t->codigo, (string) ($t->empresa ?? ''), $this->cliente($t, $nomeExibido)[0], (string) ($t->cliente->cpf ?? ''),
                (string) ($t->documento ?? ''), $t->parcela ?? '', (string) ($t->num_bloqueto ?? ''),
                self::data($t->data_lancamento ?? null), self::data($t->vencimento ?? null), (float) ($t->valor ?? 0),
                !empty($t->cobranca->boleto_impresso) ? 'Sim' : 'Não', !empty($t->cobranca->em_remessa) ? 'Sim' : 'Não',
                !empty($t->cobranca->email_enviado) ? 'Sim' : 'Não', !empty($t->cobranca->duplicata_impressa) ? 'Sim' : 'Não',
                self::data($t->data_ultima_cobranca ?? null), (string) ($t->contato->email ?? ''), (string) ($t->contato->celular ?? ''),
            ];
        }
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, 'Cobranças', $linhas, $descricao, [4, 5, 7, 16, 17], 'D2');
    }

    /** Códigos dos títulos enviados pelo formulário da tela (POST codigos=1,2,3). */
    private function codigosPost(): array
    {
        $lista = array_map('intval', array_filter(explode(',', (string) $this->request->getPost('codigos')), 'ctype_digit'));
        return array_values(array_unique(array_filter($lista)));
    }

    private function erroTexto($resposta, string $padrao)
    {
        $r = json_decode((string) $resposta->getBody());
        $mensagem = strip_tags(str_replace(['<br>', '<br/>'], ' ', $r->message ?? $padrao));
        if (!empty($r->erros) && is_array($r->erros)) {
            $mensagem .= "\n\n- " . implode("\n- ", array_map('strip_tags', $r->erros));
        }
        $status = $resposta->getStatusCode();
        return $this->response->setStatusCode($status >= 400 ? $status : 502)->setContentType('text/plain; charset=UTF-8')->setBody($mensagem);
    }

    /** 2ª via dos boletos em PDF (a API redesenha a partir da linha digitável gravada pelo desktop). */
    public function boleto()
    {
        if (!has_permission(self::PERMISSAO_IMPRIMIR) && ($negado = $this->semPermissao())) {
            return $negado;
        }
        $resposta = $this->curl->request('POST', 'cobranca/boleto/pdf', ['http_errors' => false, 'timeout' => 120, 'json' => ['codigos' => $this->codigosPost()]]);
        if ($resposta->getStatusCode() !== 200) {
            return $this->erroTexto($resposta, 'Não foi possível gerar a 2ª via do boleto agora.');
        }
        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="boletos.pdf"')
            ->setBody((string) $resposta->getBody());
    }

    /** Duplicatas (uma por título, duas por página; ou duas vias; ou uma agrupada). A API marca os títulos. */
    public function duplicata()
    {
        if (!has_permission(self::PERMISSAO_IMPRIMIR) && ($negado = $this->semPermissao())) {
            return $negado;
        }
        $agrupar = $this->request->getPost('agrupar') === 'S';
        $corpo = ['codigos' => $this->codigosPost(), 'agrupar' => $agrupar];
        // Cabeçalho da duplicata (desktop: F4 "Cabeçalho..."): emitente trocado só nesta impressão; a API confere os campos
        $cabecalho = json_decode((string) $this->request->getPost('cabecalho'), true);
        if (is_array($cabecalho)) {
            $corpo['cabecalho'] = $cabecalho;
        }
        $resposta = $this->curl->request('POST', 'cobranca/duplicata', ['http_errors' => false, 'timeout' => 120, 'json' => $corpo]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($r->data)) {
            return $this->erroTexto($resposta, 'Não foi possível gerar as duplicatas agora.');
        }
        $vias = $this->request->getPost('vias') === '2' ? 2 : 1;
        $logos = [];
        foreach ($r->data as $d) {
            $codigo = (int) ($d->empresa->codigo ?? 0);
            if ($codigo && !array_key_exists($codigo, $logos)) {
                $l = $this->curl->request('GET', 'empresa/' . $codigo . '/logo', ['http_errors' => false]);
                $j = $l->getStatusCode() === 200 ? json_decode((string) $l->getBody()) : null;
                $logos[$codigo] = $j ? Exportacao::logoDataUri($j->mime ?? '', $j->base64 ?? '') : null;
            }
        }
        // Duas por página: cada título duas vezes (duas vias) ou o próximo título embaixo
        $itens = [];
        foreach ($r->data as $d) {
            for ($i = 0; $i < $vias; $i++) $itens[] = $d;
        }
        $html = view('financial/collections/duplicata_pdf', ['paginas' => array_chunk($itens, 2), 'logos' => $logos, 'dataBr' => fn($d) => self::data($d), 'moeda' => fn($v) => self::moeda($v)]);
        return $this->pdfDe($html, 'duplicatas.pdf');
    }

    /** Recibos dos títulos (um por página). */
    public function recibo()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $resposta = $this->curl->request('POST', 'cobranca/recibo', ['http_errors' => false, 'timeout' => 120, 'json' => ['codigos' => $this->codigosPost()]]);
        $r = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() !== 200 || !isset($r->data)) {
            return $this->erroTexto($resposta, 'Não foi possível gerar os recibos agora.');
        }
        $html = view('financial/collections/recibo_pdf', ['recibos' => $r->data, 'dataBr' => fn($d) => self::data($d), 'moeda' => fn($v) => self::moeda($v)]);
        return $this->pdfDe($html, 'recibos.pdf');
    }

    private function pdfDe(string $html, string $nome)
    {
        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'portrait');
        $pdf->render();
        return $this->response->setContentType('application/pdf')->setHeader('Content-Disposition', 'inline; filename="' . $nome . '"')->setBody($pdf->output());
    }

    private function filtros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        $situacoes = array_values(array_intersect(explode(',', $g('situacao')), array_keys(self::SITUACOES)));
        $sn = fn($nome) => in_array($g($nome), ['S', 'N'], true) ? $g($nome) : '';
        $num = fn($nome) => ctype_digit($g($nome)) ? $g($nome) : '';
        return [
            'texto' => $g('texto'),
            'situacao' => $g('situacao') === 'todos' ? 'todos' : ($situacoes ? implode(',', $situacoes) : 'pendentes'),
            'filial' => $num('filial'),
            'tipo_recebimento' => $num('tipo_recebimento'),
            'tipo_data' => array_key_exists($g('tipo_data'), self::TIPOS_DATA) ? $g('tipo_data') : 'vencimento',
            'data_inicial' => $data('data_inicial'),
            'data_final' => $data('data_final'),
            'boleto_impresso' => $sn('boleto_impresso'),
            'duplicata_impressa' => $sn('duplicata_impressa'),
            'em_remessa' => $sn('em_remessa'),
            'email' => $sn('email'),
            'carta_hoje' => $sn('carta_hoje'),
            'automatica_hoje' => $sn('automatica_hoje'),
            'sem_vencidos' => $g('sem_vencidos') === 'S' ? 'S' : '',
            'codigos' => preg_match('/^\d+(,\d+)*$/', $g('codigos')) ? $g('codigos') : '',
            'avancado' => $g('avancado'),
            'avancado_texto' => $g('avancado_texto'),
        ];
    }

    private function descreverFiltros(array $f): string
    {
        $partes = [];
        if ($f['codigos'] !== '') {
            $partes[] = 'Selecionados: ' . count(explode(',', $f['codigos'])) . ' título(s)';
        }
        $partes[] = $f['situacao'] === 'todos' ? 'Todas as situações' : implode(', ', array_map(fn($s) => self::SITUACOES[$s], explode(',', $f['situacao'])));
        if ($f['filial'] !== '') $partes[] = 'Empresa ' . $f['filial'];
        if ($f['tipo_recebimento'] !== '') $partes[] = 'Tipo de recebimento ' . $f['tipo_recebimento'];
        if ($f['data_inicial'] !== '' || $f['data_final'] !== '') {
            $partes[] = self::TIPOS_DATA[$f['tipo_data']] . ' ' . trim(self::data($f['data_inicial']) . ' a ' . self::data($f['data_final']), ' a');
        }
        foreach (['boleto_impresso' => 'Boleto impresso', 'duplicata_impressa' => 'Duplicata impressa', 'em_remessa' => 'Em remessa/registrado',
            'email' => 'Boleto enviado por e-mail', 'carta_hoje' => 'Cobrança enviada hoje', 'automatica_hoje' => 'Cobrança automática hoje'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . self::SN[$f[$campo]];
        }
        if ($f['sem_vencidos'] === 'S') $partes[] = 'Sem clientes com títulos vencidos';
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . mb_strimwidth($f['avancado_texto'] !== '' ? $f['avancado_texto'] : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    private function cliente($t, string $nomeExibido): array
    {
        $razao = self::textoValido($t->cliente->nome ?? ($t->cliente_nome ?? ''));
        $fantasia = self::textoValido($t->cliente->apelido ?? '');
        [$principal, $outro] = $nomeExibido === 'F' ? [$fantasia, $razao] : [$razao, $fantasia];
        $principal = $principal ?: $outro;
        return [$principal, $outro !== $principal ? $outro : ''];
    }

    private static function textoValido($texto): string
    {
        $texto = trim((string) $texto);
        return preg_match('/[\p{L}\p{N}]/u', $texto) ? $texto : '';
    }

    private static function boletoBanco($b): string
    {
        if (!$b || empty($b->situacao)) {
            return '';
        }
        $cnab = strncmp((string) ($b->canal ?? ''), 'CNAB', 4) === 0;
        $texto = ['PENDENTE' => $cnab ? 'Na fila da remessa' : 'Na fila', 'ENVIADO' => 'Enviado em remessa', 'REGISTRADO' => 'Registrado', 'REJEITADO' => 'Rejeitado', 'LIQUIDADO' => 'Pago no banco', 'BAIXADO' => 'Baixado no banco'][$b->situacao] ?? (string) $b->situacao;
        if (!empty($b->pagamento_avisado) && $b->situacao === 'REGISTRADO') {
            $texto .= ' (pagamento avisado)';
        }
        return $texto;
    }

    private static function data($data): string
    {
        $data = substr((string) $data, 0, 10);
        return $data && $data > '1900-01-01' && strtotime($data) ? date('d/m/Y', strtotime($data)) : '';
    }

    private static function moeda($valor): string
    {
        return 'R$ ' . number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
