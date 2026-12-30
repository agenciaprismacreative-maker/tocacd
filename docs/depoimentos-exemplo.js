// MODELO, não publicado. Copie os itens para public/atualizacao/depoimentos.js
// e troque tudo pelo conteúdo real, com autorização de quem enviou.
// Enquanto um campo tiver colchetes, o cartão é ignorado pela página.
//
// Texto:  nome, local (cidade ou data), origem ('whatsapp' ou 'google'),
//         texto (até 4 linhas) e foto (opcional; sem foto usa a inicial).
// Print:  print (caminho da imagem recortada), descricao, largura e altura.
//         Desfoque o nome na própria imagem se a pessoa não autorizou.
export const depoimentos = [
  { nome: '[NOME REAL 1]', local: '[CIDADE]', origem: 'whatsapp', texto: '[DEPOIMENTO REAL 1]' },
  { nome: '[NOME REAL 2]', local: '[CIDADE]', origem: 'whatsapp', texto: '[DEPOIMENTO REAL 2]' },
  { nome: '[NOME REAL 3]', local: '[DATA]', origem: 'google', texto: '[DEPOIMENTO REAL 3]' },
  { print: '[/atualizacao/depoimentos/print-4.webp]', descricao: '[DEPOIMENTO REAL 4]', largura: 640, altura: 480 }
];
export const atualizados = null; // exemplo: 1250
