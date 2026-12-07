# Constructo Mobile — auditoria visual e direção de design

A direção pedida é dar à área do cliente a sensação de acompanhar o feed de Instagram de uma construtora. O comprador abre o Constructo e já encontra publicações da obra, com fotos em destaque, legendas curtas sobre o que avançou e atualizações em ordem cronológica, da mais recente para a mais antiga. No canteiro, a equipe deve conseguir identificar a obra ativa, fotografar e resolver pendências com poucos toques. As duas experiências compartilham a identidade visual do Constructo.

Esta auditoria foi feita a partir do código que descreve as telas e da inspeção visual dos quatro arquivos da pasta STYLE. A interface atual não foi inspecionada em um aparelho físico. As composições abaixo são propostas de design.

## Como o mobile está hoje

| Área | Composição atual | Efeito visual |
| --- | --- | --- |
| Abertura e acesso | A abertura apresenta a marca e um subtítulo institucional. O login combina slogan em caixa alta, selo “Versão 1.0.0 Oficial”, parágrafo comercial, cadastro e acesso no mesmo cartão, diretório de demonstração e rodapé de certificação. | A tela parece uma apresentação de software corporativo. Há várias mensagens disputando espaço com a tarefa de entrar. |
| Cliente | O resumo da obra vem antes do feed, com progresso, régua percentual, etapas e indicadores. Busca, filtros e contador ocupam outro bloco antes das publicações. | A abertura comunica o estado geral, mas exige rolagem para chegar à foto que mostra o avanço. |
| Publicação do cliente | Já há autoria, etapa, local, galeria 4:3, ampliação da foto e ficha técnica. Sobre a mídia entram selos de impacto e validação. Abaixo aparecem progresso, descrição, chancela e botões como “Confirmar Leitura” e “Ficha Técnica”. | A base de um feed existe. A quantidade de rótulos e blocos de status faz cada publicação parecer um relatório dentro de um cartão. |
| Empresa / Canteiro | Cabeçalho corporativo, seletor de obra, régua de condições, quatro indicadores com bordas coloridas, captura e galeria com busca. O fluxo também inclui inspeção, homologação, cronograma, estrutura e contratos. | Verde, azul, roxo e laranja dão destaque parecido a métricas diferentes. A captura divide atenção com o painel. A régua exibe textos fixos como “28°C • CÉU CLARO” e “SLUMP TEST OK”, que visualmente parecem dados ao vivo. |
| Fluxos auxiliares | Há fila offline, submissão rápida, abas do canteiro e painéis inferiores para fichas e inspeção. | Esses fluxos já têm funções claras. Vale fazer com que erros, pendências e estados de envio tenham prioridade visual quando exigirem ação. |

A base já tem off-white mineral, bordas finas, sombras contidas e uma hierarquia tipográfica por variantes. A sensação de interface genérica vem principalmente da composição: cartões repetidos, muitos selos, títulos institucionais, campos em caixa alta e várias cores e informações recebendo o mesmo destaque. A identidade visual pode evoluir com a hierarquia, o uso das fotos e a redação antes de qualquer troca de paleta.

## Referências da pasta STYLE

### Feed de obra

A [referência do feed](<../../STYLE/feed.png>) mostra duas versões do mesmo post, com uma foto de ponte dominando a composição. O cabeçalho curto situa quem publicou, e a legenda e o horário ficam abaixo da imagem. A estrutura da ponte conduz o olhar e funciona mesmo vista rapidamente.

Para o Constructo, o equivalente é uma publicação que começa com a identidade da obra e a data, dá a maior área à foto e termina com uma frase sobre o avanço. Local, etapa e identificação da evidência cabem numa linha secundária ou na ficha técnica. A confirmação de leitura e o acesso aos detalhes podem usar uma faixa compacta de ações com rótulos claros. Curtidas e contagens sociais acrescentariam pouco ao acompanhamento da obra.

### Login

A [referência de login](<../../STYLE/login.png>) usa uma fotografia aérea até as bordas, uma frase curta sobre a imagem e uma área clara com ações empilhadas na parte inferior. A foto dá identidade à tela antes de qualquer explicação.

Para o Constructo, a composição pode começar com uma fotografia autorizada de uma obra, com estrutura e escala reconhecíveis. A marca fica na área superior e uma mensagem como “Acompanhe sua obra” cabe em duas linhas. A área inferior concentra acesso e cadastro. Com o teclado aberto, os campos e o botão de entrar ganham espaço. Os botões de Apple e Google são próprios da referência e só caberiam no Constructo se esses métodos de acesso existissem.

### Canteiro

A [referência de canteiro](<../../STYLE/canteiro.png>) é um painel de saúde com módulos compactos, números fáceis de comparar e um bloco maior para o dado principal. Seu padrão mais relevante é a diferença de tamanho e peso entre informação principal e secundária.

