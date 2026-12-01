# Miraaqui

Alinhar e distribuir: selecione dois ou mais itens e clique em **Organizar** no início da barra de ações rápidas, ou use a opção no botão direito. Um grupo conta como um item; o botão fica oculto ao selecionar somente um grupo ou um elemento. O painel contextual traz oito comandos ilustrados. Passar o mouse ou focar uma opção mostra contornos de prévia no quadro sem modificar ou salvar objetos; o clique aplica a organização. O painel permanece aberto para combinar ações, aceita navegação por setas e Ctrl+Z/Ctrl+Shift+Z, e fecha com Escape ou clique fora. Distribuir exige três unidades; grupos mantêm seu espaçamento interno. A seleção e a prévia mostram um contorno por grupo, em vez de marcar cada membro. Shift+clique adiciona ou remove o grupo inteiro; Ctrl/Cmd+clique permite selecionar um membro para editar individualmente.

Guias inteligentes durante o arraste: medidas laranjas indicam espaços iguais entre três elementos na horizontal ou vertical; linhas azuis mostram alinhamento de bordas ou centros. O encaixe usa tolerância de 6 px na tela, acompanha o zoom e considera seleções como uma unidade. Funciona também em cópias com Alt; Shift preserva os ângulos de 30°. As guias são temporárias e não entram no conteúdo ou na exportação do quadro.

Dê dois cliques num grupo para entrar nele. Os membros ficam contornados e o item clicado é selecionado individualmente: arrastar, redimensionar, editar texto ou excluir afeta apenas a seleção, preservando o agrupamento dos demais. Clique em outro membro para selecioná-lo; Enter ou outro clique no item selecionado abre seu texto. Shift permite selecionar vários membros, e **Organizar** atua somente sobre eles. **Sair do grupo** ou Esc retorna à seleção do grupo inteiro; clicar fora encerra a edição interna. Bloqueios e acesso de visualização continuam sendo respeitados.

Produção: **https://miraaqui.caaqui.link/**. O endereço `miraaqui.vercel.app` redireciona para esse domínio. DNS externo na Cloudflare; manter o domínio personalizado como destino de produção em futuras publicações.

Novos Frames usam fundo branco opaco e contorno contínuo. Selecione o Frame e abra **Estilo do frame** para alterar preenchimento, transparência (0% sólido; 100% transparente), cor, tipo e espessura do contorno, inclusive sem contorno. A janela mostra uma prévia e permite aplicar a vários Frames. Quadros existentes mantêm a aparência salva.

Linhas, setas e desenhos têm uma área invisível de clique de 16 px, inclusive entre os traços. As bordas de Frames, blocos e notas aceitam cliques até 8 px ao redor. A tolerância acompanha o zoom sem engrossar o desenho ou afetar a exportação.

Quadros colaborativos com notas, formas, conexões, desenho livre, imagens, modelos, comentários, presença e cursores compartilhados. Contas individuais e cadastro por convite de uso único. Todos os membros cadastrados acessam os quadros deste espaço.

## Executar localmente

Requer Node.js 24. Execute `npm ci`, `npm start` e abra http://localhost:4317. Sem `DATABASE_URL`, os dados ficam em `data/elo.sqlite`, fora do Git. Consulte `LEIA-ME.md` para ferramentas e atalhos.

## Hospedagem na Vercel

O frontend é servido de `public/` e a API de `api/index.mjs`. A Vercel usa PostgreSQL via Neon, conectado pela variável `DATABASE_URL`. Não use SQLite em `/tmp` para armazenamento permanente na hospedagem. O banco e suas credenciais não fazem parte deste repositório.

O projeto possui configurações em `vercel.json`. Instale as dependências com `npm ci`, verifique com `npm test` e `npm run build`. Depois de configurar o banco, execute `node --env-file=.env.local scripts/migrate.mjs` para aplicar o esquema inicial idempotente antes do primeiro deploy.

Para migrar uma instalação local para um banco remoto vazio, use `node --env-file=.env.local scripts/import-local.mjs CAMINHO-DA-BASE-SQLITE`. A importação é transacional, recusa destinos que já tenham contas e copia contas, configurações, quadros, objetos e comentários. Não copia sessões nem convites: os usuários devem entrar novamente e gerar novos convites pelo endereço publicado.

O cadastro público de administrador é bloqueado na Vercel por padrão. Para inicializar uma instalação completamente nova sem importação, configure `ELO_ADMIN_EMAIL` e um `ELO_SETUP_TOKEN` aleatório; forneça `setupToken` junto à requisição inicial de cadastro de administrador. Remova o token após a configuração. Nunca exponha o token no frontend nem em URLs.

