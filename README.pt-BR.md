# Estúdio de Conteúdo

[Read in English](README.md)

Um estúdio para produzir conteúdo de Instagram em volume, para qualquer nicho, que você instala no seu próprio servidor. Ele planeja um calendário de 90 dias, gera os posts e os coloca numa fila de aprovação, para você ou sua equipe revisar rápido e em lote.

> **Status: desenvolvimento inicial.** Já dá para instalar, entrar com a sua equipe, gerar posts com o Claude, aprovar e reprovar em lote, conectar o Instagram e publicar os posts aprovados no horário, inclusive Reels com a sua narração.

## Experimente

```bash
git clone https://github.com/marceloolive/generate-media-posts.git
cd generate-media-posts
docker compose up --build
```

Abra http://localhost:3000 e crie a conta de administrador. O app começa no modo demonstração, com três contas de exemplo. Veja [docs/installation.md](docs/installation.md) (em inglês) para configurações e desenvolvimento local.

## O que ele faz

- **Conecta contas do Instagram** pela Graph API da Meta. Cada instalação usa o próprio app da Meta.
- **Planeja um calendário de 90 dias** com dois posts por dia. Cada post tem formato (carrossel, imagem única ou Reels), gancho, linha de conteúdo e status.
- **Gera os posts** com o provedor de IA que você escolher, usando a sua própria chave.
- **Fila de aprovação:** aprove ou reprove um por um ou em lote, pelo teclado ou pelo celular. O post reprovado volta para uma nova versão, junto com a sua nota.
- **Etapas do Reels:** roteiro, vídeo sem áudio, narração (gerada com a ElevenLabs ou enviada), legenda sincronizada e vídeo final.
- **Serve para qualquer nicho:** linhas de conteúdo, motivos de reprovação, tom e horários são configurados por conta.
- **Modo demonstração:** a instalação abre com contas e posts de exemplo, para você testar tudo antes de conectar o Instagram.

## Para quem é

Criadores, pequenos negócios e social medias que cuidam de uma ou várias contas, em equipes de uma a cinco pessoas.

## Base técnica

TypeScript, Next.js, PostgreSQL com Drizzle ORM, pg-boss para tarefas em segundo plano, ffmpeg para os Reels e Docker Compose para a instalação. O motivo de cada escolha está em [docs/decisions/0001-stack.md](docs/decisions/0001-stack.md) (em inglês).

## Próximos passos

1. Fundação do projeto: repositório, política de segurança e guia de contribuição. **Pronto.**
2. Esqueleto da aplicação com modo demonstração e dados de exemplo. **Pronto.**
3. Login, fila de aprovação e calendário. **Pronto.**
4. Geração com IA e o ciclo de reprovação. **Pronto.**
5. Conexão com o Instagram e publicação. **Pronto.**
6. Etapas do Reels. **Pronto.**

## Documentação

A documentação principal é em inglês. Este README é a tradução em português.

| Documento | O que tem |
|---|---|
| [docs/installation.md](docs/installation.md) | Instalação com Docker Compose, configurações e desenvolvimento local (em inglês) |
| [docs/integrations.md](docs/integrations.md) | Claude, Instagram e ElevenLabs, configurados em Integrações (em inglês) |
| [docs/ai.md](docs/ai.md) | Como configurar a geração com IA (em inglês) |
| [docs/meta-instagram.md](docs/meta-instagram.md) | Como criar o app da Meta e conectar o Instagram (em inglês) |
| [docs/reels.md](docs/reels.md) | As etapas do Reels (em inglês) |
| [docs/architecture.md](docs/architecture.md) | Organização do código, modelo de dados e renderização (em inglês) |
| [docs/design.md](docs/design.md) | Plano de design aprovado: paleta, tipografia, telas e princípios (em inglês, com as telas em português) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Como contribuir (em inglês) |
| [SECURITY.md](SECURITY.md) | Como reportar uma falha de segurança e como o projeto trata segredos (em inglês) |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Regras de convivência (em inglês) |

O guia de deploy chega com a primeira versão.

## Use no seu projeto

- **Instalar:** rodar com Docker Compose na sua máquina ou servidor.
- **Fazer um fork:** adaptar e enviar melhorias de volta.
- **Começar pelo template:** usar o botão "Use this template" do GitHub para criar o seu próprio repositório.

## Licença

[MIT](LICENSE)
