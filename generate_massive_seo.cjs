const fs = require('fs');
const path = require('path');

const serverFile = path.join(__dirname, 'server.ts');
const prerenderFile = path.join(__dirname, 'prerender-build.js');

let serverContent = fs.readFileSync(serverFile, 'utf8');
let prerenderContent = fs.readFileSync(prerenderFile, 'utf8');

const topCities = [
  'lisboa', 'porto', 'vila-nova-de-gaia', 'amadora', 'braga', 
  'funchal', 'coimbra', 'setubal', 'almada', 'agualva-cacem', 
  'gondomar', 'leiria', 'rio-tinto', 'faro', 'viseu', 'guimaraes', 'aveiro'
];
const categories = ['cabeleireiro', 'barbearia', 'nails', 'estetica', 'massagem', 'wellness'];

const nicheSlugs = [
  'barbearias', 'cabeleireiros', 'clinicas-de-estetica', 'manicures-nails', 'spas'
];

let addedUrls = ``;
nicheSlugs.forEach(niche => {
  addedUrls += `        addUrl('/software-para/${niche}', '0.9', 'weekly');\n`;
});

topCities.forEach(city => {
  categories.forEach(cat => {
    addedUrls += `        addUrl('/explore/${city}/${cat}', '0.8', 'weekly');\n`;
  });
});

// Replace in server.ts
if (!serverContent.includes('software-para/barbearias')) {
  serverContent = serverContent.replace(
    /cities\.forEach\(citySlug => \{\s*addUrl\(`\/explore\/\$\{citySlug\}`/s,
    addedUrls + '\n        cities.forEach(citySlug => {\n             addUrl(`/explore/${citySlug}`'
  );
  fs.writeFileSync(serverFile, serverContent);
}

// Add to prerender-build.js array
let newRoutes = [];
nicheSlugs.forEach(niche => newRoutes.push(`  '/software-para/${niche}'`));
topCities.forEach(city => {
  categories.forEach(cat => {
    newRoutes.push(`  '/explore/${city}/${cat}'`);
  });
});

const joinedRoutes = newRoutes.join(',\n');
if (!prerenderContent.includes('/software-para/barbearias')) {
  prerenderContent = prerenderContent.replace(
    /\];\nconst PRERENDER_PORT/,
    ',\n' + joinedRoutes + '\n];\nconst PRERENDER_PORT'
  );
  fs.writeFileSync(prerenderFile, prerenderContent);
}

console.log("SEO Matrix Generated Successfully.");