Cadastro, login e sessões existentes aceitam somente e-mails cujo domínio seja exatamente `caaqui.com` (sem subdomínios ou sufixos parecidos). A verificação ocorre no servidor, incluindo a revalidação das conexões de colaboração. Convites de uso único continuam obrigatórios. O login por senha valida o domínio informado. O login Google opcional comprova a identidade corporativa pelo Google Workspace; novos membros continuam exigindo convite. Veja [GOOGLE-LOGIN.md](GOOGLE-LOGIN.md) para ativar o cliente OAuth.

Cookies de sessão são HttpOnly, SameSite=Strict e Secure na Vercel. A API exige autenticação para ler e editar os quadros. A aplicação preserva as contas e senhas da instalação local e permite vincular o login Google ao cadastro existente; os logins de GitHub/Vercel administram a infraestrutura, não substituem o login do Miraaqui.

## Colaboração e limites

As alterações são registradas atomicamente junto aos objetos em PostgreSQL. As conexões SSE consultam o registro compartilhado e reconectam periodicamente; a colaboração funciona entre instâncias distintas. A atualização remota costuma levar aproximadamente 1,5 segundo, além da latência do banco. Ao alterar simultaneamente o mesmo objeto, prevalece a última escrita. Presença expira após 30 segundos sem atividade.

Com a ferramenta de seleção (V), arraste em uma área vazia para selecionar vários elementos. Shift adiciona elementos à seleção ou alterna um elemento clicado; Ctrl+A seleciona todos. Arraste um dos elementos selecionados para mover o conjunto. Duplicar, excluir, alterar cor e desfazer/refazer também funcionam em conjunto. O retângulo seleciona objetos que toca; frames são selecionados quando ficam completamente dentro dele, permitindo selecionar as notas em seu interior.

Clique no ícone de nota adesiva ou pressione N para abrir a paleta com 10 cores. Escolher uma cor cria imediatamente uma nota no centro da área visível do quadro. Para reaproveitar o tamanho e a cor de uma nota existente, mantenha Alt pressionado e arraste a nota: uma cópia sem texto é criada no destino, preservando a original. Um clique sem arrastar não cria cópia; Escape cancela o arraste. Desfazer remove a cópia criada.

A ferramenta de seta (L) também permite clicar no espaço vazio e arrastar para desenhar uma seta livre. Ela pode ser movida, selecionada por área, recolorida e excluída. As conexões presas aos blocos continuam disponíveis pelas bolinhas ou por dois cliques com a ferramenta L.

O visual utiliza a identidade da Caaqui: Poppins servido localmente, paleta laranja e neutra e logotipo oficial. A origem dos arquivos está em `BRAND-SOURCES.md`; as cores escolhidas pelos usuários para suas notas e os pontos azuis de conexão são preservados.

Ao selecionar um bloco, nota, texto, imagem ou frame, aparecem quatro bolinhas azuis afastadas do bloco, uma no centro de cada lado, com borda branca. Arraste qualquer uma até outro elemento para conectar a partir desse lado. Os círculos brancos dos cantos permitem redimensionar. A seta segue os elementos quando são movidos ou redimensionados. Também é possível clicar na bolinha e depois no destino, ou usar a ferramenta L. Soltar a seta no espaço vazio do quadro cria um card novo, centralizado no ponto de soltura e já conectado à origem. O card mantém tipo, cor e tamanho de notas e formas; a partir de texto, imagem ou frame é criada uma nota adesiva. Soltar sobre outro elemento conecta ao existente. Um único Desfazer remove o novo card e sua seta juntos; Escape cancela o gesto. Linhas e traços de caneta não têm bolinhas.

Há login Google opcional para contas Google Workspace @caaqui.com. Não há CRDT, edição offline, permissões por quadro, recuperação de senha ou histórico de versões. O timer é pessoal. Frames são organizadores visuais e não agrupam automaticamente o movimento das notas. Excluir um quadro é permanente. Faça backups no provedor do banco. Para liberar uso corporativo, confira o plano da Vercel: Hobby é limitado a uso pessoal não comercial.

Credenciais, bancos, arquivos temporários e materiais da empresa que não pertencem ao aplicativo são excluídos do Git e da publicação. `npm test` executa testes locais sem acessar a base da Vercel, salvo se você fornecer explicitamente `DATABASE_URL` ao processo.


