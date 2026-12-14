import fs from "fs";
const checks=[];
function check(n,ok,d=""){checks.push(ok);console.log((ok?"✅ PASS":"❌ FAIL")+" "+n+" "+d);}
const pkg=JSON.parse(fs.readFileSync("package.json","utf8"));
check("package.json valid",!!pkg.name); check("server.js",fs.existsSync("server.js")); check("Dockerfile",fs.existsSync("Dockerfile")); check("docker-compose",fs.existsSync("docker-compose.yml")); check("public/index.html",fs.existsSync("public/index.html")); check(".env.example",fs.existsSync(".env.example")); check("prisma",fs.existsSync("prisma/schema.prisma")); check("coolify.json",fs.existsSync("coolify.json"));
const html=fs.readFileSync("public/index.html","utf8"); check("index.html >10KB",html.length>10000,html.length+" bytes"); check("Light theme",html.includes("F6F7F8")||html.includes("light"));
const failed=checks.filter(c=>!c).length; console.log(`Preflight: ${checks.length-failed}/${checks.length} passed`); if(failed) process.exit(1);