No canteiro, proponho um seletor compacto de obra, a captura em destaque, uma leitura curta de avanço físico e um atalho para evidências em auditoria. Marcos e aprovações podem aparecer em linhas menores. A galeria operacional funciona como lista de registros com miniatura, local, data e estado. A cor entra quando ajuda a reconhecer uma pendência ou uma falha de envio. O lilás e o gráfico em anéis pertencem ao painel da referência.

### Marca

O [símbolo enviado](<../../STYLE/logo.jpeg>) é um “C” preto de construção angular, formado por planos e um recorte central, sobre fundo quase branco. A geometria conversa com a fotografia de estruturas e pode dar continuidade entre abertura, login e cabeçalhos.

Vale avaliar a leitura do recorte em tamanho pequeno e o excesso de margem do JPEG antes de escolher onde usar o símbolo. A versão preta é uma referência visual para a marca. A escolha de uma variante final depende de validação com a assinatura atual do Constructo.

## Direção proposta por fluxo

| Fluxo | Organização da primeira tela | Detalhes acessíveis |
| --- | --- | --- |
| Acesso | Marca → fotografia → mensagem curta → entrar. | Cadastro e acesso de demonstração ficam disponíveis em pontos adequados ao público. Erros aparecem junto ao formulário. |
| Obra do cliente | Obra ativa e resumo de progresso em uma faixa curta → primeira atualização com foto. | Busca e filtros permanecem acessíveis. A evolução por etapas tem um espaço próprio no resumo expandido. |
| Publicação | Obra ou equipe e data → foto → título e legenda curta → ações. | Galeria ampliada, confirmação de leitura, auditoria e ficha técnica. A chancela aparece quando muda a interpretação da evidência. |
| Canteiro | Obra ativa → registrar evidência → avanço e pendências → registros recentes. | Cronograma, estrutura, contratos e inspeção continuam acessíveis na navegação operacional. A fila offline só ocupa destaque quando há algo a sincronizar ou corrigir. |
| Captura e revisão | Foto → local e marco → descrição ou protocolo → envio. | Mostrar claramente se o registro foi enviado, ficou na fila ou precisa de correção. Em listas, a mesma informação de status deve ter o mesmo tratamento visual. |

## Linguagem visual

- **Fotografia.** Usar imagens com contexto de obra, incluindo estrutura, acabamento, detalhes e escala. No feed, propor um enquadramento consistente com abertura da imagem inteira ao toque. Em evidências técnicas, preservar a legibilidade de detalhes e a possibilidade de inspeção.
- **Cor.** Partir do off-white mineral e do branco que já existem. Usar o verde Constructo para ações principais, o âmbar para atenção e cores semânticas para estados. Validar contraste sobre fotografias e nos rótulos menores.
- **Tipografia.** Considerar IBM Plex, que já consta entre as dependências do mobile. Testar títulos em caixa normal e texto de apoio mais curto. Usar monoespaçada com parcimônia, onde códigos e medições justificam a escolha.
- **Superfície.** Reservar cartões para blocos que realmente precisam de agrupamento. Usar espaçamento e divisórias discretas para separar conteúdo contínuo, especialmente no feed.
- **Texto.** Preferir “E-mail”, “Senha”, “Entrar”, “Registrar evidência” e “Em auditoria”. Exibir declarações de clima, ensaio, certificação ou cronograma quando houver dados que as sustentem.
- **Interação.** Usar alvos confortáveis, rótulos acessíveis e estados reconhecíveis sem depender da cor. Preservar a resposta tátil nas ações principais e testar o acesso com teclado, texto ampliado e conexão instável.

## Critérios para validar a repaginada

1. No feed, uma atualização com foto aparece na primeira dobra em um celular típico.
2. No login, a ação principal é clara e continua acessível com o teclado aberto.
3. No canteiro, a obra ativa, a captura e as pendências têm uma ordem de leitura evidente.
4. O cliente consegue abrir a galeria e consultar a ficha sem perder o contexto da publicação.
5. A equipe consegue distinguir registros offline, em análise, aprovados e reprovados, inclusive sem depender da cor.

## Arquivos auditados

- [Abertura e login](../apps/mobile/src/app/index.tsx) · [Autenticação](../apps/mobile/src/app/login.tsx)
- [Cliente](../apps/mobile/src/app/cliente.tsx) · [Lista do feed](../apps/mobile/src/features/cliente/feed-lista.tsx) · [Publicação](../apps/mobile/src/features/cliente/post-feed-card.tsx) · [Resumo da obra](../apps/mobile/src/features/cliente/card-resumo-obra.tsx)
- [Empresa](../apps/mobile/src/app/empresa.tsx) · [Captura](../apps/mobile/src/features/empresa/camera-selector.tsx) · [Submissão](../apps/mobile/src/features/empresa/submissao-rapida.tsx) · [Fila offline](../apps/mobile/src/features/empresa/sincronizador-offline.tsx)
- [Tema](../apps/mobile/src/constants/theme.ts)