Durante o arraste, Shift restringe o movimento a intervalos de 30° (incluindo horizontal e vertical), com guia visual do ângulo. Funciona para objetos individuais, seleções de vários objetos, cópias com Alt, criação de setas livres e posicionamento de novos cards a partir das bolinhas. Shift pode ser pressionado e solto durante o gesto. Shift + clique continua alternando a seleção. Conexões ancoradas acompanham seus blocos. Novas setas e traços são pretos; novos blocos e formas são brancos. A paleta de notas mantém as cores escolhidas e Alt copia a cor da nota de origem. Os objetos já salvos não são recoloridos.


O botão direito sobre elementos abre o menu de edição: agrupar/desagrupar (Ctrl+G / Ctrl+Shift+G), bloquear/desbloquear (Ctrl+Shift+L), fonte e texto, cor, copiar/recortar/colar dentro do Miraaqui, duplicar, ordenar à frente/atrás, alinhar e distribuir. Clique em um membro para selecionar o grupo; Ctrl+clique seleciona só aquele membro. A formatação é por elemento inteiro, com fonte (Poppins, Arial, Georgia ou monoespaçada), tamanho de 8 a 144, negrito, itálico, sublinhado, cor e alinhamentos horizontal e vertical. Grupos são planos; ainda não há grupos aninhados, rotação ou formatação de partes de uma mesma frase. Frames permanecem atrás dos demais elementos e a ordem das conexões é própria da camada de setas.

O bloqueio evita alterações, movimentação e exclusão acidentais e é validado no servidor. Qualquer editor cadastrado pode desbloquear; não é um bloqueio protegido por proprietário nem uma permissão de segurança. É possível copiar um objeto bloqueado para uma cópia desbloqueada. Grupos, bloqueios e estilos são salvos nos objetos e sincronizados entre colaboradores; as ações integram desfazer/refazer da sessão. Copiar/colar mantém os dados na memória desta aba, inclusive ao trocar de quadro; não é uma área de transferência entre abas ou aplicativos.

O botão Cor da barra inferior abre as mesmas 10 cores das notas e aceita cor personalizada pelo seletor ou código HEX. O botão Compartilhar copia o link do quadro; ele continua exigindo login @caaqui.com e cadastro por convite. Todos os membros cadastrados já têm acesso aos quadros. Convites gerados a partir de Compartilhar preservam o destino do quadro após o cadastro/login. Não há publicação anônima nem alteração de permissões por quadro.


Administradores encontram a gestão em Gerenciar membros: editar nome/e-mail corporativo, escolher perfil Administrador, Editor ou Somente visualização, suspender, reativar, remover e restaurar acesso. A remoção é reversível: a conta é marcada como removida e quadros/comentários são preservados. Suspensão/remoção e mudanças de e-mail/perfil revogam sessões existentes; a colaboração aberta é encerrada na próxima verificação do servidor. Alterações ficam no histórico administrativo. Não é permitido suspender/remover o próprio acesso nem deixar a equipe sem administrador ativo. Visualizadores podem consultar/copiar/exportar os quadros, mas não criar, editar, excluir ou comentar; o servidor aplica essa restrição. As permissões valem para todos os quadros, sem controle individual por quadro. A migração aditiva de banco usa `npm run db:migrate` e mantém os usuários existentes ativos com seu perfil anterior.

Ao selecionar uma seta, os dois círculos das extremidades permitem arrastar origem e destino. Soltar sobre um bloco ajusta a conexão para o ponto escolhido de sua borda; a âncora acompanha movimento e redimensionamento. Soltar no quadro desprende apenas a ponta movida, mantendo a outra conexão. Se ambas ficarem soltas, a seta torna-se livre. Shift mantém o encaixe em 30° nas pontas soltas; Escape cancela e desfazer/refazer recupera a ligação anterior. Elementos bloqueados e visualizadores não recebem controles editáveis.

Ao aproximar uma ponta das bolinhas azuis externas, o ímã encaixa a ligação no centro do lado correspondente, com destaque azul. A área de atração mantém o mesmo tamanho visual em qualquer zoom. Fora dessa faixa central, é possível escolher livremente outro ponto da borda; afastar a ponta do elemento a desprende. O encaixe também funciona ao criar uma ligação pelas bolinhas.

## Template Roadmap

Em “Comece com uma ideia”, escolha Roadmap. Edite nome, datas de início/fim e status diretamente em cada linha; Enter ou o botão ✓ salva a atividade, e mudanças em datas/status também são salvas. O botão “Editar atividades” permite adicionar, remover e editar o conjunto. Os status são Não iniciado, Em andamento e Concluído. Roadmaps antigos convertem 0% para Não iniciado, valores entre 0 e 100 para Em andamento e 100% para Concluído, sem perder datas.

