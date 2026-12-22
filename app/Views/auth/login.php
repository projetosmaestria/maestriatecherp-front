<?= $this->extend('templates/login_template') ?>
<?= $this->section('content') ?>
<?php
/**
 * Tela de login (Auth::index). Passos, conforme a situação:
 *   0. várias empresas, jeito de entrar "conta MaestriaTech" (o padrão; login_modo()): e-mail e senha da MaestriaTech (POST auth/xkey), que
 *      entra com o colaborador vinculado (cad_vend.XKEY_USUARIO_ID); com várias empresas, a escolha (POST auth/xkey/empresa).
 *      "Acesso por usuário e senha" (GET auth/usuario_senha) leva ao passo 1 (só durante este login: a tela nova e o
 *      logout voltam para a conta MaestriaTech);
 *   1. várias empresas sem empresa guardada: CNPJ (POST auth/empresa), com o botão "Acesso restrito" (GET auth/restrito);
 *   1a. Acesso restrito sem CNPJ: e-mail e senha da MaestriaTech (POST auth/restrito) e depois a escolha da empresa, com
 *       busca pelo nome (POST auth/restrito/empresa, que entra como o Acesso restrito com CNPJ);
 *   2. troca obrigatória da senha (vencida ou primeiro acesso): POST auth/trocar_senha;
 *   3. usuário e senha (POST auth/check), com "Acesso restrito" (modo=admin) e "Trocar empresa".
 * O painel lateral (só no desktop) mostra a divulgação da MaestriaTech (App\Libraries\BannerXkey, o mesmo banner da tela
 * inicial) ou, sem banner, uma apresentação do Maestria ERP.
 */
