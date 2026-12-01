# Estúdio de Conteúdo

[Read in English](README.md)

Um estúdio para produzir conteúdo de Instagram em volume, para qualquer nicho, que você instala no seu próprio servidor. Ele planeja um calendário de 90 dias, gera os posts e os coloca numa fila de aprovação, para você ou sua equipe revisar rápido e em lote.

> **Status: desenvolvimento inicial.** O design está aprovado ([docs/design.md](docs/design.md)). O código da aplicação ainda não existe, então ainda não há o que instalar. Acompanhe o repositório para ver o progresso.

## O que ele faz

- **Conecta contas do Instagram** pela Graph API da Meta. Cada instalação usa o próprio app da Meta.
- **Planeja um calendário de 90 dias** com dois posts por dia. Cada post tem formato (carrossel, imagem única ou Reels), gancho, linha de conteúdo e status.
- **Gera os posts** com o provedor de IA que você escolher, usando a sua própria chave.
- **Fila de aprovação:** aprove ou reprove um por um ou em lote, pelo teclado ou pelo celular. O post reprovado volta para uma nova versão, junto com a sua nota.
- **Etapas do Reels:** roteiro, vídeo sem áudio, envio dos áudios, legenda sincronizada e vídeo final.
- **Serve para qualquer nicho:** linhas de conteúdo, motivos de reprovação, tom e horários são configurados por conta.
- **Modo demonstração:** a instalação abre com contas e posts de exemplo, para você testar tudo antes de conectar o Instagram.

## Para quem é

Criadores, pequenos negócios e social medias que cuidam de uma ou várias contas, em equipes de uma a cinco pessoas.

## Base técnica planejada

TypeScript, Next.js, PostgreSQL, pg-boss para tarefas em segundo plano, ffmpeg para os Reels e Docker Compose para a instalação. As decisões por trás disso ficarão registradas em `docs/decisions/`.

## Próximos passos

1. Fundação do projeto: repositório, política de segurança e guia de contribuição. **Em andamento.**
2. Esqueleto da aplicação com modo demonstração e dados de exemplo.
3. Fila de aprovação e calendário.
4. Conexão com o Instagram e publicação.
5. Geração com IA e o ciclo de reprovação.
6. Etapas do Reels.

## Documentação

A documentação principal é em inglês. Este README é a tradução em português.

| Documento | O que tem |
|---|---|
| [docs/design.md](docs/design.md) | Plano de design aprovado: paleta, tipografia, telas e princípios (em inglês, com as telas em português) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Como contribuir (em inglês) |
| [SECURITY.md](SECURITY.md) | Como reportar uma falha de segurança e como o projeto trata segredos (em inglês) |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Regras de convivência (em inglês) |

Os guias de instalação, configuração do app da Meta, do provedor de IA, deploy e arquitetura chegam junto com o código.

## Use no seu projeto

Quando sair a primeira versão, você vai poder:

- **Instalar:** rodar com Docker Compose na sua máquina ou servidor.
- **Fazer um fork:** adaptar e enviar melhorias de volta.
- **Começar pelo template:** usar o botão "Use this template" do GitHub para criar o seu próprio repositório.

## Licença

[MIT](LICENSE)