As barras usam datas inclusivas e mudam de posição e tamanho automaticamente. O marcador vertical indica hoje: verde em atividades concluídas, vermelho suave nas vencidas ainda não concluídas, azul nas demais em andamento e neutro nas não iniciadas. As barras usam a mesma indicação. O marcador atualiza quando o dia muda. A visualização pode ser Semana (segunda a domingo), Quinzena (1–15 e 16–fim do mês), Mês, Trimestre, Semestre ou Ano. O calendário inclui hoje quando isso mantém um intervalo de até 10 anos; fora desse limite o marcador fica na borda, indicando a data no título. Use a rolagem interna para percorrer períodos extensos. São permitidas até 100 atividades e um intervalo total de até 10 anos.

Mudanças são salvas no quadro, compartilhadas, desfeitas/refeitas e incluídas nos backups JSON e na exportação SVG. Visualizadores e elementos bloqueados não podem editar.

## Texto, frames e linhas

Na ferramenta de seleção, clique no elemento para selecionar e clique novamente, sem arrastar, para editar o texto. Também funciona com duplo clique. Enter salva e fecha; Ctrl+Enter quebra a linha; Escape cancela. Setas podem receber um rótulo no centro. Seleções múltiplas e arrastes não abrem a edição.

Selecione um frame ou linha e use “Estilo” na barra inferior ou “Estilo de linha / frame…” no botão direito. Frames permitem cor e opacidade do fundo, cor/espessura/padrão da borda, arredondamento e texto visível ou oculto, dentro ou acima do frame. Os frames ficam atrás das conexões e dos demais elementos.

Ao clicar no ícone de linha ou pressionar L, arraste diretamente no quadro, sem abrir janela. Novas linhas são retas, contínuas, pretas e com ponta de seta no fim. Ao selecionar uma ou várias linhas, a barra inferior traz ajustes imediatos de cor, forma (reta, angular ou curva), traçado, espessura de 1 a 12 e pontas independentes (nenhuma, seta, bolinha, losango ou quadrado). Também é possível inverter pontas e editar o texto. Cada ajuste pode ser desfeito/refeito, sem alterar o padrão das próximas linhas. Linhas anteriores mantêm sua aparência até serem editadas.

Segure Espaço para usar a mão temporariamente e arraste em qualquer parte do quadro, inclusive sobre elementos ou o roadmap. O cursor muda para mão e a ferramenta fica destacada enquanto a tecla estiver pressionada. Ao soltar Espaço, o movimento temporário para e a ferramenta anterior retorna. Digitar espaços em campos de texto continua funcionando normalmente. Se a tecla for pressionada durante um arraste de objeto, a prévia é cancelada antes de mover a tela.

## Ferramentas e cursores

A interface usa ícones vetoriais de traço uniforme, Poppins e a paleta Caaqui. Os cursores de seleção, mão aberta/fechada, movimento, desenho, texto e redimensionamento têm 24 px, contorno claro e pontos de clique ajustados. Os atalhos permanecem disponíveis e a ferramenta ativa é indicada visualmente e por aria-pressed.

Para criar um Frame, escolha F ou o ícone de Frame, clique e arraste sobre o quadro. A prévia mostra a área; soltar cria o frame com o tamanho desenhado, respeitando um mínimo de 50 × 35 unidades. Funciona em qualquer direção e com zoom. Um clique sem arrastar não cria um frame; Escape cancela, e desfazer/refazer trata a criação como uma ação única. Elementos existentes dentro da área são preservados.

### Direção visual dos cursores

Orientação do usuário: referências de Nike, Volvo, Tesla e Apple como critérios de síntese, precisão, equilíbrio e leitura funcional. A autoria visual continua vinculada à Caaqui: Poppins, branco e Licorice, com degradê Giants Orange → Dark Orange → Amber limitado aos acentos. Cursores nativos em SVG de 24 px, base clara, contorno fino e estados familiares, sem brilho excessivo. Essa é uma interpretação de interface proposta para o Miraaqui, sem adotar logos ou afirmar afiliação com as marcas de referência.

### Cursores Aero · Essencial

Direção escolhida pelo usuário: Aero em versão mais sutil. A seleção usa o recorte Aero com mais área clara e menos massa escura; o cursor de mover a tela reaproveita a silhueta exata da mão da barra de ferramentas, com traço reduzido. A família completa permanece em 24 px. A mão aberta é monocromática, e os detalhes em laranja–âmbar ficam restritos aos demais estados. Os pontos de clique e o retorno da mão ao soltar Espaço continuam preservados.


### Criar um card conectado com um clique

