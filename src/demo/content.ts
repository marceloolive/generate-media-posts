/**
 * Fictional sample accounts for demo mode. They come from three different
 * niches on purpose, so the interface is tested with varied content.
 * Do not use real businesses or people here.
 */
export type DemoAccountContent = {
  handle: string;
  displayName: string;
  contentLines: string[];
  hooks: string[];
};

export const demoRejectionReasons = [
  "Gancho fraco",
  "Fora da linha",
  "Visual",
  "Texto longo",
  "Data errada",
];

export const demoReviewers = ["Ana", "Bruno", "Carla"];

export const demoAccounts: DemoAccountContent[] = [
  {
    handle: "padariaflor",
    displayName: "Padaria Flor",
    contentLines: ["Bastidores", "Receitas", "Novidades da semana", "Clientes"],
    hooks: [
      "Como fazemos o pão de fermentação natural em 36 horas",
      "3 sinais de que o seu pão está bem fermentado",
      "O croissant que leva 3 dias para ficar pronto",
      "Receita de focaccia para fazer no domingo",
      "Por que a nossa massa descansa na geladeira",
      "Novo na vitrine: broa de milho com erva-doce",
      "A cliente que vem toda sexta há 12 anos",
      "Pão de ontem vira rabanada: a receita da casa",
      "O que acontece às 4h da manhã na padaria",
      "Manteiga ou margarina? O que usamos e por quê",
      "Esta semana: bolo de laranja com casca",
      "5 pães para congelar sem perder a textura",
    ],
  },
  {
    handle: "clinicamovimento",
    displayName: "Clínica Movimento",
    contentLines: ["Dicas de postura", "Exercícios", "Mitos e verdades", "Equipe"],
    hooks: [
      "3 erros que travam a sua lombar no home office",
      "Alongamento de 2 minutos para quem passa o dia sentado",
      "Estalar o pescoço faz mal? A resposta curta",
      "A altura certa do monitor, em uma foto",
      "Exercício para joelho que você pode fazer na cadeira",
      "Dor no ombro ao acordar: o que pode ser",
      "Conheça a fisioterapeuta que cuida da sua corrida",
      "Mito: dormir de bruços estraga a coluna",
      "4 movimentos para aquecer antes da academia",
      "Por que a dor volta quando você para os exercícios",
      "Como escolher o travesseiro pela posição em que dorme",
      "O que fazer nas primeiras 48 horas de uma torção",
    ],
  },
  {
    handle: "atelielinho",
    displayName: "Ateliê Linho",
    contentLines: ["Coleção", "Como usar", "Processo", "Cuidados com a peça"],
    hooks: [
      "Uma camisa de linho, cinco jeitos de usar",
      "Do rolo de tecido à peça pronta em 9 etapas",
      "Como lavar linho sem deixar a peça dura",
      "Nova coleção: tons de areia para o verão",
      "Por que o linho amassa, e por que tudo bem",
      "O vestido que levou 14 horas de costura",
      "Calça pantalona: com que sapato usar",
      "Como guardar peças de linho na troca de estação",
      "Bastidores da prova de modelagem",
      "3 combinações para ir do trabalho ao jantar",
      "Botões de casca de coco: de onde vêm",
      "Passar ou não passar: o linho e o ferro",
    ],
  },
];