$validacao = session()->getFlashdata('validation');
$erro = session()->getFlashdata('error');
$saiu = ($_GET['access'] ?? '') === 'out';
$etapaRestrito = (string) ($restrito['etapa'] ?? '');
$etapaXkey = $etapaRestrito === '' && !empty($xkey) ? (string) ($xkey['etapa'] ?? '') : '';
$passoXkey = $etapaRestrito === '' && $etapaXkey === '' && !empty($multi_empresa) && ($modo_login ?? 'xkey') === 'xkey';
$passoCnpj = $etapaRestrito === '' && $etapaXkey === '' && !$passoXkey && !empty($multi_empresa) && empty($empresa);
$troca = ($passoCnpj || $passoXkey || $etapaXkey !== '' || $etapaRestrito !== '') ? null : session()->get('troca_senha');
$banner = \App\Libraries\BannerXkey::atual();
$whatsapp = 'https://api.whatsapp.com/send?phone=5543996696667';
?>
<div class="login<?= $etapaRestrito !== '' ? ' modo-restrito' : '' ?>">

    <aside class="login-lado<?= $banner && !$banner['escuro'] ? ' login-lado-claro' : '' ?>"
           style="--lado-cor: <?= esc($banner['cor'] ?? '#1e1d3f', 'attr') ?>" aria-label="Divulgação MaestriaTech">
        <img class="login-lado-logo" src="<?= base_url('imgs/maestriatech-logo.png') ?>" alt="MaestriaTech">
        <div class="login-lado-conteudo">
            <?php if ($banner): ?>
                <?php if ($banner['selo'] !== ''): ?><span class="login-lado-selo"><?= esc($banner['selo']) ?></span><?php endif ?>
                <?php if ($banner['imagem'] !== ''): ?>
                    <img class="login-lado-imagem" src="<?= esc($banner['imagem'], 'attr') ?>" alt="">
                <?php else: ?>
                    <span class="login-lado-icone" aria-hidden="true"><i class="fas <?= esc($banner['icone'], 'attr') ?>"></i></span>
                <?php endif ?>
                <h2><?= esc($banner['titulo']) ?></h2>
                <?php if ($banner['texto'] !== ''): ?><p><?= esc($banner['texto']) ?></p><?php endif ?>
                <?php if ($banner['botao_texto'] !== '' && $banner['botao_link'] !== ''): ?>
                    <a class="login-lado-botao" href="<?= esc($banner['botao_link'], 'attr') ?>" target="_blank" rel="noopener">
                        <?= esc($banner['botao_texto']) ?> <i class="fas fa-arrow-right" aria-hidden="true"></i>
                    </a>
                <?php endif ?>
            <?php else: ?>
                <span class="login-lado-selo">Maestria ERP</span>
                <h2>A gestão da sua empresa, de onde você estiver</h2>
                <ul class="login-lado-lista">
                    <li><i class="fas fa-chart-line" aria-hidden="true"></i>Vendas, compras, financeiro e produção no navegador</li>
                    <li><i class="fas fa-key" aria-hidden="true"></i>A mesma senha do SAX desktop e do aplicativo</li>
                    <li><i class="fas fa-headset" aria-hidden="true"></i>Suporte da equipe MaestriaTech quando precisar</li>
                </ul>
            <?php endif ?>
        </div>
        <address class="login-lado-contato">
            Tel. (43) 99669-6667 · <a href="https://maestriatech.com.br/" target="_blank" rel="noopener">maestriatech.com.br</a> ·
            <a href="mailto:contato@maestriatech.com.br">contato@maestriatech.com.br</a>
        </address>
    </aside>

    <main class="login-principal">
        <header class="login-topo">
            <img class="login-topo-logo" src="<?= base_url('imgs/maestriatech-logo.png') ?>" alt="MaestriaTech">
            <nav class="login-atalhos" aria-label="Ajuda">
                <a href="https://maestriatech.com.br/" target="_blank" rel="noopener" title="Ajuda (abre em outra aba)">
                    <i class="fas fa-question-circle" aria-hidden="true"></i>Ajuda
                </a>
                <a href="<?= $whatsapp ?>" target="_blank" rel="noopener" title="Suporte técnico pelo WhatsApp (abre em outra aba)">
                    <i class="fab fa-whatsapp" aria-hidden="true"></i>Suporte
                </a>
            </nav>
        </header>

        <section class="login-cartao" aria-labelledby="headForm">

            <?php if ($etapaRestrito === 'empresa') : ?>
                <!-- Acesso restrito sem CNPJ, login conferido na MaestriaTech: escolha da empresa (busca pelo nome ou CNPJ) -->
                <h1 id="headForm">Escolha a empresa</h1>
                <p class="login-subtitulo" id="subtituloEscolha">Acesso restrito como <strong><?= esc($restrito['usuario']) ?></strong>. Em qual empresa você quer entrar?</p>

                <?php if (!empty($erro)) : ?>
                    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc($erro) ?></div></div>
                <?php endif; ?>

                <div class="login-form" id="painelEscolha">
                    <div class="campo">
                        <label for="buscaEmpresa">Buscar empresa</label>
                        <div class="campo-busca">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="buscaEmpresa" placeholder="Nome ou CNPJ" autocomplete="off" spellcheck="false"
                                   aria-controls="listaEmpresas" aria-describedby="qtdEmpresas">
                        </div>
                        <small class="ajuda" id="qtdEmpresas" aria-live="polite"
                               data-total="<?= count($restrito['empresas']) ?>"><?= count($restrito['empresas']) ?> empresa<?= count($restrito['empresas']) === 1 ? '' : 's' ?></small>
                    </div>

                    <form action="<?= base_url('auth/restrito/empresa') ?>" method="post" id="formEscolhaEmpresa">
                        <?= csrf_field() ?>
                        <ul class="lista-empresas" id="listaEmpresas" aria-label="Empresas">
                            <?php foreach ($restrito['empresas'] as $item) : ?>
                                <li data-busca="<?= esc(mb_strtolower($item['nome'] . ' ' . $item['cnpj'] . ' ' . empresa_formatar_cnpj($item['cnpj'])), 'attr') ?>">
                                    <button type="submit" name="cnpj" value="<?= esc($item['cnpj'], 'attr') ?>" class="empresa-opcao">
                                        <span class="empresa-opcao-icone" aria-hidden="true"><i class="fas fa-building"></i></span>
                                        <span class="empresa-opcao-dados">
                                            <strong><?= esc($item['nome']) ?></strong>
                                            <span>CNPJ <?= esc(empresa_formatar_cnpj($item['cnpj'])) ?></span>
                                        </span>
                                        <?php if (!empty($item['servidor_proprio'])) : ?>
                                            <span class="empresa-opcao-selo" title="O cliente tem servidor próprio (url_node): o acesso vai para a API dele">Servidor próprio</span>
                                        <?php endif ?>
                                        <i class="fas fa-chevron-right empresa-opcao-seta" aria-hidden="true"></i>
                                    </button>
                                </li>
                            <?php endforeach ?>
                        </ul>
                        <p class="lista-empresas-vazia" id="listaEmpresasVazia" hidden>Nenhuma empresa encontrada com essa busca.</p>
                    </form>

                    <!-- Scripts do desktop no banco das empresas marcadas: abre o painel abaixo, no lugar da lista -->
                    <button type="button" class="botao botao-secundario" id="btnAtualizarBanco">
                        <i class="fas fa-database" aria-hidden="true"></i><span>Atualizar banco de dados</span>
                    </button>

                    <!-- Backup dos bancos de uma empresa: abre o painel de backup, no lugar da lista -->
                    <button type="button" class="botao botao-secundario" id="btnBackupBanco">
                        <i class="fas fa-download" aria-hidden="true"></i><span>Backup de banco de dados</span>
                    </button>

                    <!-- Monitor interno da CBS: página própria com a saúde da integração em todas as empresas (Auth::monitorCbs) -->
                    <a class="botao botao-secundario" id="btnMonitorCbs" href="<?= base_url('auth/restrito/monitor_cbs') ?>">
                        <i class="fas fa-heartbeat" aria-hidden="true"></i><span>Monitor da CBS</span>
                    </a>

                    <a class="botao botao-secundario" href="<?= base_url('auth/restrito/sair') ?>" data-efeito-restrito="fechar" data-modelo="modeloCnpj">
                        <i class="fas fa-arrow-left" aria-hidden="true"></i><span>Sair do acesso restrito</span>
                    </a>
                </div>

                <!-- Atualizar banco de dados de todas as empresas: troca a lista acima por este painel, no mesmo cartão
                     (dist/js/pages/atualizar_banco.js; Auth::atualizarBanco*; a API atualiza um banco de cada vez) -->
                <div class="atb-painel" id="painelAtualizacao" hidden
                     data-url-situacao="<?= esc(base_url('auth/restrito/atualizar_banco/situacao'), 'attr') ?>"
                     data-url-iniciar="<?= esc(base_url('auth/restrito/atualizar_banco/iniciar'), 'attr') ?>"
                     data-url-parar="<?= esc(base_url('auth/restrito/atualizar_banco/parar'), 'attr') ?>"
                     data-url-verificar="<?= esc(base_url('auth/restrito/atualizar_banco/verificar'), 'attr') ?>"
                     data-empresas="<?= esc(json_encode(array_map(static fn ($e) => ['cnpj' => $e['cnpj'], 'nome' => $e['nome'], 'externo' => !empty($e['servidor_proprio'])], $restrito['empresas'])), 'attr') ?>">
                    <!-- Coluna da esquerda: resumo, andamento e botões -->
                    <div class="login-form atb-coluna">
                        <div id="atbResumo" class="atb-resumo" aria-live="polite">Carregando…</div>
                        <div class="atb-barra" id="atbBarra" hidden><div style="width:0%"></div></div>
                        <div class="atb-agora" id="atbAgora" role="status" aria-live="polite" hidden></div>

                        <div class="aviso atb-confirmar" id="atbConfirmar" role="alertdialog" aria-labelledby="atbConfirmarTexto" hidden>
                            <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                            <div>
                                <p id="atbConfirmarTexto"></p>
                                <div class="atb-confirmar-acoes">
                                    <button type="button" class="botao botao-secundario" id="atbConfirmarNao">Cancelar</button>
                                    <button type="button" class="botao botao-principal" id="atbConfirmarSim"></button>
                                </div>
                            </div>
                        </div>

                        <button type="button" class="botao botao-principal" id="atbIniciar">
                            <i class="fas fa-play" aria-hidden="true"></i><span>Atualizar banco de dados</span>
                        </button>
                        <button type="button" class="botao botao-secundario" id="atbParar" hidden>
                            <i class="fas fa-stop" aria-hidden="true"></i><span>Parar depois do banco atual</span>
                        </button>
                        <button type="button" class="botao botao-secundario" id="atbVoltar">
                            <i class="fas fa-arrow-left" aria-hidden="true"></i><span>Voltar à escolha da empresa</span>
                        </button>
                    </div>
                    <!-- Coluna da direita: as empresas para marcar (e o andamento de cada uma), com rolagem própria -->
                    <div class="atb-coluna atb-coluna-lista" id="atbColunaLista">
                        <div class="campo-busca">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="atbBusca" class="atb-busca" placeholder="Buscar empresa (nome ou CNPJ)" autocomplete="off" spellcheck="false"
                                   aria-label="Buscar empresa" aria-controls="atbEmpresas">
                        </div>
                        <div class="atb-marcar" id="atbMarcar">
                            <label><input type="checkbox" id="atbMarcarTodas"> Marcar todas</label>
                            <small id="atbQtdMarcadas" aria-live="polite"></small>
                        </div>
                        <div class="atb-filtros" id="atbFiltros" role="group" aria-label="Filtrar por situação">
                            <button type="button" data-filtro="" aria-pressed="true">Todas</button>
                            <button type="button" data-filtro="feitas" aria-pressed="false">Atualizadas</button>
                            <button type="button" data-filtro="erro" aria-pressed="false">Com erro</button>
                            <button type="button" data-filtro="faltam" aria-pressed="false">Faltam</button>
                        </div>
                        <ul class="lista-empresas atb-lista" id="atbEmpresas" aria-label="Andamento por empresa"></ul>
                    </div>
                </div>
                <script src="<?= base_url('dist/js/pages/atualizar_banco.js') ?>?<?= @filemtime(FCPATH . 'dist/js/pages/atualizar_banco.js') ?>" defer></script>
                <!-- Backup de banco de dados de uma empresa: troca a lista pela escolha da empresa e o andamento, no mesmo cartão
                     (dist/js/pages/backup_banco.js; Auth::backupBanco*; a API gera o .zip no servidor dela, baixado aqui e apagado de lá) -->
                <div class="atb-painel" id="painelBackup" hidden
                     data-url-situacao="<?= esc(base_url('auth/restrito/backup_banco/situacao'), 'attr') ?>"
                     data-url-iniciar="<?= esc(base_url('auth/restrito/backup_banco/iniciar'), 'attr') ?>"
                     data-url-cancelar="<?= esc(base_url('auth/restrito/backup_banco/cancelar'), 'attr') ?>"
                     data-empresas="<?= esc(json_encode(array_map(static fn ($e) => ['cnpj' => $e['cnpj'], 'nome' => $e['nome'], 'externo' => !empty($e['servidor_proprio'])], $restrito['empresas'])), 'attr') ?>">
                    <!-- Coluna da esquerda: resumo, bancos do backup e botões -->
                    <div class="login-form atb-coluna">
                        <div id="bkpResumo" class="atb-resumo" aria-live="polite">Carregando…</div>
                        <div class="atb-agora" id="bkpAgora" role="status" aria-live="polite" hidden></div>
                        <ul class="lista-empresas atb-lista bkp-bancos" id="bkpBancos" aria-label="Bancos do backup" hidden></ul>

                        <div class="aviso atb-confirmar" id="bkpConfirmar" role="alertdialog" aria-labelledby="bkpConfirmarTexto" hidden>
                            <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                            <div>
                                <p id="bkpConfirmarTexto"></p>
                                <div class="atb-confirmar-acoes">
                                    <button type="button" class="botao botao-secundario" id="bkpConfirmarNao">Cancelar</button>
                                    <button type="button" class="botao botao-principal" id="bkpConfirmarSim"></button>
                                </div>
                            </div>
                        </div>

                        <button type="button" class="botao botao-principal" id="bkpBaixar" hidden>
                            <i class="fas fa-download" aria-hidden="true"></i><span>Baixar o arquivo</span>
                        </button>
                        <button type="button" class="botao botao-secundario" id="bkpCancelar" hidden>
                            <i class="fas fa-stop" aria-hidden="true"></i><span>Cancelar backup</span>
                        </button>
                        <button type="button" class="botao botao-secundario" id="bkpVoltar">
                            <i class="fas fa-arrow-left" aria-hidden="true"></i><span>Voltar à escolha da empresa</span>
                        </button>
                        <!-- Download do .zip direto da API (apagado do servidor quando o download termina); erro volta por postMessage -->
                        <iframe id="bkpDownload" title="Download do backup" hidden></iframe>
                    </div>
                    <!-- Coluna da direita: as empresas para escolher (uma por vez), com rolagem própria -->
                    <div class="atb-coluna atb-coluna-lista">
                        <!-- O _xlog (log do sistema) às vezes é enorme e raramente usado: só entra se marcar -->
                        <div class="atb-marcar bkp-opcoes">
                            <label><input type="checkbox" id="bkpXlog"> Incluir o banco _xlog (log do sistema)</label>
                            <small>costuma ser grande</small>
                        </div>
                        <div class="campo-busca">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="bkpBusca" class="atb-busca" placeholder="Buscar empresa (nome ou CNPJ)" autocomplete="off" spellcheck="false"
                                   aria-label="Buscar empresa" aria-controls="bkpEmpresas">
                        </div>
                        <ul class="lista-empresas atb-lista" id="bkpEmpresas" aria-label="Empresas para o backup"></ul>
                    </div>
                </div>
                <script src="<?= base_url('dist/js/pages/backup_banco.js') ?>?<?= @filemtime(FCPATH . 'dist/js/pages/backup_banco.js') ?>" defer></script>

            <?php elseif ($etapaRestrito === 'login') : ?>
                <?= view('auth/partes/restrito_login', ['erro' => $erro ?: ($restrito['aviso'] ?? null)]) ?>

            <?php elseif ($etapaXkey === 'empresa') : ?>
                <?= view('auth/partes/xkey_empresas', ['xkey' => $xkey, 'erro' => $erro]) ?>

            <?php elseif ($passoXkey) : ?>
                <?= view('auth/partes/xkey_login', ['erro' => $erro, 'semVinculo' => session()->getFlashdata('sem_vinculo')]) ?>

            <?php elseif ($passoCnpj) : ?>
                <?= view('auth/partes/cnpj', ['erro' => $erro]) ?>

            <?php elseif ($troca) : ?>
                <!-- Troca obrigatória da senha: vencida ou em branco (primeiro acesso), antes de entrar -->
                <h1 id="headForm"><?= $troca['motivo'] === 'inicial' ? 'Primeiro acesso' : ($troca['motivo'] === 'definida' ? 'Troca de senha' : 'Senha vencida') ?></h1>
                <p class="login-subtitulo"><?= $troca['motivo'] === 'inicial' ? 'Crie a sua senha para entrar.' : ($troca['motivo'] === 'definida' ? 'A sua senha foi definida por um supervisor. Crie a sua própria senha para entrar.' : 'A sua senha expirou. Crie uma senha nova para entrar.') ?></p>

                <?php if (!empty(session()->getFlashdata('erro_troca'))) : ?>
                    <div class="aviso aviso-erro" role="alert"><i class="fas fa-exclamation-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('erro_troca')) ?></div></div>
                <?php elseif (!empty(session()->getFlashdata('aviso_troca'))) : ?>
                    <div class="aviso aviso-info" role="alert"><i class="fas fa-info-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('aviso_troca')) ?></div></div>
                <?php endif; ?>

                <form action="<?= base_url('auth/trocar_senha') ?>" method="post" autocomplete="off" id="formTrocaSenha" class="login-form">
                    <?= csrf_field() ?>
                    <div class="campo">
                        <label for="trocaUsuario">Usuário</label>
                        <input type="text" id="trocaUsuario" value="<?= esc($troca['usuario'], 'attr') ?>" disabled>
                    </div>
                    <?php if ($troca['motivo'] !== 'inicial') : ?>
                        <div class="campo">
                            <label for="senha_atual"><?= $troca['motivo'] === 'definida' ? 'Senha recebida' : 'Senha atual' ?></label>
                            <div class="campo-senha">
                                <input type="password" name="senha_atual" id="senha_atual" autocomplete="current-password" required>
                                <button type="button" class="mostrar-senha" data-mostrar-senha="senha_atual" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                            </div>
                        </div>
                    <?php endif; ?>
                    <div class="campo">
                        <label for="senha_nova">Senha nova</label>
                        <div class="campo-senha">
                            <input type="password" name="senha_nova" id="senha_nova" autocomplete="new-password" required aria-describedby="regraSenha">
                            <button type="button" class="mostrar-senha" data-mostrar-senha="senha_nova" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <div class="campo">
                        <label for="confirmacao">Repita a senha nova</label>
                        <div class="campo-senha">
                            <input type="password" name="confirmacao" id="confirmacao" autocomplete="new-password" required>
                            <button type="button" class="mostrar-senha" data-mostrar-senha="confirmacao" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <p class="ajuda" id="regraSenha"><?= !empty($troca['forte']) ? 'Use 8 ou mais caracteres, com pelo menos 1 número e 1 caractere especial (por exemplo ! @ # $ %).' : 'A senha não pode ficar em branco.' ?> A senha nova vale no Maestria ERP, no aplicativo e no SAX desktop.</p>
                    <button type="submit" class="botao botao-principal">Gravar senha</button>
                    <button type="submit" name="cancelar" value="1" class="botao botao-secundario" formnovalidate>Voltar ao login</button>
                </form>

            <?php else : ?>
                <h1 id="headForm" data-normal="Bem-vindo ao Maestria ERP" data-restrito="Acesso restrito">Bem-vindo ao Maestria ERP</h1>
                <p class="login-subtitulo" id="subtituloLogin"
                   data-normal="Informe seus dados de acesso para entrar."
                   data-restrito="Acesso da equipe MaestriaTech: entre com o e-mail e a senha do app.maestriatech.com.br (grupo admin).">Informe seus dados de acesso para entrar.</p>

                <?php if (!empty($erro)) : ?>
                    <div class="aviso <?= $saiu ? 'aviso-info' : 'aviso-erro' ?>" role="alert">
                        <i class="fas <?= $saiu ? 'fa-info-circle' : 'fa-exclamation-circle' ?>" aria-hidden="true"></i>
                        <div><?= $erro ?></div>
                    </div>
                <?php endif; ?>
                <?php if (!empty(session()->getFlashdata('sucesso'))) : ?>
                    <div class="aviso aviso-ok" role="alert"><i class="fas fa-check-circle" aria-hidden="true"></i><div><?= esc(session()->getFlashdata('sucesso')) ?></div></div>
                <?php endif; ?>

                <?php if (!empty($empresa)) : ?>
                    <div class="empresa-login" role="status">
                        <span class="empresa-login-icone" aria-hidden="true"><i class="fas fa-building"></i></span>
                        <div class="empresa-login-dados">
                            <span class="empresa-login-rotulo">Você está entrando em</span>
                            <strong class="empresa-login-nome"><?= esc($empresa['nome'] ?: empresa_formatar_cnpj($empresa['cnpj'])) ?></strong>
                            <span class="empresa-login-cnpj">CNPJ <?= esc(empresa_formatar_cnpj($empresa['cnpj'])) ?></span>
                        </div>
                        <a class="empresa-login-trocar" href="<?= base_url('auth/trocar_empresa') ?>" title="Entrar em outra empresa">
                            <i class="fas fa-exchange-alt" aria-hidden="true"></i>Trocar empresa
                        </a>
                    </div>
                <?php endif; ?>

                <form action="<?= base_url('auth/check') ?>" method="post" id="formLogin" class="login-form">
                    <?= csrf_field() ?>
                    <input type="hidden" id="modo" name="modo" value="">
                    <input type="hidden" id="mobile" name="mobile">
                    <input type="hidden" value="{{session('uri')}}" name="uri">

                    <div class="campo">
                        <label for="login" id="rotuloLogin" data-normal="Usuário" data-restrito="E-mail">Usuário</label>
                        <input type="text" id="login" name="login" value="<?= esc((string) old('login'), 'attr') ?>"
                               autocapitalize="off" autocomplete="username" spellcheck="false"
                               <?php if (!empty($validacao)) : ?>class="invalido" aria-invalid="true" aria-describedby="erroLogin"<?php endif ?>>
                        <?php if (!empty($validacao)) : ?>
                            <small class="campo-alerta" id="erroLogin" role="alert"><?= display_error($validacao, 'login') ?></small>
                        <?php endif ?>
                    </div>
                    <div class="campo">
                        <label for="password">Senha</label>
                        <div class="campo-senha">
                            <input type="password" name="password" id="password" autocomplete="current-password">
                            <button type="button" class="mostrar-senha" id="togglePassword" data-mostrar-senha="password" aria-label="Mostrar senha" aria-pressed="false" title="Mostrar senha"><i class="far fa-eye" aria-hidden="true"></i></button>
                        </div>
                    </div>
                    <label class="lembrar">
                        <input type="checkbox" id="remember" name="remember" <?php if (old('remember')) : ?>checked<?php endif ?>>
                        Lembrar-me
                    </label>
                    <button type="submit" class="botao botao-principal btn-entrar">Entrar</button>
                    <button type="button" class="botao botao-secundario botao-restrito" id="btnAcessoRestrito" aria-pressed="false"
                            data-normal="Acesso restrito" data-restrito="Voltar ao acesso normal">
                        <i class="fas fa-lock" aria-hidden="true"></i><span>Acesso restrito</span>
                    </button>
                    <?php if (!empty($multi_empresa)) : ?>
                        <a class="botao botao-secundario" href="<?= base_url('auth/conta_xkey') ?>" title="Entrar com o e-mail e a senha da sua conta MaestriaTech">
                            <i class="fas fa-envelope" aria-hidden="true"></i><span>Entrar com a conta MaestriaTech</span>
                        </a>
                    <?php endif ?>
                </form>

                <details class="esqueci">
                    <summary>Esqueci minha senha</summary>
                    <p>A senha do Maestria ERP é a mesma do SAX desktop e do aplicativo. Peça ao supervisor ou ao responsável pelo Maestria ERP
                        na sua empresa para redefinir a sua senha: com a senha em branco, no próximo acesso o sistema pede para você
                        criar uma nova. Se precisar, <a href="<?= $whatsapp ?>" target="_blank" rel="noopener">fale com o suporte MaestriaTech</a>.</p>
                </details>
            <?php endif; ?>
        </section>

        <?php if ($passoCnpj || $passoXkey || $etapaRestrito !== '') : ?>
            <!-- Modelos para entrar e sair do Acesso restrito sem esperar o servidor (login.js, trocarCartao); a volta
                 mostra o primeiro passo do jeito de entrar deste navegador (conta MaestriaTech ou CNPJ) -->
            <template id="modeloRestrito"><?= view('auth/partes/restrito_login', ['erro' => null]) ?></template>
            <template id="modeloCnpj"><?= ($modo_login ?? 'xkey') === 'xkey' ? view('auth/partes/xkey_login', ['erro' => null]) : view('auth/partes/cnpj', ['erro' => null]) ?></template>
        <?php endif; ?>

        <footer class="login-rodape">
            <span>Tel. (43) 99669-6667</span>
            <a href="https://maestriatech.com.br/" target="_blank" rel="noopener">maestriatech.com.br</a>
            <a href="mailto:contato@maestriatech.com.br">contato@maestriatech.com.br</a>
        </footer>
    </main>
</div>
<?= $this->endSection() ?>