Clique e solte uma bolinha azul para criar um card ao lado correspondente, já ligado à origem. Se o espaço estiver ocupado, o novo card é deslocado para uma área livre próxima. Arrastar a bolinha continua permitindo escolher o local de criação ou conectar a um elemento existente. A seta tem ponta no fim por padrão; seu estilo pode ser alterado na barra inferior. Card e seta são desfeitos juntos.

## Copiar, colar e importar de outras ferramentas

No quadro, use Ctrl/Cmd+V para colar o conteúdo real da área de transferência. O botão **Importar** também aceita arquivos e oferece instruções para cada origem; arrastar arquivos para o quadro usa a mesma importação. Cada lote é uma única ação de desfazer/refazer, com limite de 500 elementos. Copiar elementos do Miraaqui grava uma representação editável na área de transferência, incluindo grupos e conexões internas, permitindo colar entre abas e quadros sem depender de uma cópia antiga na memória.

- **Miro:** Ctrl+C traz textos; várias linhas viram notas. Ctrl+Shift+C na origem copia uma imagem do conjunto. Arquivos CSV viram notas editáveis.
- **Figma/FigJam:** copie como SVG ou PNG para preservar a aparência. SVG é convertido localmente para imagem PNG; os objetos internos de uma imagem não ficam editáveis individualmente. O formato binário privado do Figma não é convertido.
- **tldraw:** dados da área de transferência (versões 1–3), TLContent e arquivos `.tldr`/JSON são convertidos em notas, formas, textos, desenhos e conexões compatíveis. Grupos e âncoras recebem novos IDs. Recursos sem equivalente, imagens externas por URL e rotações são informados ao importar.
- **Excalidraw:** JSON e conteúdo da área de transferência convertem formas, textos ligados, desenhos e conexões compatíveis. Também aceita backups JSON Miraaqui, TXT e células de planilhas separadas por tabulação.

Conteúdo externo editável recebe tipografia, alinhamento, espessura e espaçamento interno padrão do Miraaqui, preservando as cores, os tipos de forma e a disposição/conexões. Backups e cópias do próprio Miraaqui preservam a formatação. Não há garantia de reprodução integral de efeitos ou elementos específicos de outra ferramenta; use PNG/SVG quando a fidelidade visual for a prioridade.

A conversão ocorre no navegador, antes do salvamento normal do quadro. SVGs são tratados como imagens, com scripts e referências externas removidos. Imagens são incorporadas e redimensionadas para o limite do quadro. A importação não baixa automaticamente imagens externas nem envia dados para serviços de conversão. Visualizadores não podem importar; trocar de quadro ou sessão durante a leitura cancela a adição pendente.

## Edição no quadro

A barra contextual reúne cor, fonte, tamanho, negrito, alinhamento, aparência e bloqueio. O menu de três pontos mantém dimensões, edição avançada de texto, duplicação, ordenação e exclusão. Textos novos são centralizados; alinhamentos escolhidos manualmente são respeitados na edição.

Durante a edição, selecione palavras e use Ctrl/Cmd+B ou o botão **B** para alterar somente o trecho marcado. Com o cursor sem seleção, o atalho muda o negrito da próxima digitação. Fora da edição, o atalho formata o texto dos elementos selecionados. Ctrl/Cmd+Z desfaz dentro do editor; Enter salva e Ctrl/Cmd+Enter insere uma nova linha.

Dê dois cliques numa imagem ou use **Recortar** na barra contextual. Arraste as oito alças para definir a área visível ou mova a área dentro da imagem. As setas do teclado ajustam a alça em foco (Shift: passo maior). **Aplicar recorte** ou Enter confirma; **Cancelar** ou Esc abandona a alteração. **Restaurar imagem** mostra o original dentro do modo de recorte. A imagem original é preservada, o recorte pode ser reaberto e a aplicação é uma única ação de desfazer/refazer. Cópias, backups e exportação SVG mantêm a área visível. Bloqueios e acesso de visualização continuam sendo respeitados.

Com a ferramenta de setas (`L`), arraste de dentro de uma nota ou forma para conectá-la a outro elemento. Soltar no vazio cria uma nota conectada. Novas conexões usam traçado angular. Selecione a seta e arraste os controles dos segmentos para ajustar seu caminho; também é possível usar as setas do teclado (Shift: passo maior), desfazer e refazer. Os extremos continuam presos aos elementos. Setas existentes mantêm seu estilo e podem ser convertidas pela opção Angular.

A presença usa a foto verificada no login Google, com iniciais como alternativa. Consulte [GOOGLE-LOGIN.md](GOOGLE-LOGIN.md).
