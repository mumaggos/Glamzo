const fs = require('fs');
const path = require('path');

const serverFile = path.join(__dirname, 'server.ts');
const prerenderFile = path.join(__dirname, 'prerender-build.js');

let serverContent = fs.readFileSync(serverFile, 'utf8');
let prerenderContent = fs.readFileSync(prerenderFile, 'utf8');

const newRoutes = [
  'gestao-de-redes-sociais-para-saloes',
  'contrato-de-trabalho-cabeleireiro',
  'software-de-faturacao-saloes-beleza',
  'fidelizacao-clientes-clinica-estetica'
];

let serverInject = '';
let prerenderInject = '';

newRoutes.forEach(route => {
  serverInject += `        addUrl('/recursos/blog/${route}', '0.7', 'monthly');\n`;
  prerenderInject += `,\n  '/recursos/blog/${route}'`;
});

serverContent = serverContent.replace(
  /addUrl\('\/recursos\/blog\/decoracao-de-barbearia-vintage-moderna', '0\.7', 'monthly'\);/,
  "addUrl('/recursos/blog/decoracao-de-barbearia-vintage-moderna', '0.7', 'monthly');\n" + serverInject
);

prerenderContent = prerenderContent.replace(
  /'\/recursos\/blog\/decoracao-de-barbearia-vintage-moderna'/,
  "'/recursos/blog/decoracao-de-barbearia-vintage-moderna'" + prerenderInject
);

fs.writeFileSync(serverFile, serverContent);
fs.writeFileSync(prerenderFile, prerenderContent);
console.log("Appended missing blog routes");
