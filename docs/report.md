# Radar de Renovações — Relatório

FRANK Hackathon, Winter 2026 · Desafio AI Business Analyst · 29/11/2026 · Joel Monteiro

> Versão editável deste relatório: documento Claude Docs. Este ficheiro é uma cópia em Markdown para o repositório.

## Resumo

O Radar de Renovações reduz a preparação de uma renovação de cerca de 10 minutos, segundo a estimativa de uma mediadora, para uns meros segundos com a app. É uma aplicação web para mediadores de seguros que identifica as renovações em risco, explica porquê, escreve a mensagem para o cliente e lê as apólices.

Uma mediadora em atividade validou o problema (as renovações levam "muito" tempo) e disse que usaria a ferramenta. A sugestão dela, um histórico de pagamentos do cliente, foi implementada antes da entrega.

## Como responde ao desafio

O desafio AI Business Analyst pede uma ferramenta de IA que faça, ou quase, uma tarefa que ocupa a semana do mediador. Esta app ataca duas das tarefas citadas no enunciado: acompanhar renovações e ler apólices.

| O que o desafio pede | Como a app responde |
| --- | --- |
| Uma tarefa que ocupa a semana do mediador | Preparar as renovações do mês e responder a dúvidas sobre apólices. |
| Usar qualquer ferramenta de IA | Claude (Anthropic) dentro da app, para mensagens e leitura de apólices; Claude também como assistente de programação. |
| Funcionar numa demonstração ao vivo | App publicada em [renewal-radar-chi.vercel.app](https://renewal-radar-chi.vercel.app/), com carteira e apólices de demonstração. |
| Mostrar o antes e o depois | Cerca de 10 minutos por processo à mão (estimativa da mediadora) contra uns meros segundos com a app (ver "Antes e depois"). |
| Perceber o problema do mediador | Entrevista com uma mediadora em atividade; a sugestão dela foi implementada. |
| Ser realmente usada | A mediadora disse que a usaria; a app funciona como lista de tarefas diária e no telemóvel. |

Critérios de avaliação: **criatividade** (alerta de perda do fracionamento, risco explicado ponto a ponto), **relevância** (problema validado por uma mediadora), **qualidade** (respostas com a cláusula citada, código com CI) e **execução** (app publicada e testável por qualquer pessoa).

## O problema

Todos os meses, o mediador tem de rever as apólices que renovam e decidir quem contactar primeiro, com pouca informação sobre quem está prestes a sair. Hoje isto faz-se à mão, cliente a cliente:

- **Saber quem renova e quem está em risco:** consultar o software de gestão ou um Excel e cruzar a subida do prémio, os sinistros e o que se sabe do cliente.
- **Responder a dúvidas sobre apólices:** os clientes perguntam o que está coberto com exemplos concretos, e a resposta está em documentos de dezenas de páginas.
- **Contactar o cliente:** escrever uma mensagem ou preparar uma chamada para cada renovação.
- **Surpresas no momento da renovação:** por exemplo, um cliente que perdeu o direito a pagar fracionado e só o descobre quando renova.

Cada cliente perdido é receita recorrente perdida, e o tempo gasto nesta preparação é tempo que o mediador não passa a aconselhar.

## Entrevista com uma mediadora

A conversa confirmou o problema e acrescentou uma funcionalidade que não estava prevista. Decorreu a 27/11/2026, presencialmente, durante 5 a 10 minutos. A mediadora é citada de forma anónima, com autorização.

**Método:** primeiro cinco perguntas sobre o dia a dia, sem mostrar nada, para as respostas não serem influenciadas. Depois, uma demonstração no telemóvel, apenas com dados fictícios. Por fim, perguntas sobre a ferramenta.

| Pergunta | Resposta (resumo) | O que significou para a app |
| --- | --- | --- |
| Como preparam as renovações do mês? | Com o software que a agência usa. | A app importa a exportação desse software em Excel ou CSV. |
| Quanto tempo leva? | "Muito!" | Por alto, cerca de 10 minutos por processo. Confirma o problema e dá o tempo "antes". |
| Como sabem que um cliente está prestes a sair? | Reclamações, aumento do prémio, até a cara e o tom de voz da pessoa. | Prémio e reclamações já eram sinais do risco. O tom de voz fica registado nas notas do mediador. |
| Que perguntas fazem sobre apólices? | O que está coberto, com exemplos concretos; no automóvel, acidentes e quebra de vidros. | Nova pergunta sugerida no leitor: "Em caso de acidente, o que fica coberto?". |
| Como contactam os clientes na renovação? | Chamada e, cada vez mais, WhatsApp. | A app gera mensagem de WhatsApp e guião de chamada. |
| Usaria isto? | "Acho que me facilitava a vida e acabava por poupar algum tempo." | Validação do valor da ferramenta. |
| Acrescentava, alterava ou removia algo? | Histórico do cliente: quem cancela o débito direto duas vezes deixa de poder pagar fracionado, e o mediador só o descobre na renovação. | Novo alerta de pagamento e secção "Histórico do cliente" (ver abaixo). |

**O que mudou no produto:** a sugestão do histórico de pagamentos foi implementada no dia seguinte. A carteira passou a ter a coluna "Débitos Diretos Cancelados 12M". Com dois ou mais cancelamentos, a ficha do cliente mostra um alerta com o valor a pagar de uma só vez, o risco sobe 20 pontos e a mensagem gerada avisa o cliente antes da renovação.

## A solução

O Radar de Renovações junta numa só aplicação o que hoje o mediador faz em vários sítios: a carteira, a avaliação do cliente, a apólice e a mensagem.

1. **Radar de renovações:** o mediador carrega a carteira em Excel ou CSV. A app lista as renovações dos próximos 30, 60 ou 90 dias, ordenadas por risco de saída (0 a 100), com os motivos visíveis. Mostra também o prémio em risco, as renovações em atraso e as horas poupadas.
2. **Ficha do cliente:** todas as apólices, o histórico (cliente desde, sinistros, débitos cancelados, notas), os pontos de cada sinal de risco e sugestões de venda cruzada.
3. **Alerta de pagamento:** avisa quando o cliente vai perder o pagamento fracionado, com o valor a pagar de uma só vez.
4. **Mensagens com IA:** mensagem de WhatsApp, email ou guião de chamada em português de Portugal, com tom próximo ou formal, usando apenas os dados reais do cliente. Abre diretamente no WhatsApp ou no email.
5. **Leitor de apólices:** resumo em linguagem simples (coberturas, capitais, franquias, exclusões), respostas a perguntas com a cláusula e a página citadas, e comparação entre a apólice atual e o aviso de renovação.
6. **Acompanhamento diário:** cada renovação fica "Por contactar", "Contactado", "Renovado" ou "Perdido". A vista por defeito mostra só as pendentes, como uma lista de tarefas, e o painel mostra a taxa de retenção.
7. **Telemóvel:** em ecrãs pequenos a tabela passa a cartões, para o mediador usar a app fora do escritório.

## Como funciona

A carteira é lida e avaliada no browser do mediador; só o cliente em análise, ou o PDF carregado, segue para a IA, e apenas quando o mediador o pede.

```mermaid
flowchart LR
    subgraph Browser["Browser do mediador"]
        Import["Importar carteira<br/>Excel ou CSV, lido no browser"]
        Risk["Motor de risco<br/>regras visíveis, de 0 a 100"]
        UI["Ecrã do mediador<br/>radar, ficha, mensagens<br/>estados guardados no browser"]
    end
    subgraph Server["Servidor (Vercel)"]
        Access["Código de acesso<br/>valida cada pedido de IA"]
        Routes["Rotas de IA<br/>mensagem, resumo,<br/>pergunta, comparação"]
    end
    Claude["Claude API<br/>Anthropic"]

    Import --> Risk --> UI
    UI --> Access --> Routes -->|pedido| Claude
```

O risco é calculado por regras simples e visíveis, sem IA, para o mediador perceber e contestar cada ponto. A IA (Claude, da Anthropic) só escreve mensagens e lê apólices. Tecnologia: Next.js e TypeScript, alojado na Vercel, com CI no GitHub Actions.

**Regras do risco de saída.** A pontuação começa em 0 e fica entre 0 e 100: alto a partir de 45, médio de 25 a 44, baixo abaixo de 25.

| Sinal | Pontos |
| --- | --- |
| Prémio sobe 15% ou mais na renovação | +35 |
| Prémio sobe entre 8% e 15% | +20 |
| Prémio sobe entre 4% e 8% | +8 |
| Prémio desce | −5 |
| Paga fracionado e cancelou 2 ou mais débitos diretos em 12 meses | +20 |
| 1 débito direto cancelado em 12 meses | +5 |
| 2 ou mais sinistros em 12 meses | +15 |
| 1 sinistro em 12 meses | +5 |
| Cliente só tem esta apólice com o mediador | +15 |
| Cliente tem 3 ou mais apólices | −10 |
| Cliente há menos de 2 anos | +10 |
| Cliente há mais de 8 anos | −10 |
| Notas falam de preço | +20 |
| Notas falam de concorrência ou de comparar propostas | +20 |
| Notas falam de reclamações ou insatisfação | +20 |

**Privacidade e segurança**

- O ficheiro da carteira não é enviado nem guardado em nenhum servidor.
- As chaves da API ficam apenas nas variáveis de ambiente do servidor; nunca chegam ao browser nem ao repositório.
- As funcionalidades de IA estão protegidas por um código de acesso, para o link público não gastar crédito da API.

## Antes e depois

Preparar uma renovação passa de cerca de 10 minutos à mão para uns meros segundos com a app, mais de 90% menos tempo. A tarefa medida foi: decidir se o cliente estava em risco, responder a uma pergunta sobre a apólice e escrever a mensagem de WhatsApp.

| | À mão | Com a app |
| --- | --- | --- |
| Tempo por renovação | cerca de 10 min | uns segundos |
| Qualidade da mensagem | escrita à pressa, "não ficou muito boa" | personalizada, com os dados do cliente |

**Ressalvas da medição:**

- A mediadora contactada não soube precisar o tempo: deu um valor por alto, de cerca de 10 minutos por processo. Na medição feita pelo autor, o processo à mão levou cerca de 5 minutos. A medição com a app foi feita pelo autor, não por um mediador profissional. Os tempos reais podem ser diferentes.
- O autor sabia o que procurava e usou um Excel pequeno, o que favorece o tempo à mão. Numa carteira real, com o software da agência, o tempo à mão tende a ser maior.
- Os valores que a app mostra por defeito no painel (12 minutos à mão, 2 minutos com a app, por renovação) são pressupostos teóricos. O mediador pode alterá-los no ecrã com os seus próprios números.

O próximo passo seria medir com mediadores em atividade, com a carteira e o software deles.

## Limitações e próximos passos

A app é um protótipo para um só mediador, testado com dados fictícios e validado por uma mediadora.

**Limitações atuais**

- Os pesos do risco são pressupostos, parcialmente validados numa entrevista. Precisam de ser afinados com mais mediadores e dados reais de renovações perdidas.
- A carteira entra por Excel ou CSV, não por ligação direta ao software da agência.
- Os estados e as definições ficam no navegador: não há contas nem partilha entre colegas.
- PDFs até 3 MB por documento.

**Próximos passos**

1. Ligação direta ao ERP ou CRM do mediador, para a carteira entrar sem exportações.
2. Histórico completo do cliente: notas de cada contacto, com data.
3. Mensagens em lote para todos os clientes de risco alto, revistas numa fila.
4. Lembretes automáticos X dias antes de cada renovação.
5. Afinar o risco com IA a partir das notas livres, mantendo as regras visíveis.
6. Propostas alternativas quando o prémio sobe muito (ajustar franquias ou coberturas).
7. Vários mediadores por agência, com login e base de dados.

## Links e acesso

- **Aplicação:** [renewal-radar-chi.vercel.app](https://renewal-radar-chi.vercel.app/). Para experimentar, carregar em "Usar carteira de demonstração" e abrir a cliente Isabel Cunha Coelho.
- **Código de acesso** para as funcionalidades de IA: enviado no email de entrega.
- **PDFs de demonstração:** no separador "Leitor de apólices" da própria app.
- **Código-fonte:** [github.com/JoelMonteiro/renewal-radar](https://github.com/JoelMonteiro/renewal-radar), com licença MIT e CI no GitHub Actions.

Todos os dados da demonstração são fictícios: clientes inventados e apólices de uma seguradora inventada ("Atlântida Seguros").
